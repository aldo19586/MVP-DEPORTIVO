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
  Share,
  Platform,
  KeyboardAvoidingView,
  AppState
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { THEME } from '../theme';
import CompetitionChat from './CompetitionChat';
import Toast from '../components/Toast';
import BottomSheet from '../components/BottomSheet';
import CompetitionListView from '../components/CompetitionListView';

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
  const [picker, setPicker] = useState(null);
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
      if (name === 'leave') {
        setRoom(null);
        setPage('list');
        await refresh();
      } else {
        setRoom(prev =>
          prev?.id === result.data.id && prev.revision > result.data.revision ? prev : result.data
        );
        setEditing(false);
        setPicker(null);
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

  const selectDate = (event, value) => {
    if (Platform.OS === 'android') setPicker(null);
    if (event.type === 'dismissed') return;
    if (value) setWhen(value);
  };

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
              onPress={() => (page === 'details' ? setPage('create') : goList())}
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
            VISTA CREAR / FILTRAR / DETALLES DE CANCHA
            ======================================================== */}
        {(page === 'create' || page === 'filter' || page === 'details') && (
          <View style={styles.formSectionCard}>
            {page === 'create' && (
              <>
                <Text style={styles.label}>MODALIDAD DE FÚTBOL</Text>
                <View style={styles.row}>
                  {formats.map(value => (
                    <TouchableOpacity
                      key={value}
                      style={[
                        styles.formatOptionBtn,
                        format === value && styles.formatOptionBtnActive
                      ]}
                      onPress={() => setFormat(value)}
                      disabled={busy}
                    >
                      <Text
                        style={[
                          styles.formatOptionText,
                          format === value && styles.formatOptionTextActive
                        ]}
                      >
                        Fútbol {value.split('v')[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {page === 'create' && district && (
              <Button
                title={`Continuar con ${district.label} ➔`}
                primaryStyle
                onPress={() => setPage('details')}
              />
            )}

            {page !== 'details' && (
              <Field
                label="BUSCAR DISTRITO, PROVINCIA O DEPARTAMENTO"
                value={districtQuery}
                onChangeText={setDistrictQuery}
                placeholder="Escribe para filtrar distritos..."
              />
            )}

            {page === 'details' && district ? (
              <View style={styles.selectedDistrictBanner}>
                <Text style={styles.selectedDistrictText}>📍 Ubicación: {district.label}</Text>
              </View>
            ) : null}

            {(page === 'details' ? [] : districts.slice(0, 8)).map(value => (
              <Pressable
                key={value.id}
                disabled={busy}
                style={styles.districtResultCard}
                onPress={() => {
                  if (page === 'filter') {
                    setFilterDistrict(value);
                    setPage('list');
                  } else {
                    setDistrict(value);
                    setDistricts([]);
                    setPage('details');
                  }
                }}
              >
                <Text style={styles.text}>📍 {value.label}</Text>
                <Text style={styles.districtPickArrow}>Elegir ➔</Text>
              </Pressable>
            ))}

            {page === 'filter' && (
              <Button
                title="Ver todo el país (sin filtro de distrito)"
                secondary
                onPress={() => {
                  setFilterDistrict(null);
                  setPage('list');
                }}
              />
            )}

            {page === 'details' && district && (
              <>
                <Field
                  label="NOMBRE DEL COMPLEJO DEPORTIVO / CANCHA"
                  value={venue}
                  onChangeText={setVenue}
                  placeholder="Ej. Cancha Gol Surco • Sintética 2"
                  maxLength={120}
                  editable={!busy}
                />
                <Field
                  label="DIRECCIÓN EXACTA"
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Ej. Av. Caminos del Inca 1420"
                  maxLength={240}
                  editable={!busy}
                />
                <Text style={styles.muted}>
                  Horario oficial de Perú. Coordina previamente la disponibilidad del campo.
                </Text>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title={when ? dateLabel(when) : '📅 Elegir fecha'}
                      secondary
                      disabled={busy}
                      onPress={() => setPicker('date')}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="⏰ Elegir hora"
                      secondary
                      disabled={busy}
                      onPress={() => setPicker('time')}
                    />
                  </View>
                </View>
                {picker && (
                  <>
                    <DateTimePicker
                      value={when || new Date()}
                      mode={picker}
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      timeZoneName="America/Lima"
                      themeVariant="light"
                      onChange={selectDate}
                    />
                    <Button title="Confirmar Fecha / Hora" secondary onPress={() => setPicker(null)} />
                  </>
                )}
                <Button
                  title={editing ? 'GUARDAR CAMBIOS' : 'CREAR Y OBTENER CÓDIGO DE SALA'}
                  primaryStyle
                  disabled={busy || !venue.trim() || !address.trim() || !when}
                  onPress={() => {
                    const fields = {
                      formatId: format,
                      scheduledAt: when.toISOString(),
                      timeZone: 'America/Lima',
                      venue: {
                        name: venue.trim(),
                        address: address.trim(),
                        districtId: String(district.id)
                      }
                    };
                    command(
                      editing ? 'updateDetails' : 'create',
                      editing
                        ? payload(fields)
                        : { countryCode: 'PE', sportId: 'futbol', ...fields }
                    );
                  }}
                />
              </>
            )}
          </View>
        )}

        {/* ========================================================
            VISTA DETALLE: Sala de Convocatoria Activa (Tactical Pitch Split View)
            (Stitch: matchsport_lobbyroomscreen_sala_de_convocatoria_activa)
            ======================================================== */}
        {page === 'detail' && room && (
          <>
            {/* 1. Top Match Atmosphere Context Card */}
            <View style={styles.roomHeaderCard}>
              <View style={styles.cardHeaderBadgesRow}>
                <View style={styles.formatPill}>
                  <Text style={styles.formatPillText}>
                    FÚTBOL {room.formatId?.split('v')[0] || '5'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.copyCodePillBtn}
                  onPress={async () => {
                    try {
                      await Clipboard.setStringAsync(room.code);
                      Alert.alert('Código Copiado', `Código #${room.code} copiado al portapapeles.`);
                    } catch (e) {
                      setError(e.message);
                    }
                  }}
                >
                  <Text style={styles.copyCodePillText}>#{room.code} 📋</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.detailVenueTitle}>{room.venue?.name}</Text>
              <Text style={styles.muted}>
                📍 {room.venue?.address} · {room.district}
              </Text>

              <View style={styles.detailTimeAndStatusRow}>
                <View style={styles.detailScheduleBadge}>
                  <Text style={styles.detailScheduleText}>⏰ {dateLabel(room.scheduledAt)}</Text>
                </View>
                <View style={styles.detailStateBadge}>
                  <Text style={styles.detailStateText}>
                    {room.status === 'CANCELLED'
                      ? 'CANCELADA'
                      : room.status === 'IN_PROGRESS'
                      ? '⚽ EN JUEGO'
                      : room.status === 'RESULT_PENDING'
                      ? 'CONFIRMANDO MARCADOR'
                      : room.status === 'DISPUTED'
                      ? '⚖️ EN DISPUTA'
                      : room.status === 'FINISHED'
                      ? '🏆 FINALIZADO'
                      : room.status === 'FULL'
                      ? 'CUPOS COMPLETOS'
                      : 'SALA DE ESPERA'}
                  </Text>
                </View>
              </View>

              {/* Quick Room Actions: Copiar, Compartir & Chat */}
              <View style={styles.detailQuickActionsBar}>
                {own ? (
                  <TouchableOpacity
                    style={styles.openChatNeonBtn}
                    onPress={() => setPage('chat')}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.openChatNeonIcon}>💬</Text>
                    <Text style={styles.openChatNeonText}>CANAL TÁCTICO / CHAT EN VIVO</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.guestNoticePill}>
                    <Text style={styles.guestNoticeText}>Únete a un equipo para activar el chat</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.shareLinkBtn}
                  onPress={() =>
                    Share.share({
                      message: `MatchSport · Fútbol ${room.formatId?.split('v')[0]}\n${room.venue?.name}, ${room.district}\n${dateLabel(room.scheduledAt)} (Perú)\nCódigo: ${room.code}`
                    }).catch(e => setError(e.message))
                  }
                >
                  <Text style={styles.shareLinkBtnText}>📤 Invitar</Text>
                </TouchableOpacity>
              </View>
            </View>

            {match && (
              <View style={styles.matchNoticeBox}>
                <Text style={styles.text}>
                  ⚽ Partido oficial iniciado el {dateLabel(match.startedAt)}. Alineaciones bloqueadas.
                </Text>
              </View>
            )}

            {/* Resultado Final Oficial */}
            {room.status === 'FINISHED' && (
              <View style={[styles.sectionCard, { borderColor: THEME.colors.neonPitch, borderWidth: 1.5 }]}>
                <Text style={styles.heading}>🏆 Resultado Oficial Confirmado</Text>
                <Text style={styles.finalScoreBig}>
                  {room.finalScore ? `${room.finalScore.teamA} - ${room.finalScore.teamB}` : '-'}
                </Text>
                <Text style={[styles.text, { textAlign: 'center', fontWeight: '800' }]}>
                  {room.outcome === 'draw'
                    ? '🤝 Empate Oficial'
                    : room.outcome === 'teamA'
                    ? '🏆 Victoria Equipo A'
                    : '🏆 Victoria Equipo B'}
                </Text>
                {room.ratingUpdates && room.ratingUpdates[user.id] && (
                  <Text style={[styles.muted, { textAlign: 'center', marginTop: 4, color: THEME.colors.neonPitch }]}>
                    Tu nuevo rating Glicko-2: {Math.round(room.ratingUpdates[user.id].newRating)} (
                    {room.ratingUpdates[user.id].ratingChange >= 0 ? '+' : ''}
                    {Math.round(room.ratingUpdates[user.id].ratingChange)} pts)
                  </Text>
                )}
                {room.resolvedBy && (
                  <Text style={[styles.muted, { textAlign: 'center', fontSize: 12, marginTop: 4 }]}>
                    Dictamen SuperAdmin: {room.resolutionReason}
                  </Text>
                )}
              </View>
            )}

            {/* Disputa Arbitral en Revisión */}
            {room.status === 'DISPUTED' && (
              <View style={[styles.sectionCard, { borderColor: THEME.colors.gold, borderWidth: 1.5 }]}>
                <Text style={styles.heading}>⚖️ Disputa Arbitral en Revisión</Text>
                <Text style={styles.text}>
                  {room.dispute?.reason || 'Discrepancia en el marcador reportado'}
                </Text>
                <Text style={styles.muted}>
                  El SuperAdmin está evaluando el acta congelada para emitir el dictamen oficial.
                </Text>
              </View>
            )}

            {/* Marcador Pendiente de Confirmación */}
            {room.status === 'RESULT_PENDING' && (
              <View style={[styles.sectionCard, { borderColor: '#06b6d4', borderWidth: 1.5 }]}>
                <Text style={styles.heading}>⚽ Marcador Reportado</Text>
                <Text style={styles.text}>
                  Capitán {room.report?.reportedTeam === 'teamA' ? 'Equipo A' : 'Equipo B'} reportó:{' '}
                  {room.report?.score?.teamA} - {room.report?.score?.teamB}
                </Text>
                {isCaptain && room.report?.reportedTeam !== myTeam ? (
                  <>
                    <Button
                      title={`✓ Confirmar resultado (${room.report?.score?.teamA} - ${room.report?.score?.teamB})`}
                      primaryStyle
                      disabled={busy}
                      onPress={() =>
                        command('confirmScore', payload({ reportId: room.report?.reportId }))
                      }
                    />
                    <Field
                      label="MOTIVO SI HAY DISCREPANCIA"
                      value={disputeReason}
                      onChangeText={setDisputeReason}
                      placeholder="Describe el marcador correcto..."
                      maxLength={200}
                    />
                    <Button
                      title="⚖️ Disputar marcador"
                      dangerStyle
                      disabled={busy || !disputeReason.trim()}
                      onPress={() =>
                        command(
                          'disputeScore',
                          payload({
                            reportId: room.report?.reportId,
                            reason: disputeReason.trim()
                          })
                        )
                      }
                    />
                  </>
                ) : (
                  <Text style={styles.muted}>
                    {room.report?.reportedTeam === myTeam
                      ? 'Esperando confirmación del capitán rival...'
                      : 'Esperando validación cruzada de los capitanes.'}
                  </Text>
                )}
              </View>
            )}

            {/* Reportar Marcador (Solo Capitán en Partido IN_PROGRESS) */}
            {room.status === 'IN_PROGRESS' && isCaptain && (
              <View style={styles.sectionCard}>
                <Text style={styles.heading}>⚽ Reportar Marcador Final</Text>
                <Text style={styles.muted}>Como capitán, ingresa los goles al terminar el partido:</Text>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="GOLES EQUIPO A"
                      value={scoreA}
                      onChangeText={setScoreA}
                      keyboardType="numeric"
                      maxLength={2}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field
                      label="GOLES EQUIPO B"
                      value={scoreB}
                      onChangeText={setScoreB}
                      keyboardType="numeric"
                      maxLength={2}
                    />
                  </View>
                </View>
                <Button
                  title="ENVIAR MARCADOR OFICIAL"
                  primaryStyle
                  disabled={
                    busy ||
                    scoreA === '' ||
                    scoreB === '' ||
                    isNaN(Number(scoreA)) ||
                    isNaN(Number(scoreB))
                  }
                  onPress={() =>
                    command(
                      'reportScore',
                      payload({
                        score: { teamA: Number(scoreA), teamB: Number(scoreB) }
                      })
                    )
                  }
                />
              </View>
            )}

            {/* 2. Tactical Pitch Split View (Equipo A Esmeralda vs Equipo B Coral) */}
            <View style={styles.tacticalPitchContainer}>
              {/* Team A Header & Lineup */}
              <View style={styles.teamSectionBlock}>
                <View style={styles.teamHeaderBarA}>
                  <View style={styles.teamHeaderLeft}>
                    <View style={styles.teamCircleA}>
                      <Text style={styles.teamCircleTextA}>A</Text>
                    </View>
                    <View>
                      <Text style={styles.teamNameTitle}>Equipo A · Esmeralda</Text>
                      <Text style={styles.teamCountSubA}>
                        {(room.teamA || []).length}/{room.playersPerTeam} convocados
                      </Text>
                    </View>
                  </View>
                  <View style={styles.teamOvrRight}>
                    <Text style={styles.teamOvrLabel}>CAPITÁN</Text>
                    <Text style={styles.teamOvrValA}>
                      {(room.teamA || []).find(m => m.id === room.captains?.teamA)?.name?.split(' ')[0] || 'Por asignar'}
                    </Text>
                  </View>
                </View>

                {(room.teamA || []).map((member, idx) => {
                  const isCap = room.captains?.teamA === member.id;
                  return (
                    <View key={member.id} style={styles.slotRowCard}>
                      <View style={styles.slotRowLeft}>
                        <View style={styles.dorsalCircleA}>
                          <Text style={styles.dorsalTextA}>
                            {String(idx + 1).padStart(2, '0')}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.playerNameWithCapRow}>
                            <Text style={styles.slotPlayerName} numberOfLines={1}>
                              {member.name}
                            </Text>
                            {isCap && (
                              <View style={styles.capBadgeA}>
                                <Text style={styles.capBadgeTextA}>CAP</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.slotPlayerMeta}>
                            {member.id === room.hostUserId ? 'Anfitrión de Sala' : 'Titular Confirmado'}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.readyStatusTag, member.ready ? styles.readyTagOn : styles.readyTagOff]}>
                        <Text style={[styles.readyStatusTagText, member.ready ? styles.readyTextOn : styles.readyTextOff]}>
                          {member.ready ? '✓ LISTO' : '⭮ EQUIPANDO'}
                        </Text>
                      </View>

                      {preparing && manageRoles && member.id !== user.id && (
                        <View style={styles.transferBtnsRow}>
                          {isHost && (
                            <TouchableOpacity
                              style={styles.transferMiniBtn}
                              disabled={busy}
                              onPress={() => command('transferHost', payload({ targetUserId: member.id }))}
                            >
                              <Text style={styles.transferMiniText}>Dar Host</Text>
                            </TouchableOpacity>
                          )}
                          {room.captains?.teamA === user.id && (
                            <TouchableOpacity
                              style={styles.transferMiniBtn}
                              disabled={busy}
                              onPress={() => command('transferCaptain', payload({ targetUserId: member.id }))}
                            >
                              <Text style={styles.transferMiniText}>Dar CAP</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}

                {!own && preparing && (room.teamACount ?? room.teamA?.length ?? 0) < room.playersPerTeam && (
                  <TouchableOpacity
                    style={styles.joinSlotGhostBtnA}
                    disabled={busy}
                    onPress={() => {
                      if (requireTestAlert('unirte a un equipo en la sala')) return;
                      command('join', {
                        code: room.code,
                        team: 'teamA',
                        expectedRevision: room.revision
                      });
                    }}
                  >
                    <Text style={styles.joinSlotGhostTextA}>
                      + Unirme como Titular al Equipo A ({room.teamACount ?? room.teamA?.length ?? 0}/{room.playersPerTeam})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* VS Center Pitch Divider Module */}
              <View style={styles.vsCenterDivider}>
                <View style={styles.vsCenterLine} />
                <View style={styles.vsCenterPill}>
                  <Text style={styles.vsSideTextA}>EQ. A</Text>
                  <View style={styles.vsCoreBox}>
                    <Text style={styles.vsCoreText}>VS</Text>
                  </View>
                  <Text style={styles.vsSideTextB}>EQ. B</Text>
                </View>
              </View>

              {/* Team B Header & Lineup */}
              <View style={styles.teamSectionBlock}>
                <View style={styles.teamHeaderBarB}>
                  <View style={styles.teamHeaderLeft}>
                    <View style={styles.teamCircleB}>
                      <Text style={styles.teamCircleTextB}>B</Text>
                    </View>
                    <View>
                      <Text style={styles.teamNameTitle}>Equipo B · Furia Coral</Text>
                      <Text style={styles.teamCountSubB}>
                        {(room.teamB || []).length}/{room.playersPerTeam} convocados
                      </Text>
                    </View>
                  </View>
                  <View style={styles.teamOvrRight}>
                    <Text style={styles.teamOvrLabel}>CAPITÁN</Text>
                    <Text style={styles.teamOvrValB}>
                      {(room.teamB || []).find(m => m.id === room.captains?.teamB)?.name?.split(' ')[0] || 'Por asignar'}
                    </Text>
                  </View>
                </View>

                {(room.teamB || []).map((member, idx) => {
                  const isCap = room.captains?.teamB === member.id;
                  return (
                    <View key={member.id} style={styles.slotRowCard}>
                      <View style={styles.slotRowLeft}>
                        <View style={styles.dorsalCircleB}>
                          <Text style={styles.dorsalTextB}>
                            {String(idx + 1).padStart(2, '0')}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.playerNameWithCapRow}>
                            <Text style={styles.slotPlayerName} numberOfLines={1}>
                              {member.name}
                            </Text>
                            {isCap && (
                              <View style={styles.capBadgeB}>
                                <Text style={styles.capBadgeTextB}>CAP</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.slotPlayerMeta}>
                            {member.id === room.hostUserId ? 'Anfitrión de Sala' : 'Titular Confirmado'}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.readyStatusTag, member.ready ? styles.readyTagOnB : styles.readyTagOff]}>
                        <Text style={[styles.readyStatusTagText, member.ready ? styles.readyTextOnB : styles.readyTextOff]}>
                          {member.ready ? '✓ LISTO' : '⭮ EQUIPANDO'}
                        </Text>
                      </View>

                      {preparing && manageRoles && member.id !== user.id && (
                        <View style={styles.transferBtnsRow}>
                          {isHost && (
                            <TouchableOpacity
                              style={styles.transferMiniBtn}
                              disabled={busy}
                              onPress={() => command('transferHost', payload({ targetUserId: member.id }))}
                            >
                              <Text style={styles.transferMiniText}>Dar Host</Text>
                            </TouchableOpacity>
                          )}
                          {room.captains?.teamB === user.id && (
                            <TouchableOpacity
                              style={styles.transferMiniBtn}
                              disabled={busy}
                              onPress={() => command('transferCaptain', payload({ targetUserId: member.id }))}
                            >
                              <Text style={styles.transferMiniText}>Dar CAP</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}

                {!own && preparing && (room.teamBCount ?? room.teamB?.length ?? 0) < room.playersPerTeam && (
                  <TouchableOpacity
                    style={styles.joinSlotGhostBtnB}
                    disabled={busy}
                    onPress={() => {
                      if (requireTestAlert('unirte a un equipo en la sala')) return;
                      command('join', {
                        code: room.code,
                        team: 'teamB',
                        expectedRevision: room.revision
                      });
                    }}
                  >
                    <Text style={styles.joinSlotGhostTextB}>
                      + Unirme como Titular al Equipo B ({room.teamBCount ?? room.teamB?.length ?? 0}/{room.playersPerTeam})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* 3. Captain Control Panel & Status Bottom Dock */}
            {(room.status === 'CANCELLED' || own || !preparing) && (
            <View style={styles.bottomControlDock}>
              {room.status === 'CANCELLED' ? (
                <Text style={styles.muted}>{room.cancelReason || 'Convocatoria cerrada'}</Text>
              ) : !own ? (
                !preparing ? (
                  <Text style={styles.muted}>
                    El partido ya comenzó. No se admiten más participantes.
                  </Text>
                ) : null
              ) : (
                <>
                  {preparing && (
                    <Button
                      title={me?.ready ? '✓ ESTOY LISTO (TOCA PARA QUITAR)' : 'MARCAR COMO LISTO PARA JUGAR'}
                      primaryStyle={!me?.ready}
                      secondary={!!me?.ready}
                      disabled={busy}
                      onPress={() => command('setReady', payload({ ready: !me?.ready }))}
                    />
                  )}

                  {preparing && isHost && (
                    <>
                      <Button
                        title="⚡ INICIAR PARTIDO OFICIAL"
                        primaryStyle
                        disabled={
                          busy ||
                          room.status !== 'FULL' ||
                          ![...room.teamA, ...room.teamB].every(member => member.ready) ||
                          Date.now() < Date.parse(room.scheduledAt)
                        }
                        onPress={() =>
                          Alert.alert(
                            'Iniciar partido',
                            'Se confirmarán los equipos y se cerrarán los cupos.',
                            [
                              { text: 'Volver', style: 'cancel' },
                              {
                                text: 'Iniciar',
                                onPress: () => command('start', payload({}))
                              }
                            ]
                          )
                        }
                      />
                      <Text style={styles.muted}>
                        Se habilita con los equipos completos, todos listos y desde la hora programada.
                      </Text>
                    </>
                  )}

                  {preparing && (
                    <View style={styles.subActionsDockRow}>
                      <TouchableOpacity
                        style={styles.dockSubBtn}
                        disabled={busy}
                        onPress={() => setManageRoles(val => !val)}
                      >
                        <Text style={styles.dockSubBtnText}>
                          {manageRoles ? '▴ Ocultar Opciones' : '⚙️ Opciones de Sala'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.dockSubBtn}
                        disabled={busy}
                        onPress={() => command('leave', payload({}))}
                      >
                        <Text style={styles.dockLeaveText}>🚪 Abandonar Sala</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {preparing && manageRoles && (
                    <View style={styles.manageRolesExpanded}>
                      <Button
                        title={`⇄ Cambiar al Equipo ${myTeam === 'teamA' ? 'B' : 'A'}`}
                        secondary
                        disabled={busy}
                        onPress={() =>
                          command(
                            'switchTeam',
                            payload({ team: myTeam === 'teamA' ? 'teamB' : 'teamA' })
                          )
                        }
                      />
                      {isHost && (
                        <>
                          <Button
                            title="✏️ Editar cancha, horario o modalidad"
                            secondary
                            disabled={busy}
                            onPress={editDetails}
                          />
                          <Field
                            label="MOTIVO DE CANCELACIÓN (SOLO ANFITRIÓN)"
                            value={reason}
                            onChangeText={setReason}
                            placeholder="Indica el motivo si deseas cancelar la sala..."
                            maxLength={1000}
                          />
                          <Button
                            title="Cancelar convocatoria"
                            dangerStyle
                            disabled={busy || !reason.trim()}
                            onPress={() =>
                              Alert.alert(
                                'Cancelar convocatoria',
                                'Se cerrará para todos sus participantes.',
                                [
                                  { text: 'Volver', style: 'cancel' },
                                  {
                                    text: 'Cancelar convocatoria',
                                    style: 'destructive',
                                    onPress: () => command('cancel', payload({ reason }))
                                  }
                                ]
                              )
                            }
                          />
                        </>
                      )}
                    </View>
                  )}
                </>
              )}
            </View>
            )}
          </>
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
    gap: 12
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
    fontWeight: '800'
  },
  subPageKicker: {
    color: THEME.colors.primary,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1
  },
  subPageTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.2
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

  // DETALLE DE SALA: LIGHT MODE DEPORTIVO ESTANDARIZADO
  roomHeaderCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  copyCodePillBtn: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.22)'
  },
  copyCodePillText: {
    color: THEME.colors.primary,
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6
  },
  detailVenueTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 19,
    fontWeight: '800'
  },
  detailTimeAndStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2
  },
  detailScheduleBadge: {
    backgroundColor: THEME.colors.cardElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  detailScheduleText: {
    color: THEME.colors.textPrimary,
    fontSize: 12,
    fontWeight: '700'
  },
  detailStateBadge: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.sm
  },
  detailStateText: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4
  },
  detailQuickActionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.cardElevated,
    padding: 8,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginTop: 4,
    gap: 8
  },
  openChatNeonBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.sm,
    gap: 6
  },
  openChatNeonIcon: {
    fontSize: 13
  },
  openChatNeonText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4
  },
  guestNoticePill: {
    flex: 1,
    paddingHorizontal: 8
  },
  guestNoticeText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600'
  },
  shareLinkBtn: {
    backgroundColor: THEME.colors.cardBg,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  shareLinkBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 12,
    fontWeight: '700'
  },
  tacticalPitchContainer: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 12,
    ...THEME.shadows.sm
  },
  teamSectionBlock: {
    gap: 8
  },
  teamHeaderBarA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.primaryLight,
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.16)',
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.primary
  },
  teamHeaderBarB: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.dangerLight,
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.16)',
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.danger
  },
  teamHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  teamCircleA: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  teamCircleTextA: {
    color: THEME.colors.textOnPrimary,
    fontSize: 13,
    fontWeight: '800'
  },
  teamCircleB: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center'
  },
  teamCircleTextB: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800'
  },
  teamNameTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 14.5,
    fontWeight: '800'
  },
  teamCountSubA: {
    color: THEME.colors.primary,
    fontSize: 11.5,
    fontWeight: '700'
  },
  teamCountSubB: {
    color: THEME.colors.danger,
    fontSize: 11.5,
    fontWeight: '700'
  },
  teamOvrRight: {
    alignItems: 'flex-end'
  },
  teamOvrLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4
  },
  teamOvrValA: {
    color: THEME.colors.primary,
    fontSize: 12.5,
    fontWeight: '800'
  },
  teamOvrValB: {
    color: THEME.colors.danger,
    fontSize: 12.5,
    fontWeight: '800'
  },
  slotRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.cardElevated,
    padding: 10,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    flexWrap: 'wrap',
    gap: 8
  },
  slotRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  dorsalCircleA: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dorsalTextA: {
    color: THEME.colors.primary,
    fontSize: 11.5,
    fontWeight: '800'
  },
  dorsalCircleB: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dorsalTextB: {
    color: THEME.colors.danger,
    fontSize: 11.5,
    fontWeight: '800'
  },
  playerNameWithCapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  slotPlayerName: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1
  },
  capBadgeA: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: THEME.radius.xs
  },
  capBadgeTextA: {
    color: THEME.colors.textOnPrimary,
    fontSize: 9,
    fontWeight: '800'
  },
  capBadgeB: {
    backgroundColor: THEME.colors.danger,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: THEME.radius.xs
  },
  capBadgeTextB: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800'
  },
  slotPlayerMeta: {
    color: THEME.colors.textSecondary,
    fontSize: 11.5
  },
  readyStatusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: THEME.radius.sm
  },
  readyTagOn: {
    backgroundColor: THEME.colors.successLight
  },
  readyTagOnB: {
    backgroundColor: THEME.colors.dangerLight
  },
  readyTagOff: {
    backgroundColor: THEME.colors.cardHighest
  },
  readyStatusTagText: {
    fontSize: 10.5,
    fontWeight: '800'
  },
  readyTextOn: {
    color: THEME.colors.primary
  },
  readyTextOnB: {
    color: THEME.colors.danger
  },
  readyTextOff: {
    color: THEME.colors.textSecondary
  },
  transferBtnsRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
    justifyContent: 'flex-end',
    paddingTop: 4
  },
  transferMiniBtn: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.sm
  },
  transferMiniText: {
    color: THEME.colors.textPrimary,
    fontSize: 11,
    fontWeight: '700'
  },
  joinSlotGhostBtnA: {
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.md,
    alignItems: 'center'
  },
  joinSlotGhostTextA: {
    color: THEME.colors.primary,
    fontSize: 13,
    fontWeight: '700'
  },
  joinSlotGhostBtnB: {
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: THEME.colors.danger,
    backgroundColor: THEME.colors.dangerLight,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.md,
    alignItems: 'center'
  },
  joinSlotGhostTextB: {
    color: THEME.colors.danger,
    fontSize: 13,
    fontWeight: '700'
  },
  vsCenterDivider: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
    position: 'relative'
  },
  vsCenterLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: THEME.colors.border
  },
  vsCenterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.cardElevated,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  vsSideTextA: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '800'
  },
  vsCoreBox: {
    backgroundColor: THEME.colors.cardBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radius.xs,
    borderWidth: 1,
    borderColor: THEME.colors.border
  },
  vsCoreText: {
    color: THEME.colors.textPrimary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8
  },
  vsSideTextB: {
    color: THEME.colors.danger,
    fontSize: 11,
    fontWeight: '800'
  },
  bottomControlDock: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm
  },
  subActionsDockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4
  },
  dockSubBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4
  },
  dockSubBtnText: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700'
  },
  dockLeaveText: {
    color: THEME.colors.danger,
    fontSize: 12.5,
    fontWeight: '700'
  },
  manageRolesExpanded: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border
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
