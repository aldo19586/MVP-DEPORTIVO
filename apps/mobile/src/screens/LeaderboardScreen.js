import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  Image,
  RefreshControl,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { THEME } from '../theme';
import { SkeletonCardList } from '../components/SkeletonLoader';
import Toast from '../components/Toast';

function getPlayerName(item) {
  return item?.name || item?.user?.name || 'Jugador';
}

function getPlayerFirstName(item) {
  const name = getPlayerName(item);
  return (name || '').trim().split(' ')[0] || 'Jugador';
}

function getPlayerAvatar(item) {
  return (
    item?.avatar ||
    item?.user?.avatar ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(getPlayerFirstName(item))}`
  );
}

function getPlayerElo(item) {
  return Math.round(item?.elo || item?.rating || item?.user?.ratingOverall || 1500);
}

function getPlayerDistrict(item) {
  return item?.district || item?.user?.district || 'Lima';
}

export default function LeaderboardScreen({ currentUser, onBack }) {
  const [selectedSport] = useState('futbol');
  const [selectedFormat, setSelectedFormat] = useState('5v5');
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });

  const formats = ['5v5', '6v6', '7v7', '1v1'];

  const fetchLeaderboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setErrorMsg('');
      try {
        const res = await api.getLeaderboard(selectedSport, selectedFormat);
        if (res && Array.isArray(res.leaderboard)) {
          setLeaders(res.leaderboard);
        } else {
          setLeaders([]);
        }
      } catch (e) {
        setErrorMsg('No pudimos cargar la tabla de posiciones.');
        if (silent) {
          setToast({
            visible: true,
            message: 'Error al actualizar el ranking',
            type: 'error',
          });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedSport, selectedFormat]
  );

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchLeaderboard({ silent: true });
  };

  const top1 = leaders[0] || null;
  const top2 = leaders[1] || null;
  const top3 = leaders[2] || null;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          {onBack && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => {
                try {
                  Haptics.selectionAsync();
                } catch (e) {}
                onBack();
              }}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Volver"
            >
              <Text style={styles.backBtnText}>←</Text>
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.brandSmall}>MATCHSPORT RANKING</Text>
            <Text style={styles.topTitle}>Tabla de Posiciones</Text>
          </View>
        </View>
        <View style={styles.seasonBadge}>
          <Text style={styles.seasonText}>GLICKO-2</Text>
        </View>
      </View>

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
        {/* Filter Pills por Formato */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {formats.map((fmt) => {
            const isActive = selectedFormat === fmt;
            return (
              <TouchableOpacity
                key={fmt}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => {
                  try {
                    Haptics.selectionAsync();
                  } catch (e) {}
                  setSelectedFormat(fmt);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  ⚽ Fútbol {fmt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.skeletonWrap}>
            <SkeletonCardList count={4} />
          </View>
        ) : errorMsg ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>⚠️</Text>
            <Text style={styles.emptyTitle}>Error de conexión</Text>
            <Text style={styles.emptyText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => fetchLeaderboard()}
              activeOpacity={0.85}
            >
              <Text style={styles.emptyBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : leaders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏆</Text>
            <Text style={styles.emptyTitle}>Sin jugadores clasificados en {selectedFormat}</Text>
            <Text style={styles.emptyText}>
              Aún no hay suficientes jugadores clasificados en {selectedFormat}. Completa partidos
              oficiales para liderar la tabla de tu distrito.
            </Text>
            {onBack && (
              <TouchableOpacity style={styles.emptyBtn} onPress={onBack} activeOpacity={0.85}>
                <Text style={styles.emptyBtnText}>Volver</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
            {/* Podium Top 3 */}
            {top1 && (
              <View style={styles.podiumCard}>
                <View style={styles.podiumContainer}>
                  {/* Top 2 - Plata */}
                  {top2 && (
                    <View style={styles.podiumCol2}>
                      <View style={styles.avatarCrownWrap}>
                        <Text style={styles.silverCrown}>🥈</Text>
                        <Image
                          source={{ uri: getPlayerAvatar(top2) }}
                          style={styles.podiumAvatar}
                        />
                        <View style={styles.silverBadge}>
                          <Text style={styles.badgeRankNum}>2</Text>
                        </View>
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {getPlayerFirstName(top2)}
                      </Text>
                      <Text style={styles.podiumElo}>{getPlayerElo(top2)} Elo</Text>
                      <View style={styles.podiumStep2} />
                    </View>
                  )}

                  {/* Top 1 - Oro */}
                  <View style={styles.podiumCol1}>
                    <View style={styles.avatarCrownWrap}>
                      <Text style={styles.goldCrown}>👑</Text>
                      <Image
                        source={{ uri: getPlayerAvatar(top1) }}
                        style={[styles.podiumAvatar, styles.avatarGold]}
                      />
                      <View style={styles.goldBadge}>
                        <Text style={styles.badgeRankNum}>1</Text>
                      </View>
                    </View>
                    <Text style={styles.podiumNameGold} numberOfLines={1}>
                      {getPlayerFirstName(top1)}
                    </Text>
                    <Text style={styles.podiumEloGold}>{getPlayerElo(top1)} Elo</Text>
                    <View style={styles.podiumStep1} />
                  </View>

                  {/* Top 3 - Bronce */}
                  {top3 && (
                    <View style={styles.podiumCol3}>
                      <View style={styles.avatarCrownWrap}>
                        <Text style={styles.bronzeCrown}>🥉</Text>
                        <Image
                          source={{ uri: getPlayerAvatar(top3) }}
                          style={styles.podiumAvatar}
                        />
                        <View style={styles.bronzeBadge}>
                          <Text style={styles.badgeRankNum}>3</Text>
                        </View>
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {getPlayerFirstName(top3)}
                      </Text>
                      <Text style={styles.podiumElo}>{getPlayerElo(top3)} Elo</Text>
                      <View style={styles.podiumStep3} />
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Full Table List */}
            <View style={styles.tableCard}>
              <Text style={styles.tableHeader}>CLASIFICACIÓN GENERAL ({selectedFormat})</Text>
              {leaders.map((item, index) => {
                const itemId = item.id || item.user?.id;
                const isUser = currentUser && currentUser.id === itemId;
                const name = getPlayerName(item);
                const avatar = getPlayerAvatar(item);
                const district = getPlayerDistrict(item);
                const elo = getPlayerElo(item);
                const rankNum = item.rank || index + 1;
                const wins = item.wins || 0;
                const isLast = index === leaders.length - 1;

                return (
                  <View
                    key={itemId || index}
                    style={[
                      styles.tableRow,
                      isLast && styles.tableRowLast,
                      isUser && styles.tableRowMe,
                    ]}
                  >
                    <Text style={[styles.rankCol, isUser && styles.rankColMe]}>#{rankNum}</Text>
                    <Image source={{ uri: avatar }} style={styles.tableAvatar} />
                    <View style={styles.nameCol}>
                      <Text style={[styles.tableName, isUser && styles.tableNameMe]} numberOfLines={1}>
                        {name}
                        {isUser ? ' (Tú)' : ''}
                      </Text>
                      <Text style={styles.tableSub} numberOfLines={1}>
                        {district} • {wins} {wins === 1 ? 'victoria' : 'victorias'}
                      </Text>
                    </View>
                    <View style={styles.eloCol}>
                      <Text style={styles.tableElo}>{elo}</Text>
                      {item.streak ? <Text style={styles.tableStreak}>{item.streak}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    backgroundColor: THEME.colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  brandSmall: {
    fontSize: 10,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 0.9,
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  seasonBadge: {
    backgroundColor: THEME.colors.goldLight,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 6,
    borderRadius: THEME.radius.pill,
    borderWidth: 1,
    borderColor: THEME.colors.borderGold,
  },
  seasonText: {
    color: THEME.colors.goldDark,
    fontSize: 11,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
    gap: THEME.spacing.lg,
  },
  filterRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    backgroundColor: THEME.colors.bgSurface,
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: THEME.radius.pill,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  filterChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  filterChipTextActive: {
    color: THEME.colors.textOnPrimary,
  },
  skeletonWrap: {
    marginTop: THEME.spacing.xs,
  },
  emptyContainer: {
    alignItems: 'center',
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.xl,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginVertical: THEME.spacing.md,
    gap: THEME.spacing.sm,
    ...THEME.shadows.sm,
  },
  emptyIcon: {
    fontSize: 38,
    marginBottom: 4,
  },
  emptyTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyText: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.pill,
    paddingVertical: 12,
    paddingHorizontal: THEME.spacing.xl,
    marginTop: THEME.spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  podiumCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.xl,
    paddingHorizontal: THEME.spacing.md,
    paddingTop: THEME.spacing.lg,
    paddingBottom: 0,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
    ...THEME.shadows.sm,
  },
  podiumContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: 196,
    gap: THEME.spacing.md,
  },
  podiumCol1: {
    alignItems: 'center',
    width: 96,
  },
  podiumCol2: {
    alignItems: 'center',
    width: 84,
  },
  podiumCol3: {
    alignItems: 'center',
    width: 84,
  },
  avatarCrownWrap: {
    alignItems: 'center',
    position: 'relative',
    marginBottom: 6,
  },
  goldCrown: {
    fontSize: 18,
    marginBottom: 2,
  },
  silverCrown: {
    fontSize: 14,
    marginBottom: 2,
  },
  bronzeCrown: {
    fontSize: 14,
    marginBottom: 2,
  },
  podiumAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: THEME.colors.borderHover,
    backgroundColor: THEME.colors.cardElevated,
  },
  avatarGold: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderColor: THEME.colors.gold,
  },
  goldBadge: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: THEME.colors.gold,
    borderRadius: 9,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  silverBadge: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#9CA3AF',
    borderRadius: 9,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bronzeBadge: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#D97706',
    borderRadius: 9,
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRankNum: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  podiumNameGold: {
    fontSize: 13,
    fontWeight: '900',
    color: THEME.colors.goldDark,
  },
  podiumElo: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    fontWeight: '700',
  },
  podiumEloGold: {
    fontSize: 12,
    color: THEME.colors.primary,
    fontWeight: '900',
  },
  podiumStep1: {
    width: '100%',
    height: 66,
    backgroundColor: THEME.colors.goldLight,
    borderTopLeftRadius: THEME.radius.md,
    borderTopRightRadius: THEME.radius.md,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: THEME.colors.borderGold,
    marginTop: 6,
  },
  podiumStep2: {
    width: '100%',
    height: 46,
    backgroundColor: THEME.colors.cardElevated,
    borderTopLeftRadius: THEME.radius.md,
    borderTopRightRadius: THEME.radius.md,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: THEME.colors.border,
    marginTop: 6,
  },
  podiumStep3: {
    width: '100%',
    height: 32,
    backgroundColor: '#FEF3C7',
    borderTopLeftRadius: THEME.radius.md,
    borderTopRightRadius: THEME.radius.md,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: THEME.colors.border,
    marginTop: 6,
  },
  tableCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.xs,
    ...THEME.shadows.sm,
  },
  tableHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: THEME.spacing.xs,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderLight,
    gap: THEME.spacing.md,
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  tableRowMe: {
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.sm,
    borderBottomWidth: 0,
  },
  rankCol: {
    fontSize: 13,
    fontWeight: '900',
    color: THEME.colors.textSecondary,
    width: 28,
  },
  rankColMe: {
    color: THEME.colors.primary,
  },
  tableAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.colors.cardElevated,
  },
  nameCol: {
    flex: 1,
  },
  tableName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  tableNameMe: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  tableSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  eloCol: {
    alignItems: 'flex-end',
  },
  tableElo: {
    fontSize: 15,
    fontWeight: '900',
    color: THEME.colors.primary,
  },
  tableStreak: {
    fontSize: 11,
    color: THEME.colors.goldDark,
    fontWeight: '700',
    marginTop: 1,
  },
});
