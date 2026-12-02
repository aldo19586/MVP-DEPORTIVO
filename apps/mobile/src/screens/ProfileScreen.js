import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  Image,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../services/api';
import { THEME } from '../theme';
import BottomSheet from '../components/BottomSheet';
import Toast from '../components/Toast';
import { SkeletonCardList } from '../components/SkeletonLoader';
import FutCard from '../components/FutCard';

const POSITIONS = ['DEL', 'MED', 'DEF', 'ARQ'];

export default function ProfileScreen({
  user,
  onLogout,
  onUserUpdated,
  onOpenLeaderboard,
  onNavigateToPlay,
  onNavigateToExplore,
}) {
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Bottom Sheets
  const [editSheetVisible, setEditSheetVisible] = useState(false);
  const [futSheetVisible, setFutSheetVisible] = useState(false);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [logoutSheetVisible, setLogoutSheetVisible] = useState(false);
  const [deleteSheetVisible, setDeleteSheetVisible] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editDistrict, setEditDistrict] = useState(user?.district || '');
  const [editPosition, setEditPosition] = useState(user?.position || 'MED');
  const [nameError, setNameError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Toast
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });
  const showToast = (message, type = 'info') => {
    setToast({ visible: true, message, type });
  };

  useEffect(() => {
    setEditName(user?.name || '');
    setEditPhone(user?.phone || '');
    setEditDistrict(user?.district || '');
    setEditPosition(user?.position || 'MED');
  }, [user]);

  const loadHistory = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?.id) return;
      if (!silent) setLoadingHistory(true);
      setHistoryError('');
      try {
        const res = await api.getUserMatches(user.id);
        if (res && Array.isArray(res.matches)) {
          setHistory(res.matches);
        } else {
          setHistory([]);
        }
      } catch (e) {
        setHistoryError('No pudimos cargar tu historial de partidos.');
      } finally {
        setLoadingHistory(false);
        setRefreshing(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const meRes = await api.me();
      if (meRes?.user && onUserUpdated) {
        onUserUpdated(meRes.user);
      }
    } catch (e) {}
    loadHistory({ silent: true });
  };

  const openEditSheet = () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    setEditName(user?.name || '');
    setEditPhone(user?.phone || '');
    setEditDistrict(user?.district || '');
    setEditPosition(user?.position || 'MED');
    setNameError('');
    setEditSheetVisible(true);
  };

  const handleSaveProfile = async () => {
    const trimmedName = editName.trim();
    if (trimmedName.length < 2) {
      setNameError('Ingresa un nombre válido (mínimo 2 caracteres).');
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch (e) {}
      return;
    }

    setNameError('');
    setSavingProfile(true);
    try {
      const payload = {
        name: trimmedName,
        phone: editPhone.trim(),
        district: editDistrict.trim() || user?.district || 'Lima',
        position: editPosition,
      };
      const res = await api.updateProfile(user.id, payload);
      if (res?.user && onUserUpdated) {
        onUserUpdated(res.user);
      } else if (onUserUpdated) {
        onUserUpdated({ ...user, ...payload });
      }
      setEditSheetVisible(false);
      showToast('Perfil actualizado correctamente', 'success');
    } catch (err) {
      showToast(err?.message || 'No se pudo actualizar el perfil', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (uri) => {
    if (!uri) return;
    try {
      if (user?.id) {
        const res = await api.updateProfile(user.id, { avatar: uri });
        if (res?.user && onUserUpdated) {
          onUserUpdated(res.user);
        } else if (onUserUpdated) {
          onUserUpdated({ ...user, avatar: uri });
        }
      } else if (onUserUpdated) {
        onUserUpdated({ ...user, avatar: uri });
      }
      showToast('Foto de perfil actualizada', 'success');
    } catch (e) {
      if (onUserUpdated) onUserUpdated({ ...user, avatar: uri });
      showToast('Foto actualizada localmente', 'info');
    }
  };

  const launchCamera = async () => {
    setPhotoSheetVisible(false);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showToast('Se requiere permiso de cámara', 'warning');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        await handleAvatarSelected(result.assets[0].uri);
      }
    } catch (e) {
      showToast('No se pudo abrir la cámara', 'error');
    }
  };

  const launchGallery = async () => {
    setPhotoSheetVisible(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Se requiere permiso de galería', 'warning');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        await handleAvatarSelected(result.assets[0].uri);
      }
    } catch (e) {
      showToast('No se pudo abrir la galería', 'error');
    }
  };

  const matchesCount = user?.matchesPlayed || 0;
  const winsCount = user?.wins || 0;
  const winRate = matchesCount > 0 ? ((winsCount / matchesCount) * 100).toFixed(0) : '0';
  const stats = user?.futStats || null;
  const ovrValue = stats?.ovr
    ? stats.ovr
    : user?.hasCompletedTest
    ? 65
    : Math.round(user?.ratingOverall || 1200);
  const levelNum = Math.max(1, Math.floor(matchesCount / 5) + 1);
  const remainingForReliability = Math.max(0, 5 - matchesCount);

  const initials = (user?.name || 'J')
    .trim()
    .split(' ')
    .map((p) => p[0])
    .slice(0, 1)
    .join('')
    .toUpperCase();

  const handleExplorePress = () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    if (onNavigateToExplore) {
      onNavigateToExplore();
    } else if (onNavigateToPlay) {
      onNavigateToPlay();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={THEME.colors.primary}
            colors={[THEME.colors.primary]}
          />
        }
      >
        {/* Header limpio */}
        <View style={styles.headerRow}>
          <Text style={styles.pageTitle}>Perfil</Text>
          <TouchableOpacity
            style={styles.editHeaderBtn}
            onPress={openEditSheet}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Editar perfil"
          >
            <Text style={styles.editHeaderBtnText}>✏️ Editar</Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta Principal Verde Bosque */}
        <View style={styles.heroCard}>
          {/* Arcos decorativos sutiles como en la referencia */}
          <View style={styles.decorRingOuter} pointerEvents="none" />
          <View style={styles.decorRingInner} pointerEvents="none" />

          <View style={styles.heroTopRow}>
            {/* Avatar + botón cámara */}
            <TouchableOpacity
              style={styles.avatarWrap}
              onPress={() => {
                try {
                  Haptics.selectionAsync();
                } catch (e) {}
                setPhotoSheetVisible(true);
              }}
              activeOpacity={0.85}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Cambiar foto de perfil"
            >
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>{initials}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Text style={styles.cameraBadgeIcon}>📷</Text>
              </View>
            </TouchableOpacity>

            {/* Nombre, correo y badge de nivel */}
            <View style={styles.heroInfoCol}>
              <Text style={styles.heroName} numberOfLines={1}>
                {user?.name || 'Jugador MatchSport'}
              </Text>
              <Text style={styles.heroEmail} numberOfLines={1}>
                {user?.email || user?.district || 'Lima, Perú'}
              </Text>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>
                  ⚽ Jugador nivel {levelNum}
                  {user?.position ? ` • ${user.position}` : ''}
                </Text>
              </View>
            </View>
          </View>

          {/* 3 Cajas Translúcidas */}
          <View style={styles.statBoxesRow}>
            <View style={styles.statBox}>
              <Text style={styles.statBoxVal}>{matchesCount}</Text>
              <Text style={styles.statBoxLabel}>Partidos</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statBoxVal}>{ovrValue}</Text>
              <Text style={styles.statBoxLabel}>{stats?.ovr ? 'OVR' : 'Elo'}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statBoxVal}>N{levelNum}</Text>
              <Text style={styles.statBoxLabel}>Nivel</Text>
            </View>
          </View>

          {/* Mensaje de fiabilidad */}
          <Text style={styles.reliabilityText}>
            {remainingForReliability > 0
              ? `Te faltan ${remainingForReliability} ${
                  remainingForReliability === 1 ? 'partido' : 'partidos'
                } para tener fiabilidad`
              : `Fiabilidad activa • ${winRate}% victorias • ${user?.likesCount || 0} Fair Play`}
          </Text>
        </View>

        {/* Sección TU ACTIVIDAD */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>TU ACTIVIDAD</Text>
            <TouchableOpacity
              onPress={() => {
                try {
                  Haptics.selectionAsync();
                } catch (e) {}
                setFutSheetVisible(true);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.sectionActionLink}>Ver Carta FUT ➔</Text>
            </TouchableOpacity>
          </View>

          {loadingHistory ? (
            <SkeletonCardList count={2} />
          ) : historyError ? (
            <View style={styles.emptyActivityCard}>
              <Text style={styles.emptyIcon}>⚠️</Text>
              <Text style={styles.emptyTitle}>Error al cargar actividad</Text>
              <Text style={styles.emptySub}>{historyError}</Text>
              <TouchableOpacity
                style={styles.exploreCtaBtn}
                onPress={() => loadHistory()}
                activeOpacity={0.85}
              >
                <Text style={styles.exploreCtaText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : history.length === 0 ? (
            <View style={styles.emptyActivityCard}>
              <Text style={styles.emptyIcon}>📅</Text>
              <Text style={styles.emptyTitle}>Todavía no has jugado</Text>
              <Text style={styles.emptySub}>
                Cuando completes un partido en MatchSport, lo verás aquí.
              </Text>
              <TouchableOpacity
                style={styles.exploreCtaBtn}
                onPress={handleExplorePress}
                activeOpacity={0.85}
              >
                <Text style={styles.exploreCtaText}>🔍 Explorar salas</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.historyList}>
              {history.slice(0, 5).map((m) => {
                const isDraw = m.outcome === 'draw';
                const isWin =
                  (m.winnerTeam &&
                    ((m.myTeam === 'teamA' && m.winnerTeam === 'teamA') ||
                      (m.myTeam === 'teamB' && m.winnerTeam === 'teamB'))) ||
                  m.result === 'VICTORIA';
                const resultText = isDraw ? 'EMPATE' : isWin ? 'VICTORIA' : 'DERROTA';
                const scoreDisplay = m.finalScore
                  ? `${m.finalScore.teamA} - ${m.finalScore.teamB}`
                  : m.score || '-';

                return (
                  <View key={m.id} style={styles.historyCard}>
                    <View style={styles.historyTopRow}>
                      <View
                        style={[
                          styles.resultTag,
                          isDraw
                            ? styles.resultTagDraw
                            : isWin
                            ? styles.resultTagWin
                            : styles.resultTagLoss,
                        ]}
                      >
                        <Text
                          style={[
                            styles.resultText,
                            isDraw
                              ? styles.resultTextDraw
                              : isWin
                              ? styles.resultTextWin
                              : styles.resultTextLoss,
                          ]}
                        >
                          {resultText}
                        </Text>
                      </View>

                      <Text style={styles.matchScore}>{scoreDisplay}</Text>

                      {m.ratingChange !== undefined && (
                        <Text
                          style={[
                            styles.matchDelta,
                            m.ratingChange >= 0 ? styles.matchDeltaPos : styles.matchDeltaNeg,
                          ]}
                        >
                          {m.ratingChange >= 0
                            ? `+${Math.round(m.ratingChange)}`
                            : `${Math.round(m.ratingChange)}`}{' '}
                          pts
                        </Text>
                      )}
                    </View>

                    <Text style={styles.opponentName} numberOfLines={1}>
                      {m.venue?.name || m.venueName || 'Cancha oficial'}
                    </Text>
                    <Text style={styles.venueDate}>
                      {m.district || 'Lima'} •{' '}
                      {m.scheduledAt
                        ? new Date(m.scheduledAt).toLocaleDateString('es-PE', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : 'Reciente'}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Sección CUENTA */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>CUENTA</Text>

          <View style={styles.accountCard}>
            <TouchableOpacity
              style={styles.accountRow}
              onPress={openEditSheet}
              activeOpacity={0.75}
            >
              <View style={[styles.accountIconBox, styles.iconBoxGreen]}>
                <Text style={styles.accountIcon}>✏️</Text>
              </View>
              <View style={styles.accountTextCol}>
                <Text style={styles.accountTitle}>Editar perfil</Text>
                <Text style={styles.accountSub}>Nombre, teléfono, distrito y posición</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={styles.accountRow}
              onPress={() => {
                try {
                  Haptics.selectionAsync();
                } catch (e) {}
                setFutSheetVisible(true);
              }}
              activeOpacity={0.75}
            >
              <View style={[styles.accountIconBox, styles.iconBoxGold]}>
                <Text style={styles.accountIcon}>🪪</Text>
              </View>
              <View style={styles.accountTextCol}>
                <Text style={styles.accountTitle}>Mi Carta FUT</Text>
                <Text style={styles.accountSub}>Atributos técnicos y nivel Glicko-2</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>

            {onOpenLeaderboard && (
              <>
                <View style={styles.rowDivider} />
                <TouchableOpacity
                  style={styles.accountRow}
                  onPress={() => {
                    try {
                      Haptics.selectionAsync();
                    } catch (e) {}
                    onOpenLeaderboard();
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[styles.accountIconBox, styles.iconBoxGreen]}>
                    <Text style={styles.accountIcon}>🏆</Text>
                  </View>
                  <View style={styles.accountTextCol}>
                    <Text style={styles.accountTitle}>Tabla de posiciones</Text>
                    <Text style={styles.accountSub}>Ranking oficial por modalidad</Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={styles.accountRow}
              onPress={() => {
                try {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                } catch (e) {}
                setLogoutSheetVisible(true);
              }}
              activeOpacity={0.75}
            >
              <View style={[styles.accountIconBox, styles.iconBoxDanger]}>
                <Text style={styles.accountIcon}>🚪</Text>
              </View>
              <View style={styles.accountTextCol}>
                <Text style={styles.accountTitleDanger}>Cerrar sesión</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={styles.accountRow}
              onPress={() => {
                try {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                } catch (e) {}
                setDeleteSheetVisible(true);
              }}
              activeOpacity={0.75}
            >
              <View style={[styles.accountIconBox, styles.iconBoxDanger]}>
                <Text style={styles.accountIcon}>🗑️</Text>
              </View>
              <View style={styles.accountTextCol}>
                <Text style={styles.accountTitleDanger}>Eliminar mi cuenta</Text>
                <Text style={styles.accountSub}>No se puede deshacer</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Sheet: Editar Perfil (referencia 11.13.57 PM (1)) */}
      <BottomSheet
        visible={editSheetVisible}
        onClose={() => setEditSheetVisible(false)}
        title="Editar perfil"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.editFormContent}
        >
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Nombre</Text>
            <TextInput
              style={[styles.input, nameError ? styles.inputError : null]}
              value={editName}
              onChangeText={(txt) => {
                setEditName(txt);
                if (nameError) setNameError('');
              }}
              placeholder="Tu nombre completo"
              placeholderTextColor={THEME.colors.textMuted}
              returnKeyType="next"
            />
            {nameError ? <Text style={styles.inlineError}>{nameError}</Text> : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Teléfono</Text>
            <TextInput
              style={styles.input}
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="999 999 999"
              placeholderTextColor={THEME.colors.textMuted}
              keyboardType="phone-pad"
              returnKeyType="next"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Distrito</Text>
            <TextInput
              style={styles.input}
              value={editDistrict}
              onChangeText={setEditDistrict}
              placeholder="Ej. Surco, Miraflores"
              placeholderTextColor={THEME.colors.textMuted}
              returnKeyType="done"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Posición favorita</Text>
            <View style={styles.posChipsRow}>
              {POSITIONS.map((pos) => {
                const active = editPosition === pos;
                return (
                  <TouchableOpacity
                    key={pos}
                    style={[styles.posChip, active && styles.posChipActive]}
                    onPress={() => {
                      try {
                        Haptics.selectionAsync();
                      } catch (e) {}
                      setEditPosition(pos);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.posChipText, active && styles.posChipTextActive]}>
                      {pos}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, savingProfile && styles.saveBtnDisabled]}
            onPress={handleSaveProfile}
            disabled={savingProfile}
            activeOpacity={0.85}
          >
            {savingProfile ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Guardar cambios</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </BottomSheet>

      {/* Bottom Sheet: Carta FUT */}
      <BottomSheet
        visible={futSheetVisible}
        onClose={() => setFutSheetVisible(false)}
        title="Mi Carta FUT"
        subtitle="Atributos oficiales y rating Glicko-2"
      >
        <View style={styles.futSheetWrap}>
          <FutCard
            user={user}
            onAvatarUpdated={handleAvatarSelected}
            onError={(msg) => showToast(msg, 'warning')}
          />
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Cambiar Foto */}
      <BottomSheet
        visible={photoSheetVisible}
        onClose={() => setPhotoSheetVisible(false)}
        title="Foto de perfil"
        subtitle="Elige cómo actualizar tu avatar"
      >
        <View style={styles.sheetOptions}>
          <TouchableOpacity
            style={styles.sheetOptionBtn}
            onPress={launchCamera}
            activeOpacity={0.8}
          >
            <View style={styles.sheetOptionIconWrap}>
              <Text style={styles.sheetOptionIcon}>📸</Text>
            </View>
            <View style={styles.sheetOptionTextCol}>
              <Text style={styles.sheetOptionTitle}>Tomar foto con cámara</Text>
              <Text style={styles.sheetOptionSub}>Usa la cámara de tu dispositivo</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sheetOptionBtn}
            onPress={launchGallery}
            activeOpacity={0.8}
          >
            <View style={styles.sheetOptionIconWrap}>
              <Text style={styles.sheetOptionIcon}>🖼️</Text>
            </View>
            <View style={styles.sheetOptionTextCol}>
              <Text style={styles.sheetOptionTitle}>Elegir de la galería</Text>
              <Text style={styles.sheetOptionSub}>Selecciona una foto guardada</Text>
            </View>
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Confirmar Cerrar Sesión */}
      <BottomSheet
        visible={logoutSheetVisible}
        onClose={() => setLogoutSheetVisible(false)}
        title="Cerrar sesión"
        subtitle="¿Deseas cerrar tu sesión actual en este dispositivo?"
      >
        <View style={styles.confirmActions}>
          <TouchableOpacity
            style={styles.dangerConfirmBtn}
            onPress={() => {
              setLogoutSheetVisible(false);
              if (onLogout) onLogout();
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.dangerConfirmText}>Sí, cerrar sesión</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cancelConfirmBtn}
            onPress={() => setLogoutSheetVisible(false)}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelConfirmText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* Bottom Sheet: Confirmar Eliminar Cuenta */}
      <BottomSheet
        visible={deleteSheetVisible}
        onClose={() => setDeleteSheetVisible(false)}
        title="Eliminar mi cuenta"
        subtitle="Esta acción es permanente y no se puede deshacer."
      >
        <View style={styles.confirmActions}>
          <Text style={styles.deleteWarningText}>
            Para proteger tu historial arbitral y rating Glicko-2, las solicitudes de eliminación
            se procesan verificando tu identidad con soporte o el administrador.
          </Text>
          <TouchableOpacity
            style={styles.dangerConfirmBtn}
            onPress={() => {
              setDeleteSheetVisible(false);
              showToast('Solicitud registrada. Contacta a soporte para confirmar.', 'info');
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.dangerConfirmText}>Solicitar eliminación</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cancelConfirmBtn}
            onPress={() => setDeleteSheetVisible(false)}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelConfirmText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => setToast((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
    gap: THEME.spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.5,
  },
  editHeaderBtn: {
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.pill,
    paddingHorizontal: THEME.spacing.md,
    minHeight: 40,
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  editHeaderBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  heroCard: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.lg,
    overflow: 'hidden',
    position: 'relative',
    gap: THEME.spacing.lg,
    ...THEME.shadows.md,
  },
  decorRingOuter: {
    position: 'absolute',
    right: -46,
    top: -46,
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  decorRingInner: {
    position: 'absolute',
    right: -12,
    top: -12,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.lg,
  },
  avatarWrap: {
    position: 'relative',
    width: 72,
    height: 72,
  },
  avatarImg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  avatarFallback: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#7B6660',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 30,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  cameraBadgeIcon: {
    fontSize: 13,
  },
  heroInfoCol: {
    flex: 1,
    gap: 4,
  },
  heroName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroEmail: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.80)',
  },
  levelBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: 'rgba(126, 217, 87, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(126, 217, 87, 0.45)',
    borderRadius: THEME.radius.pill,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 4,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A7F38B',
  },
  statBoxesRow: {
    flexDirection: 'row',
    gap: THEME.spacing.md,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: THEME.radius.md,
    paddingVertical: THEME.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statBoxVal: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statBoxLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 2,
  },
  reliabilityText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.82)',
    fontWeight: '500',
  },
  sectionBlock: {
    gap: THEME.spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.9,
  },
  sectionActionLink: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  emptyActivityCard: {
    alignItems: 'center',
    paddingVertical: THEME.spacing.xl,
    paddingHorizontal: THEME.spacing.lg,
    gap: THEME.spacing.sm,
  },
  emptyIcon: {
    fontSize: 34,
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  exploreCtaBtn: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.pill,
    paddingVertical: 13,
    paddingHorizontal: THEME.spacing.xl,
    marginTop: THEME.spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  exploreCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  historyList: {
    gap: THEME.spacing.sm,
  },
  historyCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
    ...THEME.shadows.sm,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  resultTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.xs,
  },
  resultTagWin: {
    backgroundColor: THEME.colors.successLight,
  },
  resultTagLoss: {
    backgroundColor: THEME.colors.dangerLight,
  },
  resultTagDraw: {
    backgroundColor: THEME.colors.warningLight,
  },
  resultText: {
    fontSize: 11,
    fontWeight: '800',
  },
  resultTextWin: {
    color: THEME.colors.primary,
  },
  resultTextLoss: {
    color: THEME.colors.dangerDark,
  },
  resultTextDraw: {
    color: THEME.colors.goldDark,
  },
  matchScore: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  matchDelta: {
    fontSize: 12,
    fontWeight: '800',
  },
  matchDeltaPos: {
    color: THEME.colors.success,
  },
  matchDeltaNeg: {
    color: THEME.colors.danger,
  },
  opponentName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  venueDate: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  accountCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
    ...THEME.shadows.sm,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: 14,
    minHeight: 58,
    gap: THEME.spacing.md,
  },
  rowDivider: {
    height: 1,
    backgroundColor: THEME.colors.borderLight,
    marginLeft: 66,
  },
  accountIconBox: {
    width: 38,
    height: 38,
    borderRadius: THEME.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxGreen: {
    backgroundColor: THEME.colors.primaryLight,
  },
  iconBoxGold: {
    backgroundColor: THEME.colors.goldLight,
  },
  iconBoxDanger: {
    backgroundColor: THEME.colors.dangerLight,
  },
  accountIcon: {
    fontSize: 17,
  },
  accountTextCol: {
    flex: 1,
  },
  accountTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  accountTitleDanger: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.colors.danger,
  },
  accountSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 20,
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  editFormContent: {
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.md,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  input: {
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.lg,
    height: 48,
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  inputError: {
    borderColor: THEME.colors.danger,
  },
  inlineError: {
    fontSize: 12,
    color: THEME.colors.danger,
    fontWeight: '600',
  },
  posChipsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  posChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: THEME.radius.pill,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  posChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  posChipTextActive: {
    color: '#FFFFFF',
  },
  saveBtn: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.pill,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.sm,
    ...THEME.shadows.sm,
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  futSheetWrap: {
    paddingVertical: THEME.spacing.sm,
  },
  sheetOptions: {
    gap: THEME.spacing.md,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.md,
    minHeight: 60,
    gap: THEME.spacing.md,
  },
  sheetOptionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionIcon: {
    fontSize: 20,
  },
  sheetOptionTextCol: {
    flex: 1,
  },
  sheetOptionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  sheetOptionSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  confirmActions: {
    gap: THEME.spacing.sm,
  },
  deleteWarningText: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
    marginBottom: THEME.spacing.xs,
  },
  dangerConfirmBtn: {
    backgroundColor: THEME.colors.danger,
    borderRadius: THEME.radius.pill,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerConfirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelConfirmBtn: {
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.pill,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  cancelConfirmText: {
    color: THEME.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
});
