import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';
import {
  generateScheduleDays,
  generateTimeSlotsForDay,
  getLimaDayKey,
  getLimaDateParts,
  formatScheduleSummary,
} from '../utils/scheduleSlots';

const MODALITIES = [
  { id: '5v5', title: 'Fútbol 5', players: 10 },
  { id: '6v6', title: 'Fútbol 6', players: 12 },
  { id: '7v7', title: 'Fútbol 7', players: 14 },
  { id: '9v9', title: 'Fútbol 9', players: 18 },
  { id: '11v11', title: 'Fútbol 11', players: 22 },
];

export default function CreateCompetitionView({
  editing = false,
  busy = false,
  format = '5v5',
  onChangeFormat,
  district = null,
  onSelectDistrict,
  districtQuery = '',
  onChangeDistrictQuery,
  districts = [],
  venue = '',
  onChangeVenue,
  address = '',
  onChangeAddress,
  when = null,
  onChangeWhen,
  onSubmit,
}) {
  const [nowRef] = useState(() => new Date());
  const days = useMemo(() => generateScheduleDays(nowRef, 14), [nowRef]);

  const [selectedDayKey, setSelectedDayKey] = useState(() => {
    if (when) {
      const k = getLimaDayKey(when);
      if (days.some((d) => d.key === k)) return k;
    }
    const todaySlots = generateTimeSlotsForDay(days[0], nowRef);
    const hasTodayAvailable = todaySlots.some((s) => !s.disabled);
    return hasTodayAvailable ? days[0].key : days[1]?.key || days[0].key;
  });

  const [showScheduleGrid, setShowScheduleGrid] = useState(true);
  const [changingDistrict, setChangingDistrict] = useState(!district);
  const [focusedField, setFocusedField] = useState(null);
  const [nativePickerMode, setNativePickerMode] = useState(null); // 'date' | 'time' | null

  // Sincronizar día seleccionado cuando se edita una sala existente o cambia externamente
  useEffect(() => {
    if (when) {
      const k = getLimaDayKey(when);
      if (days.some((d) => d.key === k)) {
        setSelectedDayKey(k);
      }
    }
  }, [when, days]);

  useEffect(() => {
    if (!district) {
      setChangingDistrict(true);
    }
  }, [district]);

  const activeDay = useMemo(
    () => days.find((d) => d.key === selectedDayKey) || days[0],
    [days, selectedDayKey]
  );

  const timeSlots = useMemo(
    () => generateTimeSlotsForDay(activeDay, nowRef),
    [activeDay, nowRef]
  );

  const availableSlotsCount = useMemo(
    () => timeSlots.filter((s) => !s.disabled).length,
    [timeSlots]
  );

  const selectedModality =
    MODALITIES.find((m) => m.id === format) || MODALITIES[0];

  const selectedWhenParts = when ? getLimaDateParts(when) : null;
  const selectedWhenKey = when ? getLimaDayKey(when) : '';

  const isCustomSchedule = useMemo(() => {
    if (!when || !selectedWhenParts) return false;
    const inDays = days.some((d) => d.key === selectedWhenKey);
    const matchesGridSlot =
      inDays &&
      selectedWhenParts.minute === 0 &&
      selectedWhenParts.hour >= 6 &&
      selectedWhenParts.hour <= 23;
    return !matchesGridSlot;
  }, [when, selectedWhenParts, selectedWhenKey, days]);

  const triggerHaptic = (style = 'selection') => {
    try {
      if (style === 'medium') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } else {
        Haptics.selectionAsync();
      }
    } catch (e) {}
  };

  const handleSelectDay = (day) => {
    triggerHaptic('selection');
    setSelectedDayKey(day.key);
  };

  const handleSelectSlot = (slot) => {
    if (slot.disabled || busy) return;
    triggerHaptic('selection');
    setNativePickerMode(null);
    onChangeWhen(slot.date);
  };

  const handleNativePickerChange = (event, value) => {
    if (Platform.OS === 'android') {
      setNativePickerMode(null);
    }
    if (event.type === 'dismissed' || !value) return;
    onChangeWhen(value);
  };

  const missingItems = [];
  if (!district) missingItems.push('distrito');
  if (!venue.trim()) missingItems.push('cancha');
  if (!address.trim()) missingItems.push('dirección');
  if (!when) missingItems.push('horario');

  const canSubmit = !busy && missingItems.length === 0;
  const shortDistrictName = district?.label
    ? district.label.split(',')[0].trim()
    : 'Elige distrito';

  return (
    <View style={styles.container}>
      {/* 1. Tarjeta Resumen en Vivo (estilo Canchapp con franja verde-lima) */}
      <View style={styles.previewCard}>
        <View style={styles.topAccentStrip}>
          <View style={styles.topAccentForest} />
          <View style={styles.topAccentLime} />
        </View>
        <View style={styles.previewBody}>
          <View style={styles.previewHeaderRow}>
            <Text style={styles.previewTitle} numberOfLines={1}>
              {venue.trim() || (editing ? 'Editar sala' : 'Nueva sala de juego')}
            </Text>
            <View style={styles.modalityPill}>
              <Text style={styles.modalityPillText}>{selectedModality.title}</Text>
            </View>
          </View>

          <View style={styles.previewMetaRow}>
            <View style={styles.previewMetaItem}>
              <Text style={styles.previewMetaIcon}>👥</Text>
              <Text style={styles.previewMetaText}>
                {selectedModality.players} jugadores
              </Text>
            </View>
            <View style={styles.previewMetaDot} />
            <View style={styles.previewMetaItem}>
              <Text style={styles.previewMetaIcon}>📍</Text>
              <Text style={styles.previewMetaText} numberOfLines={1}>
                {shortDistrictName}
              </Text>
            </View>
          </View>

          <View style={styles.previewScheduleRow}>
            <View style={[styles.scheduleStatusChip, when && styles.scheduleStatusChipReady]}>
              <Text
                style={[
                  styles.scheduleStatusText,
                  when && styles.scheduleStatusTextReady,
                ]}
              >
                ⏰ {formatScheduleSummary(when, nowRef)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* 2. Sección Modalidad */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Modalidad</Text>
          <Text style={styles.sectionBadge}>{selectedModality.players} cupos</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.modalityRow}
        >
          {MODALITIES.map((item) => {
            const active = format === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                disabled={busy}
                activeOpacity={0.85}
                onPress={() => {
                  triggerHaptic('selection');
                  onChangeFormat(item.id);
                }}
                style={[styles.modalityChip, active && styles.modalityChipActive]}
              >
                <Text
                  style={[
                    styles.modalityChipTitle,
                    active && styles.modalityChipTitleActive,
                  ]}
                >
                  {item.title}
                </Text>
                <Text
                  style={[
                    styles.modalityChipSub,
                    active && styles.modalityChipSubActive,
                  ]}
                >
                  {item.players} jug.
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 3. Sección Ubicación y Dirección */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Ubicación y dirección</Text>
            <Text style={styles.sectionSubtitle}>
              Elige el distrito y dónde se jugará el partido.
            </Text>
          </View>
        </View>

        {/* Distrito */}
        <Text style={styles.inputLabel}>DISTRITO</Text>
        {district && !changingDistrict ? (
          <View style={styles.selectedDistrictCard}>
            <View style={styles.selectedDistrictLeft}>
              <View style={styles.pinBadge}>
                <Text style={styles.pinBadgeIcon}>📍</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedDistrictName} numberOfLines={1}>
                  {district.label}
                </Text>
                <Text style={styles.selectedDistrictHint}>Distrito confirmado</Text>
              </View>
            </View>
            <TouchableOpacity
              disabled={busy}
              onPress={() => {
                triggerHaptic('selection');
                setChangingDistrict(true);
              }}
              style={styles.changeDistrictBtn}
            >
              <Text style={styles.changeDistrictText}>Cambiar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.districtSearchBlock}>
            <View
              style={[
                styles.inputBox,
                focusedField === 'district' && styles.inputBoxFocused,
              ]}
            >
              <Text style={styles.inputPrefixIcon}>🔍</Text>
              <TextInput
                accessibilityLabel="Buscar distrito, provincia o departamento"
                style={styles.textInput}
                value={districtQuery}
                onChangeText={onChangeDistrictQuery}
                placeholder="Ej. Surco, Miraflores, San Borja..."
                placeholderTextColor={THEME.colors.textMuted}
                editable={!busy}
                onFocus={() => setFocusedField('district')}
                onBlur={() => setFocusedField(null)}
              />
              {!!districtQuery && (
                <TouchableOpacity
                  onPress={() => onChangeDistrictQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.clearInputText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {district && (
              <TouchableOpacity
                onPress={() => setChangingDistrict(false)}
                style={styles.keepDistrictLink}
              >
                <Text style={styles.keepDistrictLinkText}>
                  Mantener {district.label}
                </Text>
              </TouchableOpacity>
            )}

            {districts.length > 0 && (
              <View style={styles.districtResultsList}>
                {districts.slice(0, 6).map((item, idx) => {
                  const isPicked = district && String(district.id) === String(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      disabled={busy}
                      onPress={() => {
                        triggerHaptic('selection');
                        onSelectDistrict(item);
                        setChangingDistrict(false);
                      }}
                      style={({ pressed }) => [
                        styles.districtResultRow,
                        idx > 0 && styles.districtResultRowBorder,
                        isPicked && styles.districtResultRowSelected,
                        pressed && styles.districtResultRowPressed,
                      ]}
                    >
                      <Text style={styles.districtResultPin}>📍</Text>
                      <Text style={styles.districtResultLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <View style={styles.districtPickPill}>
                        <Text style={styles.districtPickPillText}>Elegir</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* Nombre de cancha */}
        <Text style={[styles.inputLabel, { marginTop: 14 }]}>
          COMPLEJO DEPORTIVO / CANCHA
        </Text>
        <View
          style={[
            styles.inputBox,
            focusedField === 'venue' && styles.inputBoxFocused,
          ]}
        >
          <Text style={styles.inputPrefixIcon}>🏟️</Text>
          <TextInput
            accessibilityLabel="Nombre del complejo deportivo o cancha"
            style={styles.textInput}
            value={venue}
            onChangeText={onChangeVenue}
            placeholder="Ej. Cancha Gol Surco · Sintética 2"
            placeholderTextColor={THEME.colors.textMuted}
            maxLength={120}
            editable={!busy}
            onFocus={() => setFocusedField('venue')}
            onBlur={() => setFocusedField(null)}
          />
          {!!venue && !busy && (
            <TouchableOpacity
              onPress={() => onChangeVenue('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.clearInputText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Dirección exacta */}
        <Text style={[styles.inputLabel, { marginTop: 14 }]}>DIRECCIÓN EXACTA</Text>
        <View
          style={[
            styles.inputBox,
            focusedField === 'address' && styles.inputBoxFocused,
          ]}
        >
          <Text style={styles.inputPrefixIcon}>🧭</Text>
          <TextInput
            accessibilityLabel="Dirección exacta"
            style={styles.textInput}
            value={address}
            onChangeText={onChangeAddress}
            placeholder="Ej. Av. Caminos del Inca 1420"
            placeholderTextColor={THEME.colors.textMuted}
            maxLength={240}
            editable={!busy}
            onFocus={() => setFocusedField('address')}
            onBlur={() => setFocusedField(null)}
          />
          {!!address && !busy && (
            <TouchableOpacity
              onPress={() => onChangeAddress('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.clearInputText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 4. Sección Día y Horario (Estilo Canchapp: días en chips + grilla 3 columnas) */}
      <View style={styles.scheduleCard}>
        <View style={styles.scheduleHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Día y horario</Text>
            <Text style={styles.sectionSubtitle}>
              Hora oficial de Perú (America/Lima)
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              triggerHaptic('selection');
              setShowScheduleGrid((prev) => !prev);
            }}
            style={styles.toggleGridBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.toggleGridText}>
              {showScheduleGrid ? 'Ocultar horarios ▲' : 'Ver horarios ▼'}
            </Text>
          </TouchableOpacity>
        </View>

        {showScheduleGrid && (
          <>
            {/* Selector horizontal de días (HOY 8, MIÉ 9, JUE 10...) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.daysScrollContent}
            >
              {days.map((day) => {
                const isSelected = day.key === activeDay.key;
                return (
                  <TouchableOpacity
                    key={day.key}
                    disabled={busy}
                    activeOpacity={0.85}
                    onPress={() => handleSelectDay(day)}
                    style={[styles.dayPill, isSelected && styles.dayPillSelected]}
                  >
                    <Text
                      style={[
                        styles.dayWeekday,
                        isSelected && styles.dayWeekdaySelected,
                      ]}
                    >
                      {day.weekdayLabel}
                    </Text>
                    <Text
                      style={[
                        styles.dayNumber,
                        isSelected && styles.dayNumberSelected,
                      ]}
                    >
                      {day.day}
                    </Text>
                    {day.isNewMonth && (
                      <Text
                        style={[
                          styles.dayMonthMicro,
                          isSelected && styles.dayMonthMicroSelected,
                        ]}
                      >
                        {day.monthShort}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Contador de horarios disponibles */}
            <View style={styles.slotsCountRow}>
              <Text style={styles.slotsCountText}>
                {availableSlotsCount > 0
                  ? `${availableSlotsCount} horarios disponibles`
                  : 'Sin horarios restantes hoy · elige otro día'}
              </Text>
              <Text style={styles.slotsMonthTag}>
                {activeDay.monthShort} {activeDay.year}
              </Text>
            </View>

            {/* Grilla 3 columnas de horarios */}
            <View style={styles.slotsGrid}>
              {timeSlots.map((slot) => {
                const isSelected =
                  Boolean(when) &&
                  selectedWhenKey === activeDay.key &&
                  selectedWhenParts?.hour === slot.hour &&
                  selectedWhenParts?.minute === slot.minute;

                return (
                  <TouchableOpacity
                    key={slot.id}
                    disabled={slot.disabled || busy}
                    activeOpacity={0.8}
                    onPress={() => handleSelectSlot(slot)}
                    style={[
                      styles.slotPill,
                      slot.disabled && styles.slotPillDisabled,
                      !slot.disabled && !isSelected && styles.slotPillAvailable,
                      isSelected && styles.slotPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.slotText,
                        slot.disabled && styles.slotTextDisabled,
                        !slot.disabled && !isSelected && styles.slotTextAvailable,
                        isSelected && styles.slotTextSelected,
                      ]}
                    >
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Aviso si se eligió una fecha/minuto personalizado fuera de la grilla */}
            {isCustomSchedule && (
              <View style={styles.customScheduleBanner}>
                <Text style={styles.customScheduleText}>
                  ✓ Horario personalizado: {formatScheduleSummary(when, nowRef)}
                </Text>
              </View>
            )}

            {/* Acceso rápido a fecha/hora exacta (minutos o fechas > 14 días) */}
            <View style={styles.customPickerRow}>
              <Text style={styles.customPickerHint}>¿Necesitas otra fecha o minutos?</Text>
              <View style={styles.customPickerActions}>
                <TouchableOpacity
                  disabled={busy}
                  onPress={() => {
                    triggerHaptic('selection');
                    setNativePickerMode('date');
                  }}
                  style={styles.customPickerChip}
                >
                  <Text style={styles.customPickerChipText}>📅 Otra fecha</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={busy}
                  onPress={() => {
                    triggerHaptic('selection');
                    setNativePickerMode('time');
                  }}
                  style={styles.customPickerChip}
                >
                  <Text style={styles.customPickerChipText}>⏰ Hora exacta</Text>
                </TouchableOpacity>
              </View>
            </View>

            {nativePickerMode && (
              <View style={styles.nativePickerWrap}>
                <DateTimePicker
                  value={when || new Date(Date.now() + 60 * 60 * 1000)}
                  mode={nativePickerMode}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  timeZoneName="America/Lima"
                  themeVariant="light"
                  minimumDate={new Date()}
                  onChange={handleNativePickerChange}
                />
                {Platform.OS === 'ios' && (
                  <TouchableOpacity
                    onPress={() => setNativePickerMode(null)}
                    style={styles.confirmNativeBtn}
                  >
                    <Text style={styles.confirmNativeBtnText}>
                      Confirmar selección
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
      </View>

      {/* 5. CTA Principal + Feedback de campos faltantes */}
      <View style={styles.footerSection}>
        {missingItems.length > 0 && (
          <View style={styles.missingHintBox}>
            <Text style={styles.missingHintText}>
              Completa para continuar: {missingItems.join(' · ')}
            </Text>
          </View>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          disabled={!canSubmit}
          activeOpacity={0.88}
          onPress={() => {
            triggerHaptic('medium');
            onSubmit();
          }}
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
        >
          <Text style={styles.submitBtnText}>
            {editing
              ? 'GUARDAR CAMBIOS DE LA SALA'
              : 'CREAR SALA Y OBTENER CÓDIGO'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  // 1. Tarjeta Resumen Superior
  previewCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(15, 92, 51, 0.24)',
    overflow: 'hidden',
    ...THEME.shadows.md,
  },
  topAccentStrip: {
    height: 5,
    flexDirection: 'row',
  },
  topAccentForest: {
    flex: 2,
    backgroundColor: THEME.colors.primary,
  },
  topAccentLime: {
    flex: 1,
    backgroundColor: THEME.colors.accent,
  },
  previewBody: {
    padding: 16,
    gap: 10,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  previewTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.3,
  },
  modalityPill: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
  },
  modalityPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  previewMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '62%',
  },
  previewMetaIcon: {
    fontSize: 13,
  },
  previewMetaText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  previewMetaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.colors.borderHover,
  },
  previewScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scheduleStatusChip: {
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.sm,
  },
  scheduleStatusChipReady: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: 'rgba(15, 92, 51, 0.25)',
  },
  scheduleStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  scheduleStatusTextReady: {
    color: THEME.colors.primary,
  },

  // Tarjetas de secciones
  card: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  sectionBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.pill,
  },

  // 2. Modalidades
  modalityRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  modalityChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    minWidth: 84,
  },
  modalityChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  modalityChipTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  modalityChipTitleActive: {
    color: '#FFFFFF',
  },
  modalityChipSub: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  modalityChipSubActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },

  // 3. Ubicación y Dirección
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1.5,
    borderColor: THEME.colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  inputBoxFocused: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFFFFF',
  },
  inputPrefixIcon: {
    fontSize: 15,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
    paddingVertical: 10,
  },
  clearInputText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    paddingHorizontal: 4,
  },
  selectedDistrictCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: 'rgba(15, 92, 51, 0.28)',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  selectedDistrictLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  pinBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadgeIcon: {
    fontSize: 16,
  },
  selectedDistrictName: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.primaryDark,
  },
  selectedDistrictHint: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.primary,
    marginTop: 1,
  },
  changeDistrictBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.25)',
  },
  changeDistrictText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  districtSearchBlock: {
    gap: 8,
  },
  keepDistrictLink: {
    alignSelf: 'flex-end',
  },
  keepDistrictLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  districtResultsList: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  districtResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  districtResultRowBorder: {
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  districtResultRowSelected: {
    backgroundColor: THEME.colors.primaryLight,
  },
  districtResultRowPressed: {
    backgroundColor: THEME.colors.cardHighest,
  },
  districtResultPin: {
    fontSize: 14,
  },
  districtResultLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
  },
  districtPickPill: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.pill,
  },
  districtPickPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.primary,
  },

  // 4. Sección Día y Horario (Estilo Canchapp)
  scheduleCard: {
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(15, 92, 51, 0.28)',
    ...THEME.shadows.sm,
  },
  scheduleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleGridBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  toggleGridText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  daysScrollContent: {
    flexDirection: 'row',
    gap: 9,
    paddingTop: 14,
    paddingBottom: 6,
  },
  dayPill: {
    width: 60,
    minHeight: 68,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  dayPillSelected: {
    backgroundColor: THEME.colors.primary,
    ...THEME.shadows.sm,
  },
  dayWeekday: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.4,
  },
  dayWeekdaySelected: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  dayNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginTop: 2,
  },
  dayNumberSelected: {
    color: '#FFFFFF',
  },
  dayMonthMicro: {
    fontSize: 9.5,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    marginTop: 1,
  },
  dayMonthMicroSelected: {
    color: THEME.colors.accent,
  },
  slotsCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 12,
  },
  slotsCountText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  slotsMonthTag: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  slotPill: {
    width: '31.5%',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotPillDisabled: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
  },
  slotPillAvailable: {
    backgroundColor: '#EFF7F2',
    borderColor: '#C5E1CF',
  },
  slotPillSelected: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
    ...THEME.shadows.sm,
  },
  slotText: {
    fontSize: 13,
    fontWeight: '700',
  },
  slotTextDisabled: {
    color: '#B0B7C3',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  slotTextAvailable: {
    color: THEME.colors.primary,
  },
  slotTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  customScheduleBanner: {
    marginTop: 12,
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.25)',
  },
  customScheduleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  customPickerRow: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
    gap: 8,
  },
  customPickerHint: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  customPickerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  customPickerChip: {
    flex: 1,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customPickerChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  nativePickerWrap: {
    marginTop: 10,
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  confirmNativeBtn: {
    marginTop: 8,
    backgroundColor: THEME.colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  confirmNativeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // 5. Footer CTA
  footerSection: {
    gap: 10,
    marginTop: 4,
  },
  missingHintBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  missingHintText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  submitBtn: {
    backgroundColor: THEME.colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.md,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
});
