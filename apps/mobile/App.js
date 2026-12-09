import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, SafeAreaView, ActivityIndicator, Text, Pressable, TouchableOpacity, Platform, StatusBar as RNStatusBar } from 'react-native';
import { registerRootComponent } from 'expo';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { api, onSessionExpired } from './src/services/api';
import { storage } from './src/services/storage';
import { socketService } from './src/services/socket';
import { notificationService } from './src/services/notificationService';
import { THEME } from './src/theme';

// Pantallas
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import CompetitionScreen from './src/screens/CompetitionScreen';
import LobbyRoomScreen from './src/screens/LobbyRoomScreen';
import MatchAcceptanceScreen from './src/screens/MatchAcceptanceScreen';
import MatchRoomScreen from './src/screens/MatchRoomScreen';
import PeerReviewScreen from './src/screens/PeerReviewScreen';
import MatchSummaryScreen from './src/screens/MatchSummaryScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import CalibrationScreen from './src/screens/CalibrationScreen';
import LocationSettingsScreen from './src/screens/LocationSettingsScreen';
import JoinCodeScreen from './src/screens/JoinCodeScreen';
import PlayerBiometricsScreen from './src/screens/PlayerBiometricsScreen';
import FootballLevelTestScreen from './src/screens/FootballLevelTestScreen';

// Componentes
import BottomNavBar from './src/components/BottomNavBar';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [skippedTest, setSkippedTest] = useState(false);
  
  // Flujo Auth
  const [authScreen, setAuthScreen] = useState('SPLASH'); // 'SPLASH' | 'LOGIN' | 'REGISTER'
  
  // Pestañas Principales (4 Destinos: Inicio · Explorar · Partidos · Perfil)
  const [activeTab, setActiveTab] = useState('INICIO'); // 'INICIO' | 'EXPLORAR' | 'PARTIDOS' | 'PERFIL'
  
  // Sub-pantallas Nativas (Navegación Stack sin modales, con accesos secundarios)
  const [activeSubScreen, setActiveSubScreen] = useState(null); // 'NOTIFICATIONS' | 'LEADERBOARD' | 'CALIBRATION' | 'LOCATION_SETTINGS' | 'JOIN_CODE' | 'BIOMETRICS' | 'FOOTBALL_TEST'
  const [currentRadius, setCurrentRadius] = useState(8);
  const [currentDistrict, setCurrentDistrict] = useState('SURCO, LIMA');
  const manuallyPausedRef = useRef(false);
  const currentUserRef = useRef(null);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Pantallas Nativas de Flujo (Pushed Screens)
  const [selectedLobby, setSelectedLobby] = useState(null);
  const [acceptanceData, setAcceptanceData] = useState(null);
  const [activeMatch, setActiveMatch] = useState(null);
  const [peerReviewMatch, setPeerReviewMatch] = useState(null);
  const [summaryData, setSummaryData] = useState(null);

  // Navegación por Notificaciones Push y Avisos (MS-15)
  const [targetCompetitionId, setTargetCompetitionId] = useState(null);
  const [targetCompetitionCode, setTargetCompetitionCode] = useState(null);
  const [pushPermissionStatus, setPushPermissionStatus] = useState('undetermined');

  const handleNotificationIntent = (data, explicitUser = null) => {
    if (!data) return;
    const activeUser = explicitUser || currentUserRef.current || currentUser;
    if (!activeUser) {
      storage.savePendingNotificationIntent(data);
      return;
    }
    if (data.competitionId || data.code) {
      setTargetCompetitionId(data.competitionId || null);
      setTargetCompetitionCode(data.code || null);
      setActiveSubScreen(null);
      setSelectedLobby(null);
      setActiveMatch(null);
      setActiveTab('INICIO');
    } else if (data.lobbyCode) {
      setActiveSubScreen(null);
      setSelectedLobby({ code: data.lobbyCode });
    }
  };

  const syncMatchmakingEntryFlow = async (user, { forceActivate = false } = {}) => {
    if (!user) return user;
    if (user.district) {
      setCurrentDistrict(user.searchingDistrict || user.district);
    }
    if (user.searchingRadiusKm) {
      setCurrentRadius(Number(user.searchingRadiusKm) || 8);
    }

    // 1. Si el jugador ya está en una sala activa ('IN_ROOM' + activeCompetitionId), derivarlo directo a su sala
    if (user.matchmakingStatus === 'IN_ROOM' && user.activeCompetitionId) {
      setTargetCompetitionId(user.activeCompetitionId);
      setTargetCompetitionCode(null);
      setActiveSubScreen(null);
      setSelectedLobby(null);
      setActiveMatch(null);
      setActiveTab('INICIO');
      return user;
    }

    // 2. Si tiene perfil y test completos y no apagó manualmente en la sesión, encender estado 'SEARCHING' en BD
    const profileReady = Boolean(user.hasCompletedProfile && user.district && user.position);
    const testReady = Boolean(user.hasCompletedTest);
    if (profileReady && testReady && (!manuallyPausedRef.current || forceActivate)) {
      if (forceActivate) {
        manuallyPausedRef.current = false;
      }
      try {
        const formatToUse = user.searchingFormat || '7v7';
        const districtToUse = user.searchingDistrict || user.district || currentDistrict;
        const radiusToUse = Number(user.searchingRadiusKm || currentRadius || 8);
        const res = await api.updateMatchmakingStatus({
          status: 'SEARCHING',
          formatId: formatToUse,
          district: districtToUse,
          radiusKm: radiusToUse,
        });
        const syncedUser = res?.user || user;
        setCurrentUser(syncedUser);
        await storage.saveUserSession(syncedUser);

        if (syncedUser.matchmakingStatus === 'IN_ROOM' && syncedUser.activeCompetitionId) {
          setTargetCompetitionId(syncedUser.activeCompetitionId);
          setTargetCompetitionCode(null);
          setActiveSubScreen(null);
          setSelectedLobby(null);
          setActiveMatch(null);
          setActiveTab('INICIO');
        }
        return syncedUser;
      } catch (err) {
        console.warn('[MATCHMAKING] No se pudo sincronizar disponibilidad inicial:', err.message);
      }
    }
    return user;
  };

  useEffect(() => {
    // 1. Verificación Contextual de Permisos de Notificaciones Push (MS-15 / V-15 / V-18)
    (async () => {
      try {
        const { status } = await notificationService.getPermissionStatus();
        setPushPermissionStatus(status);
        if (status === 'granted') {
          console.log('[NOTIFICATIONS] Permisos push disponibles.');
        }
      } catch (err) {
        console.warn('[NOTIFICATIONS] Error verificando estado de permisos:', err);
      }
    })();

    // 2. Suscripción a interacción con avisos (tap desde segundo plano o en vivo)
    const responseSub = notificationService.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data;
      if (data) {
        console.log('[NOTIFICATIONS] Notificación pulsada:', data);
        handleNotificationIntent(data);
      }
    });

    // 3. Revisar si la app fue abierta en frío desde una notificación
    notificationService.getLastNotificationResponseAsync().then((response) => {
      const data = response?.notification?.request?.content?.data;
      if (data) {
        console.log('[NOTIFICATIONS] App abierta desde notificación en frío:', data);
        handleNotificationIntent(data);
      }
    });

    let mounted = true;
    const unsubscribe = onSessionExpired(() => { if (mounted) resetSession(); });
    setLoading(true);
    setSessionError('');
    (async () => {
      try {
        const token = await storage.getToken();
        if (!token) { await storage.clearUserSession(); return; }
        const { user } = await api.me();
        if (!mounted) return;
        await storage.saveUserSession(user);
        if (!mounted) return;
        setCurrentUser(user);
        currentUserRef.current = user;
        initSocketSession(user);

        // Registrar token push en el backend de forma segura
        const pushToken = await notificationService.getPushToken();
        if (pushToken && user?.id) {
          await api.registerPushToken(user.id, pushToken).catch(() => {});
        }

        // Auto-activación en BD o derivación inmediata si ya tiene sala asignada
        const syncedUser = await syncMatchmakingEntryFlow(user);

        // Si existía una intención de notificación previa al login, resolverla
        const pendingIntent = await storage.getPendingNotificationIntent();
        if (pendingIntent) {
          await storage.clearPendingNotificationIntent();
          handleNotificationIntent(pendingIntent, syncedUser || user);
        }
      } catch (error) {
        if (mounted && error.status !== 401) setSessionError('No pudimos verificar tu sesión. Revisa tu conexión y vuelve a intentar.');
      } finally { if (mounted) setLoading(false); }
    })();
    return () => {
      mounted = false;
      unsubscribe();
      if (responseSub && responseSub.remove) responseSub.remove();
      socketService.disconnect();
    };
  }, [restoreAttempt]);

  const initSocketSession = (user) => {
    const socket = socketService.connect(user.id, user);

    // Pantalla de confirmación de 20s estilo MOBA
    socket.on('matchPromptAcceptance', async (data) => {
      console.log('[APP] ⚡ Desafío encontrado - Abriendo pantalla de 20s:', data);
      setAcceptanceData(data);

      await notificationService.scheduleLocalNotification({
        title: '¡RIVAL ENCONTRADO EN MATCHSPORT! ⚽',
        body: `Tienes 20 segundos para aceptar el partido de ${data.sportId?.toUpperCase() || 'cancha'}.`,
        data: { pendingMatchId: data.pendingMatchId },
      });
    });

    // Partido oficial iniciado
    socket.on('matchFound', (data) => {
      console.log('[APP] 🏟️ Partido iniciado oficial:', data.matchId);
      setAcceptanceData(null);
      setSelectedLobby(null);
      setActiveMatch(data.match);
    });

    // Sala de convocatoria creada o actualizada
    socket.on('lobbyCreated', (data) => {
      if (data && data.lobby) {
        setSelectedLobby(data.lobby);
      }
    });

    socket.on('lobbyUpdated', (data) => {
      if (data && data.lobby) {
        setSelectedLobby((prev) => {
          if (prev && prev.code === data.lobby.code) {
            return data.lobby;
          }
          return prev;
        });
      }
    });

    socket.on('lobbyRestored', (data) => {
      if (data && data.lobby) {
        setSelectedLobby(data.lobby);
      }
    });

    // Partido activo restaurado por reconexión
    socket.on('activeMatch', (data) => {
      if (data && data.match) {
        setActiveMatch(data.match);
      }
    });

    // Cancelación de partida
    socket.on('matchCancelled', () => {
      setAcceptanceData(null);
      setActiveMatch(null);
      setActiveTab('INICIO');
    });

    // Notificación en vivo de Peer Review asignado
    socket.on('peerReviewAssigned', (data) => {
      console.log('[APP] 🗳️ Evaluación circular asignada:', data);
    });

    // Avisos de Bolsa de Suplentes y Estado de Convocatoria para el Centro de Notificaciones (V-18)
    socket.on('lobbyNeedsOne', (data) => {
      storage.addNotification({
        type: 'SUPLENTE_URGENTE',
        title: '¡FALTA 1 SUPLENTE!',
        body: `Se necesita un suplente de emergencia en ${data?.venue || data?.district || 'tu zona'}.`,
        code: data?.code,
        data: { lobbyCode: data?.code, venue: data?.venue, district: data?.district }
      });
    });

    socket.on('competitionScoreReported', (data) => {
      storage.addNotification({
        type: 'COMPETITION_MATCH',
        title: 'Marcador Reportado ⚽',
        body: `El capitán rival reportó el marcador en la convocatoria #${data?.code || data?.competitionId}.`,
        data: { competitionId: data?.competitionId, matchId: data?.matchId, code: data?.code }
      });
    });

    socket.on('competitionScoreConfirmed', (data) => {
      storage.addNotification({
        type: 'COMPETITION_MATCH',
        title: 'Marcador Confirmado 🏆',
        body: `El partido #${data?.code || data?.competitionId} finalizó oficialmente. Ratings Glicko-2 actualizados.`,
        data: { competitionId: data?.competitionId, matchId: data?.matchId, code: data?.code }
      });
    });

    socket.on('competitionScoreDisputed', (data) => {
      storage.addNotification({
        type: 'COMPETITION_MATCH',
        title: 'Marcador en Disputa ⚠️',
        body: `Se abrió una disputa arbitral en el partido #${data?.code || data?.competitionId}.`,
        data: { competitionId: data?.competitionId, matchId: data?.matchId, code: data?.code }
      });
    });

    socket.on('competitionDisputeResolved', (data) => {
      storage.addNotification({
        type: 'COMPETITION_MATCH',
        title: 'Disputa Resuelta ⚖️',
        body: `El SuperAdmin dictaminó el resultado oficial del partido #${data?.code || data?.competitionId}.`,
        data: { competitionId: data?.competitionId, matchId: data?.matchId, code: data?.code }
      });
    });

    // Sincronización en tiempo real del estado persistente de matchmaking en BD
    socket.on('matchmakingStatusUpdated', (data) => {
      if (data?.user) {
        setCurrentUser(data.user);
        currentUserRef.current = data.user;
        storage.saveUserSession(data.user).catch(() => {});
      } else if (data?.matchmakingStatus) {
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            matchmakingStatus: data.matchmakingStatus,
            searchingFormat: data.searchingFormat !== undefined ? data.searchingFormat : prev.searchingFormat,
            searchingDistrict: data.searchingDistrict !== undefined ? data.searchingDistrict : prev.searchingDistrict,
            searchingRadiusKm: data.searchingRadiusKm !== undefined ? data.searchingRadiusKm : prev.searchingRadiusKm,
            searchingSince: data.searchingSince !== undefined ? data.searchingSince : prev.searchingSince,
            searchingExpiresAt: data.searchingExpiresAt !== undefined ? data.searchingExpiresAt : prev.searchingExpiresAt,
            activeCompetitionId: data.activeCompetitionId !== undefined ? data.activeCompetitionId : prev.activeCompetitionId,
          };
          currentUserRef.current = next;
          storage.saveUserSession(next).catch(() => {});
          return next;
        });
      }
    });

    // Asignación automática de sala por el motor de disponibilidad persistente (Fase 2 & 3)
    socket.on('matchmakingRoomAssigned', async (data) => {
      const compId = data?.competitionId || data?.competition?.id || null;
      const compCode = data?.code || data?.competition?.code || null;
      if (!compId && !compCode) return;

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}

      setCurrentUser((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          matchmakingStatus: 'IN_ROOM',
          activeCompetitionId: compId || prev.activeCompetitionId,
          searchingSince: null,
          searchingExpiresAt: null,
        };
        currentUserRef.current = next;
        storage.saveUserSession(next).catch(() => {});
        return next;
      });

      const formatLabel = data?.competition?.formatId || 'Fútbol';
      const districtLabel = data?.competition?.district || currentDistrict;

      storage.addNotification({
        type: 'MATCHMAKING_ROOM_ASSIGNED',
        title: '¡Partido encontrado en tu zona! ⚽',
        body: `Te asignamos automáticamente a la sala #${compCode || compId} (${formatLabel} en ${districtLabel}).`,
        data: { competitionId: compId, code: compCode }
      }).catch(() => {});

      notificationService.scheduleLocalNotification({
        title: '¡Partido encontrado en tu zona! ⚽',
        body: `Sala #${compCode || ''} lista en ${districtLabel}. Entrando a la convocatoria...`,
        data: { competitionId: compId, code: compCode }
      }).catch(() => {});

      handleNotificationIntent({ competitionId: compId, code: compCode }, currentUserRef.current);
    });
  };

  const handleLoginSuccess = async (user) => {
    manuallyPausedRef.current = false;
    setCurrentUser(user);
    currentUserRef.current = user;
    initSocketSession(user);
    setActiveTab('SALAS');

    // Registrar token push tras login
    const pushToken = await notificationService.getPushToken();
    if (pushToken && user?.id) {
      await api.registerPushToken(user.id, pushToken).catch(() => {});
    }

    // Auto-activar disponibilidad persistente o derivar a sala activa
    const syncedUser = await syncMatchmakingEntryFlow(user);

    // Resolver intención de notificación pendiente si existía
    const pendingIntent = await storage.getPendingNotificationIntent();
    if (pendingIntent) {
      await storage.clearPendingNotificationIntent();
      handleNotificationIntent(pendingIntent, syncedUser || user);
    }
  };

  const resetSession = () => {
    socketService.disconnect();
    setCurrentUser(null);
    setActiveMatch(null);
    setSelectedLobby(null);
    setPeerReviewMatch(null);
    setSummaryData(null);
    setAuthScreen('SPLASH');
    setAcceptanceData(null);
    setActiveSubScreen(null);
    setSessionError('');
  };

  const handleLogout = async () => {
    // Always close this device; server revocation is attempted while its token exists.
    setLoading(true);
    resetSession();
    try { await api.logout(); } catch (error) { console.warn('[SESSION] Cierre remoto no confirmado:', error.message); }
    try { await storage.clearUserSession(); }
    catch { setSessionError('No pudimos limpiar la sesión guardada. Vuelve a intentar.'); }
    finally { setLoading(false); }
  };

  const handleAcceptMatchPrompt = () => {
    const socket = socketService.getSocket();
    if (socket && currentUser && acceptanceData) {
      socket.emit('acceptPendingMatch', {
        pendingMatchId: acceptanceData.pendingMatchId,
        userId: currentUser.id
      });
    }
  };

  const handleDeclineMatchPrompt = () => {
    const socket = socketService.getSocket();
    if (socket && currentUser && acceptanceData) {
      socket.emit('declinePendingMatch', {
        pendingMatchId: acceptanceData.pendingMatchId,
        userId: currentUser.id
      });
    }
    setAcceptanceData(null);
  };

  if (sessionError) return (
    <SafeAreaView style={styles.loadingContainer}>
      <Text style={{ color: THEME.colors.textPrimary, textAlign: 'center', margin: 24 }}>{sessionError}</Text>
      <Pressable accessibilityRole="button" onPress={() => setRestoreAttempt(value => value + 1)}>
        <Text style={{ color: THEME.colors.primary, padding: 16 }}>Reintentar</Text>
      </Pressable>
    </SafeAreaView>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
      </View>
    );
  }

  // ==========================================
  // FLUJO DE NO AUTENTICADO: SPLASH / LOGIN / REGISTRO
  // ==========================================
  if (!currentUser) {
    if (authScreen === 'SPLASH') {
      return (
        <SplashScreen
          onLoginPress={() => setAuthScreen('LOGIN')}
          onRegisterPress={() => setAuthScreen('REGISTER')}
          onGuestPress={() => setAuthScreen('LOGIN')}
        />
      );
    }
    return (
      <LoginScreen
        initialIsRegistering={authScreen === 'REGISTER'}
        onLoginSuccess={handleLoginSuccess}
        onBackToSplash={() => setAuthScreen('SPLASH')}
      />
    );
  }

  // ==========================================
  // ONBOARDING INICIAL: Ficha Biométrica obligatoria, Test de Nivel opcional (con botón X)
  // ==========================================
  if (currentUser && (!currentUser.hasCompletedProfile || !currentUser.district || !currentUser.position)) {
    return (
      <PlayerBiometricsScreen
        user={currentUser}
        onCompleteProfile={(updatedUser) => {
          setCurrentUser(updatedUser);
        }}
        onCancel={handleLogout}
      />
    );
  }

  if (currentUser && !currentUser.hasCompletedTest && !skippedTest) {
    return (
      <FootballLevelTestScreen
        user={currentUser}
        onCancel={() => setSkippedTest(true)}
        onFinishTest={async () => {
          const updatedUser = await storage.getUserSession();
          const finalUser = updatedUser || currentUser;
          if (updatedUser) {
            setCurrentUser(updatedUser);
            currentUserRef.current = updatedUser;
          }
          // Si existía una invitación pendiente, unirse automáticamente a la convocatoria (V-06)
          const pendingCode = await storage.getPendingInviteCode();
          if (pendingCode) {
            await storage.clearPendingInviteCode();
            const socket = socketService.getSocket();
            if (socket && finalUser) {
              socket.emit('joinLobby', { code: pendingCode, user: finalUser });
            }
          }
          setActiveSubScreen(null);
          setActiveTab('INICIO');
          const syncedUser = await syncMatchmakingEntryFlow(finalUser, { forceActivate: true });
          // Si existía una intención de notificación pendiente, resolverla (V-18)
          const pendingIntent = await storage.getPendingNotificationIntent();
          if (pendingIntent) {
            await storage.clearPendingNotificationIntent();
            handleNotificationIntent(pendingIntent, syncedUser || finalUser);
          }
        }}
      />
    );
  }

  // ==========================================
  // FLUJOS NATIVOS A PANTALLA COMPLETA (PRIORIDAD ALTA)
  // ==========================================

  // 1. Pantalla de Aceptación de Partido (20s)
  if (acceptanceData) {
    return (
      <MatchAcceptanceScreen
        matchData={acceptanceData}
        onAccept={handleAcceptMatchPrompt}
        onDecline={handleDeclineMatchPrompt}
      />
    );
  }

  // 2. Pantalla de Evaluación Circular Post-Partido (Peer-Review 1-Toque)
  if (peerReviewMatch) {
    return (
      <PeerReviewScreen
        match={peerReviewMatch}
        user={currentUser}
        onVoteCompleted={(result) => {
          setPeerReviewMatch(null);
          setSummaryData({
            match: peerReviewMatch,
            reviewResult: result
          });
        }}
        onSkip={() => {
          setPeerReviewMatch(null);
          setSummaryData({ match: peerReviewMatch });
        }}
      />
    );
  }

  // 3. Pantalla de Resumen Final de Victoria y Elo Desbloqueado
  if (summaryData) {
    return (
      <MatchSummaryScreen
        match={summaryData.match}
        user={currentUser}
        reviewResult={summaryData.reviewResult}
        onBackToRadar={() => {
          setSummaryData(null);
          setActiveMatch(null);
          setActiveTab('INICIO');
        }}
      />
    );
  }

  // 4. Pantalla de Partido en Curso (Match Room)
  if (activeMatch) {
    return (
      <MatchRoomScreen
        match={activeMatch}
        currentUser={currentUser}
        onMatchFinished={(matchData) => {
          const currentMatch = activeMatch;
          setActiveMatch(null);
          // Transicionar a la pantalla nativa de Peer-Review
          setPeerReviewMatch(currentMatch);
        }}
      />
    );
  }

  // 5. Pantalla de Sala de Convocatoria Activa (Lobby Room)
  if (selectedLobby) {
    return (
      <LobbyRoomScreen
        lobby={selectedLobby}
        user={currentUser}
        onBack={() => setSelectedLobby(null)}
        onStartSquadRadar={(code) => {
          setSelectedLobby(null);
          setActiveTab('INICIO');
        }}
      />
    );
  }

  // 6. Sub-pantallas Nativas de Flujo (Navegación Stack sin Modales)
  if (activeSubScreen === 'NOTIFICATIONS') {
    return (
      <NotificationsScreen
        user={currentUser}
        permissionStatus={pushPermissionStatus}
        onRequestPermissions={async () => {
          const status = await notificationService.requestPermissions();
          setPushPermissionStatus(status);
          if (status === 'granted' && currentUser) {
            const token = await notificationService.getPushToken();
            if (token) api.registerPushToken(currentUser.id, token).catch(() => {});
          }
        }}
        onBack={() => setActiveSubScreen(null)}
        onOpenCompetition={({ competitionId, code }) => {
          setActiveSubScreen(null);
          setTargetCompetitionId(competitionId || null);
          setTargetCompetitionCode(code || null);
          setActiveTab('INICIO');
        }}
        onEnterLobby={(lobby) => {
          setActiveSubScreen(null);
          setSelectedLobby(lobby);
        }}
      />
    );
  }

  if (activeSubScreen === 'LEADERBOARD') {
    return (
      <LeaderboardScreen
        currentUser={currentUser}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'CALIBRATION') {
    return (
      <CalibrationScreen
        user={currentUser}
        currentRadius={currentRadius}
        currentDistrict={currentDistrict}
        onSavePreferences={(prefs) => {
          if (prefs?.radiusKm) {
            setCurrentRadius(prefs.radiusKm);
            if (currentUser?.matchmakingStatus === 'SEARCHING') {
              api.updateMatchmakingStatus({
                status: 'SEARCHING',
                formatId: currentUser.searchingFormat || '7v7',
                district: currentDistrict,
                radiusKm: Number(prefs.radiusKm) || 8,
              }).then((res) => {
                if (res?.user) {
                  setCurrentUser(res.user);
                  currentUserRef.current = res.user;
                  storage.saveUserSession(res.user).catch(() => {});
                }
              }).catch(() => {});
            }
          }
        }}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'LOCATION_SETTINGS') {
    return (
      <LocationSettingsScreen
        currentRadius={currentRadius}
        currentDistrict={currentDistrict}
        onSave={({ radiusKm, district }) => {
          setCurrentRadius(radiusKm);
          setCurrentDistrict(district);
          if (currentUser?.matchmakingStatus === 'SEARCHING') {
            api.updateMatchmakingStatus({
              status: 'SEARCHING',
              formatId: currentUser.searchingFormat || '7v7',
              district,
              radiusKm: Number(radiusKm) || 8,
            }).then((res) => {
              if (res?.user) {
                setCurrentUser(res.user);
                currentUserRef.current = res.user;
                storage.saveUserSession(res.user).catch(() => {});
              }
            }).catch(() => {});
          }
        }}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'JOIN_CODE') {
    return (
      <JoinCodeScreen
        onJoinCode={(code) => {
          setActiveSubScreen(null);
          const socket = socketService.getSocket();
          if (socket && currentUser) {
            socket.emit('joinLobby', { code, user: currentUser });
          }
        }}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'BIOMETRICS') {
    return (
      <PlayerBiometricsScreen
        user={currentUser}
        onCompleteProfile={(updatedUser) => {
          setCurrentUser(updatedUser);
          setActiveSubScreen('FOOTBALL_TEST');
        }}
        onCancel={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'FOOTBALL_TEST') {
    return (
      <FootballLevelTestScreen
        user={currentUser}
        onFinishTest={async () => {
          const u = await storage.getUserSession();
          const finalUser = u || currentUser;
          if (u) {
            setCurrentUser(u);
            currentUserRef.current = u;
          }
          setActiveSubScreen(null);
          setActiveTab('INICIO');
          await syncMatchmakingEntryFlow(finalUser, { forceActivate: true });
        }}
        onCancel={() => setActiveSubScreen(null)}
      />
    );
  }

  // ==========================================
  // VISTA PRINCIPAL CON BOTTOM NAVIGATION BAR (4 TABS: INICIO · EXPLORAR · PARTIDOS · PERFIL)
  // ==========================================
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor={THEME.colors.bgCanvas} />

      {/* Top Header con Marca y Accesos Secundarios (Inicio, Explorar, Partidos y Perfil tienen header propio) */}
      {activeTab !== 'INICIO' && activeTab !== 'SALAS' && activeTab !== 'EXPLORAR' && activeTab !== 'PARTIDOS' && activeTab !== 'MIS_PARTIDOS' && activeTab !== 'PERFIL' && (
        <View style={styles.topHeader}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitleDark}>MATCH</Text>
            <Text style={styles.brandTitleGreen}>SPORT</Text>
          </View>

          <View style={styles.headerIconsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver Tabla de Posiciones y Ranking"
              style={styles.headerIconButton}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              onPress={() => {
                try { Haptics.selectionAsync(); } catch (e) {}
                setActiveSubScreen('LEADERBOARD');
              }}
            >
              <Text style={styles.headerIconText}>🏆</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver Avisos"
              style={styles.headerIconButton}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              onPress={() => {
                try { Haptics.selectionAsync(); } catch (e) {}
                setActiveSubScreen('NOTIFICATIONS');
              }}
            >
              <Text style={styles.headerIconText}>🔔</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.tabContent}>
        {(activeTab === 'INICIO' || activeTab === 'SALAS') && (
          <CompetitionScreen
            key="INICIO"
            tabMode="INICIO"
            user={currentUser}
            mine={false}
            currentDistrict={currentDistrict}
            currentRadius={currentRadius}
            onOpenNotifications={() => setActiveSubScreen('NOTIFICATIONS')}
            onOpenLeaderboard={() => setActiveSubScreen('LEADERBOARD')}
            onOpenLocationSettings={() => setActiveSubScreen('LOCATION_SETTINGS')}
            onOpenJoinCode={() => setActiveSubScreen('JOIN_CODE')}
            onNavigateToExplore={() => setActiveTab('EXPLORAR')}
            onUserUpdated={(updatedUser, options = {}) => {
              if (options.manuallyPaused !== undefined) {
                manuallyPausedRef.current = Boolean(options.manuallyPaused);
              }
              if (updatedUser) {
                setCurrentUser(updatedUser);
                currentUserRef.current = updatedUser;
                storage.saveUserSession(updatedUser).catch(() => {});
                if (!options.skipAutoOpen && updatedUser.matchmakingStatus === 'IN_ROOM' && updatedUser.activeCompetitionId) {
                  setTargetCompetitionId(updatedUser.activeCompetitionId);
                  setTargetCompetitionCode(null);
                }
              }
            }}
            initialCompetitionId={targetCompetitionId}
            initialCode={targetCompetitionCode}
            onClearInitialTarget={() => {
              setTargetCompetitionId(null);
              setTargetCompetitionCode(null);
            }}
            onStartFootballTest={() => setActiveSubScreen('FOOTBALL_TEST')}
          />
        )}

        {activeTab === 'EXPLORAR' && (
          <CompetitionScreen
            key="EXPLORAR"
            tabMode="EXPLORAR"
            user={currentUser}
            mine={false}
            currentDistrict={currentDistrict}
            currentRadius={currentRadius}
            onOpenNotifications={() => setActiveSubScreen('NOTIFICATIONS')}
            onOpenLeaderboard={() => setActiveSubScreen('LEADERBOARD')}
            onOpenLocationSettings={() => setActiveSubScreen('LOCATION_SETTINGS')}
            onOpenJoinCode={() => setActiveSubScreen('JOIN_CODE')}
            onUserUpdated={(updatedUser, options = {}) => {
              if (options.manuallyPaused !== undefined) {
                manuallyPausedRef.current = Boolean(options.manuallyPaused);
              }
              if (updatedUser) {
                setCurrentUser(updatedUser);
                currentUserRef.current = updatedUser;
                storage.saveUserSession(updatedUser).catch(() => {});
                if (!options.skipAutoOpen && updatedUser.matchmakingStatus === 'IN_ROOM' && updatedUser.activeCompetitionId) {
                  setTargetCompetitionId(updatedUser.activeCompetitionId);
                  setTargetCompetitionCode(null);
                }
              }
            }}
            initialCompetitionId={targetCompetitionId}
            initialCode={targetCompetitionCode}
            onClearInitialTarget={() => {
              setTargetCompetitionId(null);
              setTargetCompetitionCode(null);
            }}
            onStartFootballTest={() => setActiveSubScreen('FOOTBALL_TEST')}
          />
        )}

        {(activeTab === 'PARTIDOS' || activeTab === 'MIS_PARTIDOS') && (
          <CompetitionScreen
            key="PARTIDOS"
            tabMode="PARTIDOS"
            user={currentUser}
            mine={true}
            onNavigateToExplore={() => setActiveTab('EXPLORAR')}
            onUserUpdated={(updatedUser, options = {}) => {
              if (options.manuallyPaused !== undefined) {
                manuallyPausedRef.current = Boolean(options.manuallyPaused);
              }
              if (updatedUser) {
                setCurrentUser(updatedUser);
                currentUserRef.current = updatedUser;
                storage.saveUserSession(updatedUser).catch(() => {});
                if (!options.skipAutoOpen && updatedUser.matchmakingStatus === 'IN_ROOM' && updatedUser.activeCompetitionId) {
                  setTargetCompetitionId(updatedUser.activeCompetitionId);
                  setTargetCompetitionCode(null);
                }
              }
            }}
            initialCompetitionId={targetCompetitionId}
            initialCode={targetCompetitionCode}
            onClearInitialTarget={() => {
              setTargetCompetitionId(null);
              setTargetCompetitionCode(null);
            }}
            onStartFootballTest={() => setActiveSubScreen('FOOTBALL_TEST')}
          />
        )}

        {activeTab === 'PERFIL' && (
          <ProfileScreen
            user={currentUser}
            onLogout={handleLogout}
            onUserUpdated={(updatedUser) => {
              if (updatedUser) {
                setCurrentUser(updatedUser);
                currentUserRef.current = updatedUser;
                storage.saveUserSession(updatedUser).catch(() => {});
              }
            }}
            onOpenLeaderboard={() => {
              setActiveSubScreen('LEADERBOARD');
            }}
            onNavigateToPlay={() => setActiveTab('INICIO')}
            onNavigateToExplore={() => setActiveTab('EXPLORAR')}
          />
        )}
      </View>

      {/* Persistent Bottom Bar (4 Destinos: Inicio · Explorar · Partidos · Perfil) */}
      <BottomNavBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveSubScreen(null);
          setActiveTab(tab);
        }}
        openRoomsCount={0}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0,
  },
  stickyQueueBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.surfaceContainer,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(0, 255, 135, 0.3)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    shadowColor: THEME.colors.neonPitch,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  stickyQueueContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stickyQueueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.neonPitch,
  },
  stickyQueueText: {
    color: '#F1FFEF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  stickyQueueCancelBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: THEME.colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  stickyQueueCancelText: {
    color: THEME.colors.coralError,
    fontSize: 12,
    fontWeight: '900',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.sm,
    backgroundColor: THEME.colors.bgCanvas,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitleDark: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.colors.textPrimary,
    letterSpacing: 0.5,
  },
  brandTitleGreen: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: 0.5,
  },
  headerIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  headerIconText: {
    fontSize: 18,
  },
  tabContent: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

registerRootComponent(App);
