import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { socketService } from '../services/socket';
import { storage } from '../services/storage';
import { notificationService } from '../services/notificationService';
import { THEME } from '../theme';
import Toast from '../components/Toast';
import BottomSheet from '../components/BottomSheet';
import { SkeletonCardList } from '../components/SkeletonLoader';

function formatNotificationTime(time) {
  if (!time) return '';
  if (
    typeof time === 'string' &&
    (time.includes('AM') || time.includes('PM') || (time.includes(':') && !time.includes('T')))
  ) {
    return time;
  }
  try {
    const d = new Date(time);
    if (isNaN(d.getTime())) return String(time);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  } catch (e) {
    return String(time || '');
  }
}

export default function NotificationsScreen({
  user,
  onBack,
  onEnterLobby,
  onOpenCompetition,
  permissionStatus = 'granted',
  onRequestPermissions,
}) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [applyingId, setApplyingId] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ visible: true, message, type });
  }, []);

  const loadNotifications = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
      try {
        Haptics.selectionAsync();
      } catch (e) {}
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const items = await storage.getNotifications();
      setNotifications(Array.isArray(items) ? items : []);
    } catch (err) {
      setError('No pudimos cargar tus avisos. Intenta nuevamente.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleBack = () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    if (onBack) onBack();
  };

  const handleApplySuplente = async (item) => {
    if (applyingId === item.id) return;
    setApplyingId(item.id);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (e) {}

    try {
      const socket = socketService.getSocket();
      if (socket && user) {
        socket.emit('joinReplacementSlot', { code: item.code, user });
      }
      showToast(`Te postulaste a la sala #${item.code}`, 'success');

      setTimeout(() => {
        if (onOpenCompetition && item.data?.competitionId) {
          onOpenCompetition({ competitionId: item.data.competitionId, code: item.code });
        } else if (onEnterLobby) {
          onEnterLobby({ code: item.code });
        } else if (onBack) {
          onBack();
        }
      }, 650);
    } catch (err) {
      showToast('No se pudo enviar la postulación', 'error');
    } finally {
      setApplyingId(null);
    }
  };

  const markAllRead = async () => {
    setOptionsVisible(false);
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    try {
      const updated = await storage.markAllNotificationsRead();
      setNotifications(updated || []);
      showToast('Todos los avisos marcados como leídos', 'success');
    } catch (err) {
      showToast('No se pudieron actualizar los avisos', 'error');
    }
  };

  const handleClearAll = async () => {
    setOptionsVisible(false);
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    try {
      await storage.saveNotifications([]);
      setNotifications([]);
      showToast('Avisos eliminados', 'info');
    } catch (err) {
      showToast('No se pudieron borrar los avisos', 'error');
    }
  };

  const handleSendTestNotification = async () => {
    setOptionsVisible(false);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}

    try {
      await notificationService.scheduleLocalNotification({
        title: '¡Aviso MatchSport! ⚽',
        body: 'Tus notificaciones están funcionando perfectamente en este celular.',
        data: { type: 'TEST' },
      });

      const newNotif = {
        id: `test_${Date.now()}`,
        type: 'SYSTEM',
        title: 'Notificación de prueba recibida',
        body: 'Tu dispositivo está listo para recibir confirmaciones, invitaciones y avisos de suplentes.',
        time: new Date().toISOString(),
        unread: true,
      };
      const updated = await storage.addNotification(newNotif);
      setNotifications(updated || []);
      showToast('Notificación de prueba enviada', 'success');
    } catch (err) {
      showToast('No se pudo enviar la notificación de prueba', 'error');
    }
  };

  const handlePressNotification = (item) => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}

    if (item.data?.competitionId || item.data?.code) {
      if (onOpenCompetition) {
        onOpenCompetition({
          competitionId: item.data?.competitionId,
          code: item.data?.code,
        });
      }
    } else if (item.data?.lobbyCode || item.code) {
      if (onEnterLobby) {
        onEnterLobby({ code: item.data?.lobbyCode || item.code });
      }
    }
  };

  const urgentItems = notifications.filter((n) => n.type === 'SUPLENTE_URGENTE');
  const regularItems = notifications.filter((n) => n.type !== 'SUPLENTE_URGENTE');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor={THEME.colors.bgCanvas} />

      {/* Header estilo "< Avisos" */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          {onBack ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Volver"
            >
              <Text style={styles.backChevron}>‹</Text>
            </TouchableOpacity>
          ) : null}
          <Text style={styles.headerTitle}>Avisos</Text>
        </View>

        <TouchableOpacity
          style={styles.moreButton}
          onPress={() => {
            try {
              Haptics.selectionAsync();
            } catch (e) {}
            setOptionsVisible(true);
          }}
          activeOpacity={0.7}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel="Opciones de avisos"
        >
          <Text style={styles.moreIcon}>⋯</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          !loading && !error && notifications.length === 0 && styles.scrollContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadNotifications({ isRefresh: true })}
            tintColor={THEME.colors.primary}
            colors={[THEME.colors.primary]}
          />
        }
      >
        {/* Banner de Permisos Denegados */}
        {permissionStatus === 'denied' && (
          <View style={styles.deniedBanner}>
            <View style={styles.deniedBannerContent}>
              <Text style={styles.deniedBannerTitle}>Notificaciones desactivadas</Text>
              <Text style={styles.deniedBannerText}>
                Actívalas para recibir invitaciones y confirmaciones de partido en tiempo real.
              </Text>
            </View>
            {onRequestPermissions && (
              <TouchableOpacity
                style={styles.deniedBannerBtn}
                onPress={onRequestPermissions}
                activeOpacity={0.8}
              >
                <Text style={styles.deniedBannerBtnText}>Activar</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Estado Loading (Skeleton) */}
        {loading ? (
          <SkeletonCardList count={3} />
        ) : error ? (
          /* Estado Error */
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Algo salió mal</Text>
            <Text style={styles.stateSubtitle}>{error}</Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadNotifications()}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : notifications.length === 0 ? (
          /* Estado Vacío (Referencia "< Avisos") */
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>Sin avisos todavía</Text>
            <Text style={styles.emptyText}>
              Aquí aparecerán las confirmaciones, las invitaciones a partidos y los recordatorios de tus reservas.
            </Text>
            <TouchableOpacity
              style={styles.secondaryPillBtn}
              onPress={handleSendTestNotification}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryPillBtnText}>Enviar aviso de prueba</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Lista de Avisos */
          <>
            {urgentItems.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeaderTitle}>BOLSA DE SUPLENTES</Text>
                  <View style={styles.urgentBadge}>
                    <Text style={styles.urgentBadgeText}>EN VIVO</Text>
                  </View>
                </View>

                {urgentItems.map((item) => {
                  const isBusy = applyingId === item.id;
                  return (
                    <View key={item.id} style={styles.suplenteCard}>
                      <View style={styles.suplenteCardHeader}>
                        <Text style={styles.suplenteTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <View style={styles.codePill}>
                          <Text style={styles.codePillText}>#{item.code}</Text>
                        </View>
                      </View>

                      {item.venue ? (
                        <Text style={styles.suplenteMeta}>
                          📍 {item.venue} • {item.sport || 'Fútbol'}
                        </Text>
                      ) : null}
                      {item.time ? (
                        <Text style={styles.suplenteMeta}>
                          ⏰ {formatNotificationTime(item.time)}
                        </Text>
                      ) : null}

                      <View style={styles.suplenteMissingBox}>
                        <Text style={styles.suplenteMissingText}>
                          {item.missing || 'Falta 1 jugador para completar la sala'}
                        </Text>
                        {item.level ? (
                          <Text style={styles.suplenteLevelText}>Nivel: {item.level}</Text>
                        ) : null}
                      </View>

                      <TouchableOpacity
                        style={[styles.primaryBtn, isBusy && styles.primaryBtnDisabled]}
                        onPress={() => handleApplySuplente(item)}
                        disabled={isBusy}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.primaryBtnText}>
                          {isBusy ? 'Postulando...' : 'Postularme de inmediato'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

            {regularItems.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeaderTitle}>RECIENTES</Text>
                </View>

                {regularItems.map((item) => {
                  const hasAction = Boolean(
                    item.data?.competitionId || item.data?.code || item.data?.lobbyCode
                  );
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.normalNotifCard, item.unread && styles.unreadCard]}
                      onPress={() => handlePressNotification(item)}
                      activeOpacity={hasAction ? 0.75 : 0.95}
                    >
                      <View style={styles.notifTopRow}>
                        <View style={styles.notifTitleWrap}>
                          {item.unread ? <View style={styles.unreadDot} /> : null}
                          <Text style={styles.notifTitle} numberOfLines={2}>
                            {item.title}
                          </Text>
                        </View>
                        <Text style={styles.notifTime}>
                          {formatNotificationTime(item.time)}
                        </Text>
                      </View>

                      <Text style={styles.notifBody}>{item.body}</Text>

                      {hasAction ? (
                        <Text style={styles.notifActionPrompt}>Abrir sala o partido ›</Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom Sheet de Opciones */}
      <BottomSheet
        visible={optionsVisible}
        onClose={() => setOptionsVisible(false)}
        title="Opciones de avisos"
        subtitle="Administra tus notificaciones locales"
      >
        <View style={styles.sheetActions}>
          <TouchableOpacity
            style={styles.sheetActionRow}
            onPress={handleSendTestNotification}
            activeOpacity={0.75}
          >
            <Text style={styles.sheetActionText}>Enviar aviso de prueba</Text>
          </TouchableOpacity>

          {notifications.length > 0 && (
            <>
              <TouchableOpacity
                style={styles.sheetActionRow}
                onPress={markAllRead}
                activeOpacity={0.75}
              >
                <Text style={styles.sheetActionText}>Marcar todos como leídos</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.sheetActionRow, styles.sheetActionDanger]}
                onPress={handleClearAll}
                activeOpacity={0.75}
              >
                <Text style={[styles.sheetActionText, styles.sheetActionDangerText]}>
                  Borrar todos los avisos
                </Text>
              </TouchableOpacity>
            </>
          )}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.md,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.md,
    backgroundColor: THEME.colors.bgCanvas,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: THEME.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backChevron: {
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '400',
    color: THEME.colors.textPrimary,
    marginTop: -2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  moreButton: {
    width: 48,
    height: 48,
    borderRadius: THEME.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIcon: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.xxl,
    gap: THEME.spacing.lg,
  },
  scrollContentEmpty: {
    flexGrow: 1,
  },
  deniedBanner: {
    backgroundColor: THEME.colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.md,
  },
  deniedBannerContent: {
    flex: 1,
    gap: 2,
  },
  deniedBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.dangerDark,
  },
  deniedBannerText: {
    fontSize: 13,
    color: THEME.colors.dangerDark,
    lineHeight: 18,
  },
  deniedBannerBtn: {
    backgroundColor: THEME.colors.danger,
    paddingHorizontal: THEME.spacing.md,
    minHeight: 44,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deniedBannerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: THEME.spacing.xl,
    paddingBottom: THEME.spacing.xxl,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    marginBottom: THEME.spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: THEME.spacing.xl,
  },
  secondaryPillBtn: {
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.pill,
    paddingHorizontal: THEME.spacing.lg,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  secondaryPillBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.primary,
  },
  stateCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.xl,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    gap: THEME.spacing.md,
    ...THEME.shadows.sm,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  stateSubtitle: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  sectionBlock: {
    gap: THEME.spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.6,
  },
  urgentBadge: {
    backgroundColor: THEME.colors.dangerLight,
    paddingHorizontal: THEME.spacing.sm,
    paddingVertical: 3,
    borderRadius: THEME.radius.pill,
  },
  urgentBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.dangerDark,
  },
  suplenteCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.sm,
    ...THEME.shadows.sm,
  },
  suplenteCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  suplenteTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  codePill: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: THEME.spacing.sm,
    paddingVertical: 4,
    borderRadius: THEME.radius.sm,
  },
  codePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  suplenteMeta: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
  },
  suplenteMissingBox: {
    backgroundColor: THEME.colors.warningLight,
    borderRadius: THEME.radius.md,
    padding: THEME.spacing.md,
    gap: 2,
  },
  suplenteMissingText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.goldDark,
  },
  suplenteLevelText: {
    fontSize: 12,
    color: THEME.colors.goldDark,
  },
  primaryBtn: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    minHeight: 48,
    paddingHorizontal: THEME.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.xs,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },
  normalNotifCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.xs,
    ...THEME.shadows.sm,
  },
  unreadCard: {
    borderColor: THEME.colors.primary,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  notifTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.accent,
  },
  notifTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  notifTime: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  notifBody: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
  },
  notifActionPrompt: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
    marginTop: THEME.spacing.xs,
  },
  sheetActions: {
    gap: THEME.spacing.sm,
  },
  sheetActionRow: {
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.md,
    minHeight: 48,
    paddingHorizontal: THEME.spacing.lg,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  sheetActionDanger: {
    backgroundColor: THEME.colors.dangerLight,
    borderColor: '#FECACA',
  },
  sheetActionText: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  sheetActionDangerText: {
    color: THEME.colors.dangerDark,
  },
});
