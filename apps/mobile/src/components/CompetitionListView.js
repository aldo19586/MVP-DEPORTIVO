import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';
import { SkeletonCardList } from './SkeletonLoader';

const SPORT_MODALITIES = [
  { id: '5v5', badge: '5', title: 'Fútbol 5', players: '10 jugadores', icon: '⚽' },
  { id: '6v6', badge: '6', title: 'Fútbol 6', players: '12 jugadores', icon: '⚽' },
  { id: '7v7', badge: '7', title: 'Fútbol 7', players: '14 jugadores', icon: '⚽' },
  { id: '9v9', badge: '9', title: 'Fútbol 9', players: '18 jugadores', icon: '🏟️' },
  { id: '11v11', badge: '11', title: 'Fútbol 11', players: '22 jugadores', icon: '🏟️' },
];

const SORT_LABELS = {
  upcoming: 'Próximas',
  slots: 'Más cupos',
  name: 'Nombre (A–Z)',
};

const LEVEL_LABELS = {
  all: 'Por nivel',
  beginner: 'Recreativo',
  intermediate: 'Intermedio',
  competitive: 'Competitivo',
};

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

export default function CompetitionListView({
  tabMode = 'INICIO',
  user,
  list = [],
  visibleList = [],
  openCount = 0,
  loading = false,
  busy = false,
  error = '',
  currentRadius = 8,
  activeDistrictLabel = 'Surco',
  filterDistrict = null,
  searchQuery = '',
  onChangeSearchQuery,
  filterFormat = 'all',
  onChangeFilterFormat,
  filterStatusMode = 'all',
  onChangeFilterStatusMode,
  filterLevel = 'all',
  onOpenLevelSheet,
  sortBy = 'upcoming',
  onOpenSortSheet,
  filterMine = false,
  onChangeFilterMine,
  availabilityLoading = false,
  onToggleAvailability,
  onOpenRoom,
  onOpenCreate,
  onOpenCode,
  onOpenLocation,
  onClearDistrictFilter,
  onClearAllFilters,
  onOpenNotifications,
  onOpenLeaderboard,
  onNavigateToExplore,
  dateLabel,
}) {
  const isExplore = tabMode === 'EXPLORAR';
  const isPartidos = tabMode === 'PARTIDOS';
  const [partidosSubTab, setPartidosSubTab] = useState('upcoming'); // 'upcoming' | 'history'

  const upcomingMatches = visibleList.filter(
    (item) => item.status !== 'FINISHED' && item.status !== 'CANCELLED'
  );
  const historyMatches = visibleList.filter(
    (item) => item.status === 'FINISHED' || item.status === 'CANCELLED'
  );
  const displayedList = isPartidos
    ? partidosSubTab === 'upcoming'
      ? upcomingMatches
      : historyMatches
    : visibleList;

  const firstName = (user?.name || user?.fullName || 'Jugador').split(' ')[0];
  const mmStatus = user?.matchmakingStatus || 'IDLE';
  const isOn = mmStatus === 'SEARCHING';
  const isInRoom = mmStatus === 'IN_ROOM';
  const hasActiveFilters = Boolean(
    filterDistrict ||
      filterFormat !== 'all' ||
      filterStatusMode !== 'all' ||
      filterLevel !== 'all' ||
      searchQuery.trim()
  );

  const selectWithHaptic = (fn) => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    if (fn) fn();
  };

  const renderAvailabilityBar = () => (
    <TouchableOpacity
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={
        isInRoom
          ? 'En sala asignada, tocar para ir a mi sala'
          : isOn
          ? 'Disponible para jugar encendido'
          : 'Disponible para jugar apagado'
      }
      style={[
        styles.availabilityCard,
        isOn && styles.availabilityCardOn,
        isInRoom && styles.availabilityCardInRoom,
      ]}
      onPress={onToggleAvailability}
      disabled={availabilityLoading || busy}
      activeOpacity={0.85}
    >
      <View style={styles.availabilityLeft}>
        <View style={styles.availabilityTitleRow}>
          <View
            style={[
              styles.statusDot,
              isOn && styles.statusDotOn,
              isInRoom && styles.statusDotInRoom,
            ]}
          />
          <Text style={styles.availabilityTitle} numberOfLines={1}>
            {isInRoom
              ? 'En sala asignada'
              : isOn
              ? 'Radar de matchmaking activo'
              : 'Disponible para jugar: Apagado'}
          </Text>
        </View>
        <Text style={styles.availabilitySub} numberOfLines={1}>
          {isInRoom
            ? 'Tienes una convocatoria activa · Toca para entrar'
            : isOn
            ? `${(user?.searchingFormat || '7v7').toUpperCase()} · ${activeDistrictLabel} · ${currentRadius} km`
            : 'Actívalo para recibir emparejamientos automáticos'}
        </Text>
      </View>

      <View
        style={[
          styles.togglePill,
          isOn && styles.togglePillOn,
          isInRoom && styles.togglePillInRoom,
        ]}
      >
        <Text
          style={[
            styles.togglePillText,
            (isOn || isInRoom) && styles.togglePillTextActive,
          ]}
        >
          {availabilityLoading ? '...' : isInRoom ? 'Ir ➔' : isOn ? 'ON' : 'OFF'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderSearchBar = (placeholder) => (
    <View style={styles.searchPill}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput
        style={styles.searchInput}
        value={searchQuery}
        onChangeText={onChangeSearchQuery}
        placeholder={placeholder}
        placeholderTextColor={THEME.colors.textMuted}
        returnKeyType="search"
        autoCorrect={false}
      />
      {searchQuery.length > 0 ? (
        <TouchableOpacity
          onPress={() => selectWithHaptic(() => onChangeSearchQuery(''))}
          style={styles.clearSearchBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Limpiar búsqueda"
        >
          <Text style={styles.clearSearchText}>✕</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const renderRoomCard = (value) => {
    const isMember =
      (value.teamA || []).some((m) => m.id === user?.id) ||
      (value.teamB || []).some((m) => m.id === user?.id);
    const teamKey = isMember
      ? (value.teamA || []).some((m) => m.id === user?.id)
        ? 'teamA'
        : 'teamB'
      : null;
    const isCap = isMember && value.captains && value.captains[teamKey] === user?.id;

    const playersCount =
      value.currentPlayers ?? ((value.teamA?.length || 0) + (value.teamB?.length || 0));
    const totalSlots = value.totalSlots ?? (value.playersPerTeam || 5) * 2;
    const slotsLeft = Math.max(0, totalSlots - playersCount);
    const isUrgentOneLeft = value.status === 'OPEN' && slotsLeft === 1;
    const fillPercentage = Math.min(100, Math.round((playersCount / Math.max(1, totalSlots)) * 100));

    let actionLabel = 'Ver detalles';
    let isPrimaryAction = false;
    let statusBadgeText = 'Abierta';
    let badgeStyle = styles.badgeOpen;
    let badgeTextStyle = styles.badgeOpenText;

    if (value.status === 'FINISHED') {
      statusBadgeText = 'Finalizado';
      badgeStyle = styles.badgeNeutral;
      badgeTextStyle = styles.badgeNeutralText;
      actionLabel = value.finalScore
        ? `Resultado ${value.finalScore.teamA}-${value.finalScore.teamB}`
        : 'Ver resultado';
    } else if (value.status === 'DISPUTED') {
      statusBadgeText = 'Disputa';
      badgeStyle = styles.badgeDanger;
      badgeTextStyle = styles.badgeDangerText;
      actionLabel = 'Revisar disputa';
      isPrimaryAction = true;
    } else if (value.status === 'RESULT_PENDING') {
      statusBadgeText = 'Marcador pendiente';
      badgeStyle = styles.badgeWarning;
      badgeTextStyle = styles.badgeWarningText;
      actionLabel = isCap && value.report?.reportedTeam !== teamKey ? 'Validar marcador' : 'Ver marcador';
      isPrimaryAction = isCap && value.report?.reportedTeam !== teamKey;
    } else if (value.status === 'IN_PROGRESS') {
      statusBadgeText = 'En juego';
      badgeStyle = styles.badgeOpen;
      badgeTextStyle = styles.badgeOpenText;
      actionLabel = isCap ? 'Reportar goles' : 'Entrar al partido';
      isPrimaryAction = true;
    } else if (value.status === 'CANCELLED') {
      statusBadgeText = 'Cancelada';
      badgeStyle = styles.badgeDanger;
      badgeTextStyle = styles.badgeDangerText;
      actionLabel = 'Ver motivo';
    } else if (value.status === 'FULL') {
      statusBadgeText = 'Completa';
      badgeStyle = styles.badgeNeutral;
      badgeTextStyle = styles.badgeNeutralText;
      actionLabel = isMember ? 'Coordinar sala' : 'Sala completa';
      isPrimaryAction = isMember;
    } else {
      statusBadgeText = isUrgentOneLeft ? 'Falta 1 cupo' : 'Abierta';
      if (isUrgentOneLeft) {
        badgeStyle = styles.badgeWarning;
        badgeTextStyle = styles.badgeWarningText;
      }
      if (isMember) {
        actionLabel = slotsLeft > 0 ? `Mi sala · faltan ${slotsLeft}` : 'Mi sala';
        isPrimaryAction = true;
      } else {
        actionLabel = `Unirse (${slotsLeft} ${slotsLeft === 1 ? 'cupo' : 'cupos'})`;
        isPrimaryAction = true;
      }
    }

    const formatNum = value.formatId?.split('v')[0] || '5';
    const districtName = (value.district || value.venue?.address || 'Lima').split(',')[0];

    return (
      <Pressable
        key={value.id}
        accessibilityRole="button"
        onPress={() => selectWithHaptic(() => onOpenRoom(value))}
        disabled={busy}
        style={({ pressed }) => [
          styles.venueCard,
          pressed && styles.venueCardPressed,
        ]}
      >
        {/* Banner superior estilo Canchapp (cancha verde bosque + pills flotantes) */}
        <View style={styles.venueBanner}>
          {/* Líneas sutiles de cancha decorativas */}
          <View style={styles.pitchCenterLine} pointerEvents="none" />
          <View style={styles.pitchCenterCircle} pointerEvents="none" />

          <View style={styles.bannerTopRow}>
            <View style={styles.surfaceTag}>
              <Text style={styles.surfaceTagText}>
                Fútbol {formatNum} · {districtName}
              </Text>
            </View>

            <View style={styles.codeCircle}>
              <Text style={styles.codeCircleText}>#{value.code}</Text>
            </View>
          </View>

          <View style={styles.bannerBottomRow}>
            <View style={styles.glickoTag}>
              <Text style={styles.glickoTagText}>
                {isMember ? '✓ Inscrito' : 'Glicko-2'}
              </Text>
            </View>

            <View style={styles.slotsFloatingPill}>
              <Text style={styles.slotsFloatingBold}>
                {playersCount}/{totalSlots}
              </Text>
              <Text style={styles.slotsFloatingSub}> jugadores</Text>
            </View>
          </View>
        </View>

        {/* Cuerpo blanco limpio */}
        <View style={styles.venueBody}>
          <View style={styles.venueTitleRow}>
            <Text style={styles.venueTitle} numberOfLines={1}>
              {value.venue?.name || 'Cancha por definir'}
            </Text>
            <View style={[styles.statusChip, badgeStyle]}>
              <Text style={[styles.statusChipText, badgeTextStyle]}>{statusBadgeText}</Text>
            </View>
          </View>

          <Text style={styles.venueMeta} numberOfLines={1}>
            📍 {value.district || value.venue?.address || 'Lima'} · {dateLabel(value.scheduledAt)}
          </Text>

          {/* Barra de progreso de convocatoria */}
          <View style={styles.progressBlock}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${fillPercentage}%` },
                  isUrgentOneLeft && { backgroundColor: THEME.colors.warning },
                ]}
              />
            </View>
            <Text style={styles.progressHint}>
              {slotsLeft > 0 ? `${slotsLeft} vacantes disponibles` : 'Cupos completos'}
            </Text>
          </View>

          {/* Footer CTA */}
          <View style={styles.venueFooter}>
            <Text style={styles.venueFooterNote}>
              {value.status === 'OPEN' ? 'Confirmación instantánea' : 'Sala oficial'}
            </Text>
            <TouchableOpacity
              style={[
                styles.venueCtaBtn,
                isPrimaryAction ? styles.venueCtaPrimary : styles.venueCtaSecondary,
              ]}
              onPress={() => selectWithHaptic(() => onOpenRoom(value))}
              disabled={busy}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.venueCtaText,
                  isPrimaryAction ? styles.venueCtaTextPrimary : styles.venueCtaTextSecondary,
                ]}
              >
                {actionLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* =================================================
          HEADER DE TAB: INICIO vs EXPLORAR vs PARTIDOS
         ================================================= */}
      {!isExplore && !isPartidos && (
        <View style={styles.inicioHeader}>
          <View style={styles.inicioHeaderLeft}>
            <Text style={styles.dateKicker}>{getFormattedHeaderDate()}</Text>
            <Text style={styles.greetingTitle} numberOfLines={1}>
              Hola, {firstName}
            </Text>
            <Text style={styles.greetingSub}>
              Busca una cancha y arma el partido ⚽
            </Text>
          </View>

          <View style={styles.headerActions}>
            {onOpenLeaderboard && (
              <TouchableOpacity
                style={styles.iconCircleBtn}
                onPress={() => selectWithHaptic(onOpenLeaderboard)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Ver Ranking"
              >
                <Text style={styles.iconCircleEmoji}>🏆</Text>
              </TouchableOpacity>
            )}
            {onOpenNotifications && (
              <TouchableOpacity
                style={styles.iconCircleBtn}
                onPress={() => selectWithHaptic(onOpenNotifications)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Ver Avisos"
              >
                <Text style={styles.iconCircleEmoji}>🔔</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {isExplore && (
        <View style={styles.exploreHeader}>
          <Text style={styles.exploreTitle}>Explorar</Text>
          <View style={styles.exploreHeaderBtns}>
            <TouchableOpacity
              style={styles.headerMiniPill}
              onPress={() => selectWithHaptic(onOpenCode)}
              activeOpacity={0.8}
            >
              <Text style={styles.headerMiniPillText}>🔑 Código</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerMiniPillPrimary}
              onPress={() => selectWithHaptic(onOpenCreate)}
              activeOpacity={0.85}
            >
              <Text style={styles.headerMiniPillPrimaryText}>+ Crear</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {isPartidos && (
        <>
          <View style={styles.partidosHeader}>
            <Text style={styles.partidosTitle}>{'Mis\npartidos'}</Text>
            <Text style={styles.partidosCounter}>
              {upcomingMatches.length} próximas · {visibleList.length} en total
            </Text>
          </View>

          <View style={styles.partidosSegmentedTrack}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: partidosSubTab === 'upcoming' }}
              style={[
                styles.partidosSegmentedBtn,
                partidosSubTab === 'upcoming' && styles.partidosSegmentedBtnActive,
              ]}
              onPress={() => selectWithHaptic(() => setPartidosSubTab('upcoming'))}
            >
              <Text
                style={[
                  styles.partidosSegmentedText,
                  partidosSubTab === 'upcoming' && styles.partidosSegmentedTextActive,
                ]}
              >
                Próximas
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: partidosSubTab === 'history' }}
              style={[
                styles.partidosSegmentedBtn,
                partidosSubTab === 'history' && styles.partidosSegmentedBtnActive,
              ]}
              onPress={() => selectWithHaptic(() => setPartidosSubTab('history'))}
            >
              <Text
                style={[
                  styles.partidosSegmentedText,
                  partidosSubTab === 'history' && styles.partidosSegmentedTextActive,
                ]}
              >
                Historial
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Buscador redondeado (solo en Inicio y Explorar) */}
      {!isPartidos &&
        renderSearchBar(
          isExplore
            ? 'Buscar una cancha, distrito o código'
            : 'Cancha, sede, zona o código...'
        )}

      {/* =================================================
          SECCIÓN EXCLUSIVA DE INICIO: ¿QUÉ QUIERES JUGAR?
         ================================================= */}
      {!isExplore && !isPartidos && (
        <>
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>¿Qué quieres jugar?</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modalityCarousel}
            >
              {SPORT_MODALITIES.map((mod) => {
                const active = filterFormat === mod.id;
                return (
                  <TouchableOpacity
                    key={mod.id}
                    style={[styles.modalityCard, active && styles.modalityCardActive]}
                    onPress={() =>
                      selectWithHaptic(() =>
                        onChangeFilterFormat(active ? 'all' : mod.id)
                      )
                    }
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <View style={styles.modalityIconRow}>
                      <View
                        style={[
                          styles.modalityIconBox,
                          active && styles.modalityIconBoxActive,
                        ]}
                      >
                        <Text style={styles.modalityIcon}>{mod.icon}</Text>
                      </View>
                      <View style={styles.modalityBadge}>
                        <Text style={styles.modalityBadgeText}>{mod.badge}</Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.modalityTitle,
                        active && styles.modalityTitleActive,
                      ]}
                      numberOfLines={1}
                    >
                      {mod.title}
                    </Text>
                    <Text
                      style={[
                        styles.modalitySub,
                        active && styles.modalitySubActive,
                      ]}
                      numberOfLines={1}
                    >
                      {mod.players}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {renderAvailabilityBar()}

          {/* Acciones rápidas: Crear Sala & Código */}
          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              style={styles.quickCreateBtn}
              onPress={() => selectWithHaptic(onOpenCreate)}
              activeOpacity={0.85}
            >
              <Text style={styles.quickCreateText}>+ Crear sala de juego</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickCodeBtn}
              onPress={() => selectWithHaptic(onOpenCode)}
              activeOpacity={0.85}
            >
              <Text style={styles.quickCodeText}>🔑 Código</Text>
            </TouchableOpacity>
          </View>

          {/* Header "Salas disponibles" + "Ver todas" */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Salas disponibles</Text>
            <TouchableOpacity
              onPress={() =>
                selectWithHaptic(() => {
                  if (onNavigateToExplore) {
                    onNavigateToExplore();
                  } else {
                    onClearAllFilters();
                  }
                })
              }
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.seeAllLink}>Ver todas</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* =================================================
          CHIPS DE FILTRO (INICIO & EXPLORAR)
         ================================================= */}
      {!isPartidos && (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        <TouchableOpacity
          style={[
            styles.chip,
            filterStatusMode === 'nearby' && styles.chipActive,
          ]}
          onPress={() =>
            selectWithHaptic(() =>
              onChangeFilterStatusMode(
                filterStatusMode === 'nearby' ? 'all' : 'nearby'
              )
            )
          }
        >
          <Text
            style={[
              styles.chipText,
              filterStatusMode === 'nearby' && styles.chipTextActive,
            ]}
          >
            Cerca de mí
          </Text>
        </TouchableOpacity>

        {isExplore && (
          <TouchableOpacity
            style={[
              styles.chip,
              filterStatusMode === 'all' &&
                filterFormat === 'all' &&
                filterLevel === 'all' &&
                styles.chipActive,
            ]}
            onPress={() => selectWithHaptic(onClearAllFilters)}
          >
            <Text
              style={[
                styles.chipText,
                filterStatusMode === 'all' &&
                  filterFormat === 'all' &&
                  filterLevel === 'all' &&
                  styles.chipTextActive,
              ]}
            >
              Todas ({list.length})
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.chip, filterStatusMode === 'today' && styles.chipActive]}
          onPress={() =>
            selectWithHaptic(() =>
              onChangeFilterStatusMode(
                filterStatusMode === 'today' ? 'all' : 'today'
              )
            )
          }
        >
          <Text
            style={[
              styles.chipText,
              filterStatusMode === 'today' && styles.chipTextActive,
            ]}
          >
            Hoy
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, filterStatusMode === 'open' && styles.chipActive]}
          onPress={() =>
            selectWithHaptic(() =>
              onChangeFilterStatusMode(
                filterStatusMode === 'open' ? 'all' : 'open'
              )
            )
          }
        >
          <Text
            style={[
              styles.chipText,
              filterStatusMode === 'open' && styles.chipTextActive,
            ]}
          >
            Abiertas ({openCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.chip, filterLevel !== 'all' && styles.chipActive]}
          onPress={() => selectWithHaptic(onOpenLevelSheet)}
        >
          <Text
            style={[
              styles.chipText,
              filterLevel !== 'all' && styles.chipTextActive,
            ]}
          >
            {LEVEL_LABELS[filterLevel] || 'Por nivel'} ⌄
          </Text>
        </TouchableOpacity>

        {isExplore &&
          ['5v5', '7v7', '11v11'].map((fmt) => {
            const activeFmt = filterFormat === fmt;
            return (
              <TouchableOpacity
                key={fmt}
                style={[styles.chip, activeFmt && styles.chipActive]}
                onPress={() =>
                  selectWithHaptic(() =>
                    onChangeFilterFormat(activeFmt ? 'all' : fmt)
                  )
                }
              >
                <Text
                  style={[styles.chipText, activeFmt && styles.chipTextActive]}
                >
                  Fútbol {fmt.split('v')[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
      </ScrollView>
      )}

      {/* =================================================
          BLOQUE UBICACIÓN / RADIO (EXCLUSIVO EXPLORAR)
         ================================================= */}
      {isExplore && (
        <View style={styles.locationMapCard}>
          <View style={styles.mapPreviewArea}>
            <View style={styles.mapGridLineH} />
            <View style={styles.mapGridLineV} />

            <TouchableOpacity
              style={styles.mapPinPill}
              onPress={() => selectWithHaptic(onOpenLocation)}
              activeOpacity={0.85}
            >
              <Text style={styles.mapPinText}>
                📍 {activeDistrictLabel} · {currentRadius} km
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.locationFooter}>
            <View style={styles.locationInfo}>
              <Text style={styles.locationTitle} numberOfLines={1}>
                Zona: {activeDistrictLabel}
              </Text>
              <Text style={styles.locationSub} numberOfLines={1}>
                Radio de búsqueda de {currentRadius} km
              </Text>
            </View>

            <View style={styles.locationBtns}>
              {filterDistrict && (
                <TouchableOpacity
                  style={styles.clearZoneBtn}
                  onPress={() => selectWithHaptic(onClearDistrictFilter)}
                >
                  <Text style={styles.clearZoneText}>Todo</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.adjustZoneBtn}
                onPress={() => selectWithHaptic(onOpenLocation)}
                activeOpacity={0.85}
              >
                <Text style={styles.adjustZoneText}>Ajustar zona</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Barra de resultados y ordenamiento en Explorar */}
      {isExplore && (
        <View style={styles.resultsBar}>
          <Text style={styles.resultsCount}>
            {visibleList.length} {visibleList.length === 1 ? 'sala' : 'salas'}
          </Text>
          <TouchableOpacity
            style={styles.sortTrigger}
            onPress={() => selectWithHaptic(onOpenSortSheet)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.sortTriggerText}>
              {SORT_LABELS[sortBy] || 'Próximas'} ⌄
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* =================================================
          LISTA: SKELETON / EMPTY / TARJETAS
         ================================================= */}
      {loading ? (
        <SkeletonCardList count={3} />
      ) : displayedList.length === 0 && !error ? (
        isPartidos ? (
          <View style={styles.partidosEmptyWrapper}>
            <View style={styles.partidosEmptyIconBox}>
              <Text style={styles.partidosEmptyEmoji}>
                {partidosSubTab === 'upcoming' ? '📅' : '🕘'}
              </Text>
            </View>
            <Text style={styles.partidosEmptyTitle}>
              {partidosSubTab === 'upcoming'
                ? 'No tienes partidos próximos'
                : 'Tu historial está vacío'}
            </Text>
            <Text style={styles.partidosEmptySub}>
              {partidosSubTab === 'upcoming'
                ? 'Aquí aparecerán tus próximas convocatorias y partidos confirmados.'
                : 'Aquí aparecerán tus partidos jugados, y las salas que canceles o dejes vencer.'}
            </Text>
            {partidosSubTab === 'upcoming' && (
              <TouchableOpacity
                style={styles.partidosEmptyCta}
                onPress={() =>
                  selectWithHaptic(() => {
                    if (onNavigateToExplore) {
                      onNavigateToExplore();
                    } else if (onOpenCreate) {
                      onOpenCreate();
                    }
                  })
                }
                activeOpacity={0.85}
              >
                <Text style={styles.partidosEmptyCtaText}>Explorar salas</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>{filterMine ? '🏟️' : '⚽'}</Text>
            <Text style={styles.emptyTitle}>
              {filterMine
                ? 'Aún no tienes convocatorias activas'
                : 'No encontramos salas con estos filtros'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {filterMine
                ? 'Cuando te unas a una sala o crees una convocatoria, aparecerá aquí.'
                : hasActiveFilters
                ? 'Prueba limpiando los filtros o amplía tu zona de búsqueda.'
                : 'Sé el primero en abrir una sala y comparte el código con tu equipo.'}
            </Text>
            <View style={styles.emptyActions}>
              <TouchableOpacity
                style={styles.emptyPrimaryBtn}
                onPress={() => selectWithHaptic(onOpenCreate)}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyPrimaryText}>+ Crear sala</Text>
              </TouchableOpacity>
              {hasActiveFilters ? (
                <TouchableOpacity
                  style={styles.emptySecondaryBtn}
                  onPress={() => selectWithHaptic(onClearAllFilters)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.emptySecondaryText}>Limpiar filtros</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.emptySecondaryBtn}
                  onPress={() => selectWithHaptic(onOpenCode)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.emptySecondaryText}>🔑 Ingresar con código</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )
      ) : (
        <View style={styles.cardsColumn}>{displayedList.map(renderRoomCard)}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: THEME.spacing.md,
  },
  // Header Inicio
  inicioHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.xs,
  },
  inicioHeaderLeft: {
    flex: 1,
    paddingRight: THEME.spacing.md,
  },
  dateKicker: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  greetingTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.4,
  },
  greetingSub: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    paddingTop: THEME.spacing.xs,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  iconCircleEmoji: {
    fontSize: 18,
  },

  // Header Explorar
  exploreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.xs,
  },
  exploreTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.4,
  },
  exploreHeaderBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  headerMiniPill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
  },
  headerMiniPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  headerMiniPillPrimary: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
    justifyContent: 'center',
  },
  headerMiniPillPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },

  // Sub-tabs Partidos (transicional hasta Paso 5)
  partidosSubTabs: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.borderLight,
    borderRadius: THEME.radius.md,
    padding: 4,
    gap: 4,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: THEME.radius.sm,
    alignItems: 'center',
  },
  subTabBtnActive: {
    backgroundColor: THEME.colors.bgSurface,
    ...THEME.shadows.sm,
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  subTabTextActive: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },

  // Search Pill
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.pill,
    paddingHorizontal: THEME.spacing.lg,
    height: 48,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: THEME.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: THEME.colors.textPrimary,
    paddingVertical: 8,
  },
  clearSearchBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: THEME.colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },

  // ¿Qué quieres jugar?
  sectionBlock: {
    gap: THEME.spacing.md,
    marginTop: THEME.spacing.xs,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.3,
  },
  modalityCarousel: {
    gap: THEME.spacing.md,
    paddingRight: THEME.spacing.sm,
  },
  modalityCard: {
    width: 128,
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  modalityCardActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  modalityIconRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: THEME.spacing.md,
  },
  modalityIconBox: {
    width: 42,
    height: 42,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalityIconBoxActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  modalityIcon: {
    fontSize: 22,
  },
  modalityBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: THEME.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  modalityBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.accentText,
  },
  modalityTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  modalityTitleActive: {
    color: THEME.colors.textOnPrimary,
  },
  modalitySub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  modalitySubActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },

  // Availability Switch Card (Light Mode)
  availabilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.md,
    ...THEME.shadows.sm,
  },
  availabilityCardOn: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  availabilityCardInRoom: {
    backgroundColor: THEME.colors.warningLight,
    borderColor: THEME.colors.warning,
  },
  availabilityLeft: {
    flex: 1,
    gap: 2,
  },
  availabilityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.textMuted,
  },
  statusDotOn: {
    backgroundColor: THEME.colors.success,
  },
  statusDotInRoom: {
    backgroundColor: THEME.colors.warning,
  },
  availabilityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  availabilitySub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.borderLight,
    minWidth: 52,
    alignItems: 'center',
  },
  togglePillOn: {
    backgroundColor: THEME.colors.primary,
  },
  togglePillInRoom: {
    backgroundColor: THEME.colors.warning,
  },
  togglePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
  },
  togglePillTextActive: {
    color: THEME.colors.textOnPrimary,
  },

  // Quick Actions
  quickActionsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  quickCreateBtn: {
    flex: 1,
    height: 46,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  quickCreateText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },
  quickCodeBtn: {
    height: 46,
    paddingHorizontal: THEME.spacing.lg,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  quickCodeText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },

  // Section header row
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: THEME.spacing.xs,
  },
  seeAllLink: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.primary,
  },

  // Filter Chips
  chipsRow: {
    gap: THEME.spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  chipTextActive: {
    color: THEME.colors.textOnPrimary,
    fontWeight: '700',
  },

  // Location & Radius Card (Explorar)
  locationMapCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  mapPreviewArea: {
    height: 112,
    backgroundColor: '#E9F2EC',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mapGridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    backgroundColor: 'rgba(15, 92, 51, 0.1)',
  },
  mapGridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: 'rgba(15, 92, 51, 0.1)',
  },
  mapPinPill: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: THEME.radius.pill,
    ...THEME.shadows.md,
  },
  mapPinText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },
  locationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    gap: THEME.spacing.sm,
  },
  locationInfo: {
    flex: 1,
  },
  locationTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  locationSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  locationBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  clearZoneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.borderLight,
  },
  clearZoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  adjustZoneBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primaryLight,
  },
  adjustZoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },

  // Results Bar (Explorar)
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: THEME.spacing.xs,
  },
  resultsCount: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  sortTrigger: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  sortTriggerText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },

  // Venue / Room Card (Light Mode)
  cardsColumn: {
    gap: THEME.spacing.md,
  },
  venueCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  venueCardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  venueBanner: {
    height: 112,
    backgroundColor: '#14532D',
    padding: THEME.spacing.md,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  pitchCenterLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  pitchCenterCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 56,
    height: 56,
    marginLeft: -28,
    marginTop: -28,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  surfaceTag: {
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
  },
  surfaceTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  codeCircle: {
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
  },
  codeCircleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glickoTag: {
    backgroundColor: 'rgba(126, 217, 87, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(126, 217, 87, 0.45)',
  },
  glickoTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ECFDF5',
  },
  slotsFloatingPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.pill,
    ...THEME.shadows.sm,
  },
  slotsFloatingBold: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  slotsFloatingSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },

  venueBody: {
    padding: THEME.spacing.lg,
    gap: THEME.spacing.sm,
  },
  venueTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  venueTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.pill,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badgeOpen: {
    backgroundColor: THEME.colors.primaryLight,
  },
  badgeOpenText: {
    color: THEME.colors.primary,
  },
  badgeWarning: {
    backgroundColor: THEME.colors.warningLight,
  },
  badgeWarningText: {
    color: THEME.colors.goldDark,
  },
  badgeDanger: {
    backgroundColor: THEME.colors.dangerLight,
  },
  badgeDangerText: {
    color: THEME.colors.dangerDark,
  },
  badgeNeutral: {
    backgroundColor: THEME.colors.borderLight,
  },
  badgeNeutralText: {
    color: THEME.colors.textSecondary,
  },

  venueMeta: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
  },
  progressBlock: {
    gap: 4,
    marginTop: 2,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.borderLight,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: THEME.colors.primary,
  },
  progressHint: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },

  venueFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: THEME.spacing.xs,
    paddingTop: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  venueFooterNote: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    fontWeight: '500',
  },
  venueCtaBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: THEME.radius.pill,
  },
  venueCtaPrimary: {
    backgroundColor: THEME.colors.primary,
  },
  venueCtaSecondary: {
    backgroundColor: THEME.colors.borderLight,
  },
  venueCtaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  venueCtaTextPrimary: {
    color: THEME.colors.textOnPrimary,
  },
  venueCtaTextSecondary: {
    color: THEME.colors.textPrimary,
  },

  // Empty State
  emptyCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.sm,
    ...THEME.shadows.sm,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: THEME.spacing.xs,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.md,
  },
  emptyPrimaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
  },
  emptyPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },
  emptySecondaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.borderLight,
  },
  emptySecondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },

  // Tab Partidos (Mis reservas -> Mis partidos)
  partidosHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.xs,
    paddingBottom: THEME.spacing.xs,
  },
  partidosTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  partidosCounter: {
    fontSize: 13,
    fontWeight: '500',
    color: THEME.colors.textSecondary,
    paddingBottom: 4,
  },
  partidosSegmentedTrack: {
    flexDirection: 'row',
    backgroundColor: '#E8ECE8',
    borderRadius: 16,
    padding: 4,
    marginBottom: THEME.spacing.sm,
  },
  partidosSegmentedBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partidosSegmentedBtnActive: {
    backgroundColor: THEME.colors.bgSurface,
    ...THEME.shadows.sm,
  },
  partidosSegmentedText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  partidosSegmentedTextActive: {
    color: THEME.colors.textPrimary,
    fontWeight: '700',
  },
  partidosEmptyWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    paddingHorizontal: THEME.spacing.xl,
  },
  partidosEmptyIconBox: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: THEME.spacing.lg,
  },
  partidosEmptyEmoji: {
    fontSize: 34,
  },
  partidosEmptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    textAlign: 'center',
    marginBottom: THEME.spacing.sm,
  },
  partidosEmptySub: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  partidosEmptyCta: {
    marginTop: THEME.spacing.lg,
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: THEME.radius.pill,
    minHeight: 44,
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  partidosEmptyCtaText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
