import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
  AppState
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { THEME } from '../theme';
import CompetitionChat from './CompetitionChat';
import Toast from '../components/Toast';
import BottomSheet from '../components/BottomSheet';
import CompetitionListView from '../components/CompetitionListView';
import CompetitionRoomView from '../components/CompetitionRoomView';
import CreateCompetitionView from '../components/CreateCompetitionView';

const formats = ['5v5', '6v6', '7v7', '9v9', '11v11'];
const SPORT_MODALITIES = [
  { id: '5v5', badge: '5', title: 'Fútbol 5', players: '10 jugadores', icon: '⚽' },
  { id: '6v6', badge: '6', title: 'Fútbol 6', players: '12 jugadores', icon: '⚽' },
  { id: '7v7', badge: '7', title: 'Fútbol 7', players: '14 jugadores', icon: '⚽' },
  { id: '9v9', badge: '9', title: 'Fútbol 9', players: '18 jugadores', icon: '🏟️' },
  { id: '11v11', badge: '11', title: 'Fútbol 11', players: '22 jugadores', icon: '🏟️' },
];
const SORT_OPTIONS = [
  { id: 'upcoming', label: 'Próximas (fecha)' },
  { id: 'slots', label: 'Más cupos disponibles' },
  { id: 'name', label: 'Nombre (A–Z)' },
];
const LEVEL_OPTIONS = [
  { id: 'all', label: 'Todos los niveles', desc: 'Mostrar cualquier categoría OVR' },
  { id: 'beginner', label: 'Recreativo (< 65 OVR)', desc: 'Ideal para empezar o jugar relajado' },
  { id: 'intermediate', label: 'Intermedio (65–78 OVR)', desc: 'Ritmo parejo y competitivo' },
  { id: 'competitive', label: 'Competitivo (78+ OVR)', desc: 'Alta exigencia Glicko-2' },
];

const getFormattedHeaderDate = () => {
  try {
    const raw = new Date().toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const parts = raw.split(',');
    if (parts.length >= 2) {
      return `${parts[0].trim().toUpperCase()} · ${parts.slice(1).join(',').trim().toUpperCase()}`;
    }
    return raw.toUpperCase();
  } catch (e) {
    return 'HOY · MATCHSPORT';
  }
};
const requestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const dateLabel = value =>
  new Date(value).toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'medium',
    timeStyle: 'short'
  });

function Button({ title, onPress, disabled, secondary, primaryStyle, dangerStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondary,
        primaryStyle && styles.primaryAction,
        dangerStyle && styles.dangerAction,
        disabled && { opacity: 0.45 }
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          primaryStyle && styles.primaryActionText,
          dangerStyle && styles.dangerActionText
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={THEME.colors.outline}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

export default function CompetitionScreen({
  tabMode = 'INICIO', // 'INICIO' | 'EXPLORAR' | 'PARTIDOS'
  user,
  mine = false,
  currentDistrict = null,
  currentRadius = 8,
  onOpenNotifications = null,
  onOpenLeaderboard = null,
  onOpenLocationSettings = null,
  onOpenJoinCode = null,
  onNavigateToExplore = null,
  onUserUpdated = null,
  initialCompetitionId = null,
  initialCode = null,
  onClearInitialTarget = null,
  onStartFootballTest = null
}) {
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const requireTestAlert = (actionDesc = 'participar en salas de convocatoria') => {
    if (!user?.hasCompletedTest) {
      Alert.alert(
        'Test de Calibración Requerido',
        `Debes realizar tu Test de Nivel antes de ${actionDesc}.`,
        [
          { text: 'Más tarde', style: 'cancel' },
          {
            text: 'Realizar Test Ahora ➔',
            onPress: () => {
              if (onStartFootballTest) onStartFootballTest();
            }
          }
        ]
      );
      return true;
    }
    return false;
  };

  const handleToggleAvailability = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {}

    const currentStatus = user?.matchmakingStatus || 'IDLE';

    if (currentStatus === 'IN_ROOM' && user?.activeCompetitionId) {
      setBusy(true);
      setError('');
      try {
        const res = await api.competition(user.activeCompetitionId);
        if (res?.competition) {
          await open(res.competition);
        }
      } catch (e) {
        try {
          const meRes = await api.me();
          if (meRes?.user && onUserUpdated) {
            onUserUpdated(meRes.user, { skipAutoOpen: true });
            if (meRes.user.matchmakingStatus !== 'IN_ROOM') {
              return;
            }
          }
        } catch {}
        Alert.alert('Aviso', e.message || 'No se pudo abrir tu sala asignada.');
      } finally {
        setBusy(false);
      }
      return;
    }

    const targetStatus = currentStatus === 'SEARCHING' ? 'IDLE' : 'SEARCHING';
    if (targetStatus === 'SEARCHING') {
      if (requireTestAlert('encender tu estado disponible')) return;
    }

    setAvailabilityLoading(true);
    try {
      const payload =
        targetStatus === 'SEARCHING'
          ? {
              status: 'SEARCHING',
              formatId: filterFormat !== 'all' ? filterFormat : user?.searchingFormat || '7v7',
              district: filterDistrict ? filterDistrict.label : user?.searchingDistrict || user?.district || 'SURCO, LIMA',
              radiusKm: Number(user?.searchingRadiusKm) || 8
            }
          : { status: 'IDLE' };

      const res = await api.updateMatchmakingStatus(payload);
      if (res?.user && onUserUpdated) {
        onUserUpdated(res.user, { manuallyPaused: targetStatus === 'IDLE' });
      }
      if (res?.user?.matchmakingStatus === 'IN_ROOM' && res.user.activeCompetitionId) {
        const compRes = await api.competition(res.user.activeCompetitionId).catch(() => null);
        if (compRes?.competition) {
          await open(compRes.competition);
        }
      }
    } catch (e) {
      Alert.alert('Aviso', e.message || 'No se pudo cambiar tu estado.');
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const [page, setPage] = useState('list'); // 'list' | 'create' | 'details' | 'detail' | 'code' | 'filter' | 'chat'
  const [list, setList] = useState([]);
  const [room, setRoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [format, setFormat] = useState('5v5');
  const [districtQuery, setDistrictQuery] = useState('');
  const [districts, setDistricts] = useState([]);
  const [district, setDistrict] = useState(null);
  const [venue, setVenue] = useState('');
  const [address, setAddress] = useState('');
  const [when, setWhen] = useState(null);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [match, setMatch] = useState(null);
  const [manageRoles, setManageRoles] = useState(false);

  // Buscador, filtros y estado UI Light Mode
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterFormat, setFilterFormat] = useState('all');
  const [filterStatusMode, setFilterStatusMode] = useState('all'); // 'all' | 'open' | 'today' | 'nearby'
  const [filterDistrict, setFilterDistrict] = useState(null);
  const [filterLevel, setFilterLevel] = useState('all'); // 'all' | 'beginner' | 'intermediate' | 'competitive'
  const [sortBy, setSortBy] = useState('upcoming'); // 'upcoming' | 'slots' | 'name'
  const [filterMine, setFilterMine] = useState(mine);
  const [refreshing, setRefreshing] = useState(false);
  const [sortSheetVisible, setSortSheetVisible] = useState(false);
  const [levelSheetVisible, setLevelSheetVisible] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });

  // Reporte de resultados / disputa
  const [scoreA, setScoreA] = useState('');
  const [scoreB, setScoreB] = useState('');
  const [disputeReason, setDisputeReason] = useState('');

  const pending = useRef(null);
  const mounted = useRef(true);
  const loadVersion = useRef(0);

  const refresh = async () => {
    const version = ++loadVersion.current;
    setError('');
    setLoading(true);
    try {
      const result = filterMine
        ? await api.myCompetitions()
        : await api.competitions(filterDistrict ? { districtId: String(filterDistrict.id) } : {});
      if (mounted.current && version === loadVersion.current) {
        setList(result.competitions || []);
      }
    } catch (e) {
      if (mounted.current && version === loadVersion.current) {
        setError(e.message || 'Error al cargar convocatorias.');
      }
    } finally {
      if (mounted.current && version === loadVersion.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    refresh();
  }, [filterMine, filterDistrict]);

  useEffect(() => {
    if (!initialCompetitionId && !initialCode) return;
    let cancelled = false;

    const navigateToTarget = async () => {
      setBusy(true);
      setError('');
      try {
        let comp = null;
        if (initialCompetitionId) {
          const res = await api.competition(initialCompetitionId);
          comp = res?.competition;
        } else if (initialCode) {
          const res = await api.competitionByCode(initialCode);
          comp = res?.competition;
        }

        if (cancelled || !mounted.current) return;

        if (comp) {
          await open(comp);
        } else {
          Alert.alert(
            'Aviso',
            'La convocatoria no se encuentra disponible o ha sido finalizada.',
            [{ text: 'Entendido' }]
          );
        }
      } catch (e) {
        if (!cancelled && mounted.current) {
          Alert.alert(
            'Aviso',
            'No se pudo abrir el partido solicitado. Es posible que haya sido cancelado.',
            [{ text: 'Entendido' }]
          );
        }
      } finally {
        if (!cancelled && mounted.current) {
          setBusy(false);
          if (onClearInitialTarget) onClearInitialTarget();
        }
      }
    };

    navigateToTarget();
    return () => { cancelled = true; };
  }, [initialCompetitionId, initialCode]);

  useEffect(() => {
    if (page !== 'create' && page !== 'filter') return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .getDistricts(districtQuery)
        .then(result => {
          if (active) setDistricts(result.districts || []);
        })
        .catch(e => {
          if (active) setError(e.message);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [districtQuery, page]);

  const open = async summary => {
    setBusy(true);
    setError('');
    try {
      const membership = await api.myCompetitions();
      const ownComp = (membership.competitions || []).find(item => item.id === summary.id);
      if (mounted.current) {
        setRoom(ownComp || summary);
        setManageRoles(false);
        setPage('detail');
      }
    } catch (e) {
      if (mounted.current) setError(e.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const lookup = async () => {
    if (requireTestAlert('entrar a una sala de convocatoria')) return;
    if (!code || code.trim().length !== 8) return;
    setBusy(true);
    setError('');
    try {
      const result = await api.competitionByCode(code.trim());
      await open(result.competition);
    } catch (e) {
      if (mounted.current) setError(e.message || 'Código de convocatoria no encontrado.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const command = async (name, body) => {
    if (busy) return;
    setBusy(true);
    setError('');
    const fingerprint = JSON.stringify([name, body]);
    if (pending.current?.fingerprint !== fingerprint) {
      pending.current = { fingerprint, payload: { ...body, requestId: requestId() } };
    }
    try {
      const result = await api.competitionCommand(name, pending.current.payload);
      pending.current = null;
      if (!mounted.current) return;
      if (result?.user && onUserUpdated) {
        onUserUpdated(result.user, { skipAutoOpen: true });
      } else if (name === 'leave' && onUserUpdated && user) {
        onUserUpdated(
          {
            ...user,
            matchmakingStatus: 'IDLE',
            activeCompetitionId: null,
          },
          { skipAutoOpen: true }
        );
      }
      if (name === 'leave') {
        setRoom(null);
        setPage('list');
        await refresh();
      } else {
        setRoom(prev =>
          prev?.id === result.data.id && prev.revision > result.data.revision ? prev : result.data
        );
        setEditing(false);
        setPage('detail');
      }
    } catch (e) {
      if (!mounted.current) return;
      if (e.code === 'REVISION_CONFLICT') {
        pending.current = null;
        try {
          const latest = await api.competitionByCode(body.code || room.code);
          const owned = await api.myCompetitions();
          setRoom(
            (owned.competitions || []).find(val => val.id === latest.competition.id) ||
              latest.competition
          );
        } catch {}
      }
      setError(e.message || 'Error al ejecutar la acción.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const own =
    !!room?.teamA && [...room.teamA, ...room.teamB].some(member => member.id === user.id);
  const isHost = room?.hostUserId === user.id;
  const preparing = !!room && ['OPEN', 'FULL'].includes(room.status);
  const myTeam = own
    ? room.teamA.some(member => member.id === user.id)
      ? 'teamA'
      : 'teamB'
    : null;
  const me = own ? room[myTeam].find(member => member.id === user.id) : null;
  const isCaptain = own && room?.captains?.[myTeam] === user.id;

  useEffect(() => {
    if (page !== 'list') return;
    const socket = socketService.getSocket();
    let timer;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 150);
    };
    socket?.on('competitionListUpdated', changed);
    socket?.on('connect', changed);
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'active') changed();
    });
    return () => {
      clearTimeout(timer);
      socket?.off('competitionListUpdated', changed);
      socket?.off('connect', changed);
      subscription.remove();
    };
  }, [page, filterMine, filterDistrict]);

  useEffect(() => {
    if (!room?.id) return;
    const socket = socketService.getSocket();
    let active = true;
    const recover = async () => {
      try {
        const result = own
          ? await api.competition(room.id)
          : await api.competitionByCode(room.code);
        if (active) {
          setRoom(prev =>
            prev?.id === result.competition.id && prev.revision <= result.competition.revision
              ? result.competition
              : prev
          );
        }
      } catch (e) {
        if (active) {
          setError(e.message);
          if (e.status === 403 || e.status === 404) {
            setRoom(null);
            setPage('list');
          }
        }
      }
    };
    const updated = payload => {
      if (payload.competitionId === room.id) recover();
    };
    const publicUpdated = () => {
      if (!own) recover();
    };
    socket?.on('competitionUpdated', updated);
    socket?.on('competitionScoreReported', updated);
    socket?.on('competitionScoreConfirmed', updated);
    socket?.on('competitionScoreDisputed', updated);
    socket?.on('competitionDisputeResolved', updated);
    socket?.on('competitionListUpdated', publicUpdated);
    socket?.on('connect', recover);
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'active') recover();
    });
    recover();
    return () => {
      active = false;
      socket?.off('competitionUpdated', updated);
      socket?.off('competitionScoreReported', updated);
      socket?.off('competitionScoreConfirmed', updated);
      socket?.off('competitionScoreDisputed', updated);
      socket?.off('competitionDisputeResolved', updated);
      socket?.off('competitionListUpdated', publicUpdated);
      socket?.off('connect', recover);
      subscription.remove();
    };
  }, [room?.id, own]);

  useEffect(() => {
    setMatch(null);
    if (!own || !room?.matchId || page !== 'detail') return;
    let active = true;
    api
      .competitionMatch(room.id)
      .then(result => {
        if (active) setMatch(result.match);
      })
      .catch(e => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [room?.matchId, room?.id, room?.revision, page, own]);

  const editDetails = () => {
    setFormat(room.formatId);
    setDistrict({ id: room.venue.districtId, label: room.district });
    setVenue(room.venue.name);
    setAddress(room.venue.address);
    setWhen(new Date(room.scheduledAt));
    setEditing(true);
    setError('');
    setPage('create');
  };

  const goList = () => {
    setPage('list');
    setRoom(null);
    setError('');
    refresh();
  };

  const payload = extra => ({
    competitionId: room.id,
    expectedRevision: room.revision,
    ...extra
  });

  const handlePullRefresh = async () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      if (mounted.current) setRefreshing(false);
    }
  };

  const activeDistrictLabel = (
    filterDistrict?.label ||
    currentDistrict ||
    user?.searchingDistrict ||
    user?.district ||
    'SURCO, LIMA'
  )
    .split(',')[0]
    .trim();

  // Filtrado en memoria por búsqueda, formato, estado, cercanía y nivel
  const filteredList = list.filter(item => {
    if (filterFormat && filterFormat !== 'all' && item.formatId !== filterFormat) {
      return false;
    }
    if (filterStatusMode === 'open' && item.status !== 'OPEN') {
      return false;
    }
    if (filterStatusMode === 'today' && item.scheduledAt) {
      const itemDay = new Date(item.scheduledAt).toDateString();
      const todayDay = new Date().toDateString();
      if (itemDay !== todayDay) return false;
    }
    if (filterStatusMode === 'nearby') {
      const dName = (item.district || item.venue?.address || '').toLowerCase();
      const target = activeDistrictLabel.toLowerCase();
      if (target && !dName.includes(target)) return false;
    }
    if (filterLevel !== 'all') {
      const avgOvr = Number(item.averageOvr || item.avgOvr || user?.ovr || 70);
      if (filterLevel === 'beginner' && avgOvr >= 65) return false;
      if (filterLevel === 'intermediate' && (avgOvr < 65 || avgOvr > 78)) return false;
      if (filterLevel === 'competitive' && avgOvr <= 78) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const vName = (item.venue?.name || '').toLowerCase();
      const dName = (item.district || '').toLowerCase();
      const cCode = (item.code || '').toLowerCase();
      if (!vName.includes(q) && !dName.includes(q) && !cCode.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const visibleList = [...filteredList].sort((a, b) => {
    if (sortBy === 'name') {
      return (a.venue?.name || '').localeCompare(b.venue?.name || '');
    }
    if (sortBy === 'slots') {
      const slotsA = Math.max(
        0,
        (a.totalSlots ?? (a.playersPerTeam || 5) * 2) -
          (a.currentPlayers ?? ((a.teamA?.length || 0) + (a.teamB?.length || 0)))
      );
      const slotsB = Math.max(
        0,
        (b.totalSlots ?? (b.playersPerTeam || 5) * 2) -
          (b.currentPlayers ?? ((b.teamA?.length || 0) + (b.teamB?.length || 0)))
      );
      return slotsB - slotsA;
    }
    return new Date(a.scheduledAt || 0).getTime() - new Date(b.scheduledAt || 0).getTime();
  });

  const openCount = list.filter(c => c.status === 'OPEN').length;
  const inProgressCount = list.filter(c => c.status === 'IN_PROGRESS').length;

  if (page === 'chat' && own) {
    return <CompetitionChat room={room} user={user} onBack={() => setPage('detail')} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          page === 'list' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handlePullRefresh}
              tintColor={THEME.colors.primary}
              colors={[THEME.colors.primary]}
            />
          ) : undefined
        }
      >
        {/* Encabezado contextual / Botón Volver en sub-páginas */}
        {page !== 'list' && (
          <View style={styles.subPageHeaderRow}>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                if (page === 'details') {
                  setPage('create');
                } else if (page === 'create' && editing && room) {
                  setEditing(false);
                  setPage('detail');
                } else {
                  goList();
                }
              }}
              style={styles.backIconButton}
            >
              <Text style={styles.backIconText}>←</Text>
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={styles.subPageKicker}>CONVOCATORIA OFICIAL</Text>
              <Text style={styles.subPageTitle} numberOfLines={1}>
                {page === 'create' || page === 'details'
                  ? editing
                    ? 'EDITAR CONVOCATORIA'
                    : 'CREAR SALA DE JUEGO'
                  : page === 'detail'
                  ? `SALA #${room?.code || ''}`
                  : page === 'code'
                  ? 'INGRESAR CON PIN / CÓDIGO'
                  : 'ELEGIR UBICACIÓN'}
              </Text>
            </View>
          </View>
        )}

        {/* Mensajes de Error con opción de Reintento */}
        {!!error && (
          <View style={styles.errorBox}>
            <Text accessibilityRole="alert" style={styles.error}>
              ⚠️ {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={refresh}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </Pressable>
          </View>
        )}

        {busy && <ActivityIndicator color={THEME.colors.neonPitch} size="small" />}

        {/* ========================================================
            VISTA LISTA: HUD Header, Quick Launchpad y Tarjetas Tácticas
            (Stitch: matchsport_tab_2_salas_lobbies_convocatorias)
            ======================================================== */}
        {page === 'list' && (
          <CompetitionListView
            tabMode={tabMode}
            user={user}
            list={list}
            visibleList={visibleList}
            openCount={openCount}
            loading={loading}
            busy={busy}
            error={error}
            currentRadius={currentRadius}
            activeDistrictLabel={activeDistrictLabel}
            filterDistrict={filterDistrict}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            filterFormat={filterFormat}
            onChangeFilterFormat={setFilterFormat}
            filterStatusMode={filterStatusMode}
            onChangeFilterStatusMode={setFilterStatusMode}
            filterLevel={filterLevel}
            onOpenLevelSheet={() => setLevelSheetVisible(true)}
            sortBy={sortBy}
            onOpenSortSheet={() => setSortSheetVisible(true)}
            filterMine={filterMine}
            onChangeFilterMine={setFilterMine}
            availabilityLoading={availabilityLoading}
            onToggleAvailability={handleToggleAvailability}
            onOpenRoom={open}
            onOpenCreate={() => {
              if (requireTestAlert('crear una convocatoria oficial')) return;
              setError('');
              setEditing(false);
              setDistrict(null);
              setDistrictQuery('');
              setVenue('');
              setAddress('');
              setWhen(null);
              setPage('create');
            }}
            onOpenCode={() => {
              if (onOpenJoinCode) {
                onOpenJoinCode();
              } else {
                setPage('code');
              }
            }}
            onOpenLocation={() => {
              if (onOpenLocationSettings) {
                onOpenLocationSettings();
              } else {
                setDistrictQuery('');
                setPage('filter');
              }
            }}
            onClearDistrictFilter={() => setFilterDistrict(null)}
            onClearAllFilters={() => {
              setFilterDistrict(null);
              setFilterFormat('all');
              setFilterStatusMode('all');
              setFilterLevel('all');
              setSearchQuery('');
            }}
            onOpenNotifications={onOpenNotifications}
            onOpenLeaderboard={onOpenLeaderboard}
            onNavigateToExplore={onNavigateToExplore}
            dateLabel={dateLabel}
          />
        )}

        {/* ========================================================
            VISTA UNIRME POR CÓDIGO (PIN DE 8 CARACTERES)
            ======================================================== */}
        {page === 'code' && (
          <View style={styles.codeContainer}>
            <Field
              label="Ingresa el código de 8 caracteres de la convocatoria"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              placeholder="Ej. A1B2C3D4"
              maxLength={8}
            />
            <Button
              title="BUSCAR Y ENTRAR A LA SALA ➔"
              primaryStyle
              disabled={busy || code.trim().length !== 8}
              onPress={lookup}
            />
          </View>
        )}

        {/* ========================================================
            VISTA CREAR / EDITAR SALA (Diseño Light Mode Deportivo)
            ======================================================== */}
        {(page === 'create' || page === 'details') && (
          <CreateCompetitionView
            editing={editing}
            busy={busy}
            format={format}
            onChangeFormat={setFormat}
            district={district}
            onSelectDistrict={(selected) => {
              setDistrict(selected);
              setDistrictQuery('');
              setDistricts([]);
            }}
            districtQuery={districtQuery}
            onChangeDistrictQuery={setDistrictQuery}
            districts={districts}
            venue={venue}
            onChangeVenue={setVenue}
            address={address}
            onChangeAddress={setAddress}
            when={when}
            onChangeWhen={setWhen}
            onSubmit={() => {
              if (!district || !venue.trim() || !address.trim() || !when) return;
              const fields = {
                formatId: format,
                scheduledAt: when.toISOString(),
                timeZone: 'America/Lima',
                venue: {
                  name: venue.trim(),
                  address: address.trim(),
                  districtId: String(district.id),
                },
              };
              command(
                editing ? 'updateDetails' : 'create',
                editing
                  ? payload(fields)
                  : { countryCode: 'PE', sportId: 'futbol', ...fields }
              );
            }}
          />
        )}

        {/* ========================================================
            VISTA FILTRAR POR DISTRITO
            ======================================================== */}
        {page === 'filter' && (
          <View style={styles.formSectionCard}>
            <Field
              label="BUSCAR DISTRITO, PROVINCIA O DEPARTAMENTO"
              value={districtQuery}
              onChangeText={setDistrictQuery}
              placeholder="Escribe para filtrar distritos..."
            />

            {districts.slice(0, 8).map(value => (
              <Pressable
                key={value.id}
                disabled={busy}
                style={styles.districtResultCard}
                onPress={() => {
                  setFilterDistrict(value);
                  setPage('list');
                }}
              >
                <Text style={styles.text}>📍 {value.label}</Text>
                <Text style={styles.districtPickArrow}>Elegir ➔</Text>
              </Pressable>
            ))}

            <Button
              title="Ver todo el país (sin filtro de distrito)"
              secondary
              onPress={() => {
                setFilterDistrict(null);
                setPage('list');
              }}
            />
          </View>
        )}

        {/* ========================================================
            VISTA DETALLE: Sala de Convocatoria Oficial (Waiting Room UI)
            ======================================================== */}
        {page === 'detail' && room && (
          <CompetitionRoomView
            room={room}
            user={user}
            match={match}
            own={own}
            me={me}
            myTeam={myTeam}
            isHost={isHost}
            isCaptain={isCaptain}
            preparing={preparing}
            busy={busy}
            manageRoles={manageRoles}
            setManageRoles={setManageRoles}
            scoreA={scoreA}
            setScoreA={setScoreA}
            scoreB={scoreB}
            setScoreB={setScoreB}
            disputeReason={disputeReason}
            setDisputeReason={setDisputeReason}
            reason={reason}
            setReason={setReason}
            dateLabel={dateLabel}
            payload={payload}
            command={command}
            editDetails={editDetails}
            requireTestAlert={requireTestAlert}
            onOpenChat={() => setPage('chat')}
            onError={setError}
          />
        )}
      </ScrollView>

      {/* Bottom Sheet: Ordenar resultados (Explorar) */}
      <BottomSheet
        visible={sortSheetVisible}
        onClose={() => setSortSheetVisible(false)}
        title="Ordenar salas"
        subtitle="Elige cómo priorizar las convocatorias"
      >
        <View style={{ gap: 8 }}>
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.sheetOptionRow, active && styles.sheetOptionRowActive]}
                onPress={() => {
                  try { Haptics.selectionAsync(); } catch (e) {}
                  setSortBy(opt.id);
                  setSortSheetVisible(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.sheetOptionText, active && styles.sheetOptionTextActive]}>
                  {opt.label}
                </Text>
                {active ? <Text style={styles.sheetOptionCheck}>✓</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Filtrar por nivel OVR */}
      <BottomSheet
        visible={levelSheetVisible}
        onClose={() => setLevelSheetVisible(false)}
        title="Filtrar por nivel"
        subtitle="Selecciona la categoría Glicko-2 / OVR"
      >
        <View style={{ gap: 8 }}>
          {LEVEL_OPTIONS.map((opt) => {
            const active = filterLevel === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.sheetOptionRow, active && styles.sheetOptionRowActive]}
                onPress={() => {
                  try { Haptics.selectionAsync(); } catch (e) {}
                  setFilterLevel(opt.id);
                  setLevelSheetVisible(false);
                  setToast({
                    visible: true,
                    message: opt.id === 'all' ? 'Mostrando todos los niveles' : `Filtro: ${opt.label}`,
                    type: 'info',
                  });
                }}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetOptionText, active && styles.sheetOptionTextActive]}>
                    {opt.label}
                  </Text>
                  <Text style={styles.sheetOptionDesc}>{opt.desc}</Text>
                </View>
                {active ? <Text style={styles.sheetOptionCheck}>✓</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 16
  },
  subPageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  backIconText: {
    color: THEME.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700'
  },
  subPageKicker: {
    color: THEME.colors.primary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.6
  },
  subPageTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums']
  },

  // 1. HUD HEADER & LAUNCHPAD
  hudHeaderSection: {
    gap: 10
  },
  hudTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  hudTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  neonPulseDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: THEME.colors.neonPitch
  },
  hudMainTitle: {
    color: THEME.colors.onSurface,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.8
  },
  regionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceLow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    maxWidth: 165
  },
  regionPillIcon: {
    fontSize: 11
  },
  regionPillText: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  availabilitySwitchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.surfaceLow,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 10
  },
  availabilitySwitchCardOn: {
    backgroundColor: 'rgba(0, 255, 135, 0.08)',
    borderColor: 'rgba(0, 255, 135, 0.35)'
  },
  availabilitySwitchCardInRoom: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.4)'
  },
  availabilityLeftCol: {
    flex: 1,
    gap: 3
  },
  availabilityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  availabilityStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.outline
  },
  availabilityStatusDotOn: {
    backgroundColor: THEME.colors.neonPitch
  },
  availabilityStatusDotInRoom: {
    backgroundColor: '#F59E0B'
  },
  availabilityTitleText: {
    color: THEME.colors.onSurface,
    fontSize: 11.5,
    fontWeight: '900',
    letterSpacing: 0.6
  },
  availabilitySubText: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 11,
    fontWeight: '600'
  },
  powerTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceHigh,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)'
  },
  powerTogglePillOn: {
    backgroundColor: THEME.colors.neonPitch,
    borderColor: THEME.colors.neonPitch
  },
  powerTogglePillInRoom: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B'
  },
  powerToggleKnob: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.colors.outline
  },
  powerToggleKnobOn: {
    backgroundColor: THEME.colors.surfaceLowest
  },
  powerToggleKnobInRoom: {
    backgroundColor: THEME.colors.surfaceLowest
  },
  powerToggleText: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6
  },
  powerToggleTextOn: {
    color: THEME.colors.surfaceLowest
  },
  powerToggleTextInRoom: {
    color: THEME.colors.surfaceLowest
  },
  salasTabRow: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surfaceLow,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)'
  },
  salasTabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8
  },
  salasTabBtnActive: {
    backgroundColor: THEME.colors.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 135, 0.3)'
  },
  salasTabText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.colors.outline,
    letterSpacing: 0.6
  },
  salasTabTextActive: {
    color: THEME.colors.neonPitch
  },
  launchpadRow: {
    flexDirection: 'row',
    gap: 8
  },
  createLobbyHeroBtn: {
    flex: 2,
    height: 44,
    borderRadius: 10,
    backgroundColor: THEME.colors.neonPitch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: THEME.colors.neonPitch,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4
  },
  createLobbyPlusIcon: {
    color: THEME.colors.surfaceLowest,
    fontSize: 16,
    fontWeight: '900'
  },
  createLobbyHeroText: {
    color: THEME.colors.surfaceLowest,
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.8
  },
  pinCodeQuickBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceHigh,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)'
  },
  pinCodeKeyIcon: {
    fontSize: 13
  },
  pinCodeQuickText: {
    color: THEME.colors.onSurface,
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6
  },

  // 2. TELEMETRY TICKER
  telemetryTicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.surfaceLow,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)'
  },
  telemetryTickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1
  },
  telemetryRadarIcon: {
    color: THEME.colors.neonSecondary,
    fontSize: 14,
    fontWeight: '900'
  },
  telemetryTickerText: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 11,
    flexShrink: 1
  },
  telemetryBold: {
    color: THEME.colors.onSurface,
    fontWeight: '800'
  },
  telemetryNeon: {
    color: THEME.colors.neonPitch,
    fontWeight: '800'
  },
  telemetryRefreshIcon: {
    color: THEME.colors.neonPitch,
    fontSize: 16,
    fontWeight: '900',
    marginLeft: 8
  },

  // 3. SEARCH & FILTER PILLS
  searchAndFilterBlock: {
    gap: 8
  },
  searchFieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceHigh,
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)'
  },
  searchFieldIcon: {
    fontSize: 14,
    marginRight: 8
  },
  searchFieldInput: {
    flex: 1,
    color: THEME.colors.onSurface,
    fontSize: 13,
    fontWeight: '600'
  },
  clearSearchIconBtn: {
    padding: 4,
    marginRight: 4
  },
  clearSearchIconText: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 12,
    fontWeight: '900'
  },
  tuneInlineBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: THEME.colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tuneInlineBtnActive: {
    backgroundColor: 'rgba(0, 255, 135, 0.2)',
    borderWidth: 1,
    borderColor: THEME.colors.neonPitch
  },
  tuneInlineIcon: {
    fontSize: 13
  },
  filterPillsCarousel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 2
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 11,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.surfaceHigh,
    gap: 5
  },
  filterPillActive: {
    backgroundColor: THEME.colors.neonPitch
  },
  filterPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.neonPitch
  },
  filterPillDotActive: {
    backgroundColor: THEME.colors.surfaceLowest
  },
  filterPillEmoji: {
    fontSize: 11
  },
  filterPillText: {
    color: THEME.colors.onSurface,
    fontSize: 11,
    fontWeight: '700'
  },
  filterPillTextActive: {
    color: THEME.colors.surfaceLowest,
    fontWeight: '900'
  },
  filtersPanel: {
    backgroundColor: THEME.colors.surfaceLow,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)'
  },
  filterDistrictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8
  },
  filterSectionTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.colors.onSurfaceVariant,
    letterSpacing: 0.7
  },
  districtSelectMiniBtn: {
    backgroundColor: THEME.colors.surfaceHigh,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6
  },
  districtSelectMiniText: {
    color: THEME.colors.neonPitch,
    fontSize: 11,
    fontWeight: '800'
  },
  districtClearMiniBtn: {
    backgroundColor: THEME.colors.surfaceContainer,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6
  },
  districtClearMiniText: {
    color: THEME.colors.coralError,
    fontSize: 11,
    fontWeight: '800'
  },

  // 4. TACTICAL CONVOCATORIAS LIST CARDS
  cardsColumn: {
    gap: 12
  },
  lobbyCard: {
    backgroundColor: THEME.colors.surfaceContainer,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)'
  },
  lobbyCardUrgent: {
    borderColor: 'rgba(0, 255, 135, 0.3)'
  },
  cardLeftAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: THEME.colors.neonPitch
  },
  lobbyCardInner: {
    padding: 14,
    paddingLeft: 16,
    gap: 10
  },
  cardHeaderBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  cardBadgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap'
  },
  formatPill: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.sm
  },
  formatPillText: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  codeTagSmall: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 10.5,
    fontWeight: '800',
    backgroundColor: THEME.colors.surfaceHigh,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  badgeOpen: {
    backgroundColor: 'rgba(0, 255, 135, 0.14)'
  },
  badgeOpenText: {
    color: THEME.colors.neonPitch
  },
  badgeUrgent: {
    backgroundColor: THEME.colors.coralErrorBg
  },
  badgeUrgentText: {
    color: THEME.colors.coralError
  },
  badgeFull: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)'
  },
  badgeFullText: {
    color: THEME.colors.gold
  },
  badgePlaying: {
    backgroundColor: 'rgba(59, 130, 246, 0.18)'
  },
  badgePlayingText: {
    color: '#60A5FA'
  },
  badgePending: {
    backgroundColor: 'rgba(6, 182, 212, 0.18)'
  },
  badgePendingText: {
    color: '#22D3EE'
  },
  badgeDisputed: {
    backgroundColor: THEME.colors.coralErrorBg
  },
  badgeDisputedText: {
    color: THEME.colors.coralError
  },
  badgeFinished: {
    backgroundColor: 'rgba(125, 255, 162, 0.15)'
  },
  badgeFinishedText: {
    color: THEME.colors.neonSecondary
  },
  badgeCancelled: {
    backgroundColor: 'rgba(132, 149, 133, 0.15)'
  },
  badgeCancelledText: {
    color: THEME.colors.outline
  },
  venueInfoBlock: {
    gap: 2
  },
  venueHeading: {
    color: THEME.colors.onSurface,
    fontSize: 16,
    fontWeight: '800'
  },
  venueLocationSub: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 12
  },
  slotsProgressBlock: {
    gap: 5
  },
  slotsProgressLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  slotsConfirmedText: {
    color: THEME.colors.onSurface,
    fontSize: 11,
    fontWeight: '700'
  },
  slotsRemainingText: {
    color: THEME.colors.neonSecondary,
    fontSize: 11,
    fontWeight: '800'
  },
  slotsProgressBarBg: {
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.colors.surfaceLowest,
    overflow: 'hidden'
  },
  slotsProgressBarFill: {
    height: '100%',
    backgroundColor: THEME.colors.neonSecondary,
    borderRadius: 4
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)'
  },
  cardFooterMeta: {
    gap: 1
  },
  cardMetaOverline: {
    color: THEME.colors.outline,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  cardMetaValue: {
    color: THEME.colors.onSurface,
    fontSize: 12,
    fontWeight: '800'
  },
  cardCtaBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardCtaBtnPrimary: {
    backgroundColor: THEME.colors.neonPitch
  },
  cardCtaBtnSecondary: {
    backgroundColor: THEME.colors.surfaceHigh
  },
  cardCtaBtnText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6
  },
  cardCtaBtnTextPrimary: {
    color: THEME.colors.surfaceLowest
  },
  cardCtaBtnTextSecondary: {
    color: THEME.colors.onSurface
  },

  // 5. RADAR WIDGET
  radarWidgetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.surfaceLow,
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 135, 0.2)'
  },
  radarWidgetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1
  },
  radarWidgetCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: THEME.colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 135, 0.35)'
  },
  radarWidgetIcon: {
    color: THEME.colors.neonPitch,
    fontSize: 18,
    fontWeight: '900'
  },
  radarWidgetTitle: {
    color: THEME.colors.onSurface,
    fontSize: 13.5,
    fontWeight: '800'
  },
  radarWidgetSub: {
    color: THEME.colors.onSurfaceVariant,
    fontSize: 11.5,
    marginTop: 1
  },
  radarWidgetArrow: {
    color: THEME.colors.neonPitch,
    fontSize: 16,
    fontWeight: '900'
  },

  // COMMON COMPONENTS & FORMS
  sectionCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  formSectionCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  formatOptionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  formatOptionBtnActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary
  },
  formatOptionText: {
    color: THEME.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700'
  },
  formatOptionTextActive: {
    color: THEME.colors.textOnPrimary,
    fontWeight: '800'
  },
  selectedDistrictBanner: {
    backgroundColor: THEME.colors.primaryLight,
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.22)'
  },
  selectedDistrictText: {
    color: THEME.colors.primary,
    fontSize: 13,
    fontWeight: '700'
  },
  districtResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.cardElevated,
    padding: 13,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  districtPickArrow: {
    color: THEME.colors.primary,
    fontSize: 12,
    fontWeight: '800'
  },
  finalScoreBig: {
    color: THEME.colors.primary,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
    marginVertical: 4
  },
  heading: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800'
  },
  text: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    flexShrink: 1
  },
  muted: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    flexShrink: 1
  },
  label: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4
  },
  fieldContainer: {
    gap: 4
  },
  input: {
    color: THEME.colors.textPrimary,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    padding: 13,
    fontSize: 14,
    backgroundColor: THEME.colors.cardElevated
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  button: {
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46
  },
  primaryAction: {
    backgroundColor: THEME.colors.primary
  },
  primaryActionText: {
    color: THEME.colors.textOnPrimary,
    fontWeight: '800',
    fontSize: 13.5,
    letterSpacing: 0.4
  },
  dangerAction: {
    backgroundColor: THEME.colors.dangerLight,
    borderWidth: 1,
    borderColor: THEME.colors.danger
  },
  dangerActionText: {
    color: THEME.colors.danger,
    fontWeight: '800'
  },
  secondary: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  buttonText: {
    color: THEME.colors.textPrimary,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center'
  },
  errorBox: {
    backgroundColor: THEME.colors.dangerLight,
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  error: {
    color: THEME.colors.dangerDark,
    fontSize: 12.5,
    flex: 1
  },
  retryBtn: {
    backgroundColor: THEME.colors.danger,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.sm
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700'
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12
  },
  loadingText: {
    color: THEME.colors.textSecondary,
    fontSize: 13.5,
    textAlign: 'center'
  },
  emptyCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginVertical: 6,
    gap: 8
  },
  emptyIcon: {
    fontSize: 34,
    marginBottom: 2
  },
  emptyTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center'
  },
  emptySubtitle: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18
  },
  codeContainer: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 16,
    gap: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  matchNoticeBox: {
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.25)'
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: 14,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  sheetOptionRowActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  sheetOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  sheetOptionTextActive: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },
  sheetOptionDesc: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  sheetOptionCheck: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginLeft: THEME.spacing.sm,
  }
});
