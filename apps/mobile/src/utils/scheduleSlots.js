// Utilidades puras para selector de días y bloques horarios en zona oficial America/Lima (UTC-5, sin DST).

const LIMA_OFFSET_MINUTES = -5 * 60; // Peru is permanently UTC-5
const LIMA_OFFSET_MS = LIMA_OFFSET_MINUTES * 60 * 1000;

const WEEKDAYS_SHORT = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export const DEFAULT_START_HOUR = 6;  // 6:00 AM
export const DEFAULT_END_HOUR = 23;   // 11:00 PM

/**
 * Convierte un timestamp UTC en componentes de calendario en America/Lima (UTC-5).
 */
export function getLimaDateParts(dateInput = new Date()) {
  const ms = dateInput instanceof Date ? dateInput.getTime() : Number(dateInput);
  const shifted = new Date(ms + LIMA_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-11
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(), // 0-6 (0 = DOM)
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/**
 * Construye una fecha UTC real a partir de año/mes/día/hora/minuto en America/Lima.
 */
export function buildLimaDate(year, month, day, hour = 0, minute = 0) {
  const utcMs = Date.UTC(year, month, day, hour, minute, 0, 0) - LIMA_OFFSET_MS;
  return new Date(utcMs);
}

/**
 * Devuelve una clave estable YYYY-MM-DD en horario de Lima.
 */
export function getLimaDayKey(dateInput) {
  if (!dateInput) return '';
  const { year, month, day } = getLimaDateParts(dateInput);
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

/**
 * Formatea hora y minuto en formato 12h limpio: "6:00 AM", "12:00 PM", "8:30 PM".
 */
export function formatHour12(hour, minute = 0) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mm = String(minute).padStart(2, '0');
  return `${h12}:${mm} ${period}`;
}

/**
 * Genera los próximos `count` días calendario a partir de `now` en horario de Lima.
 */
export function generateScheduleDays(now = new Date(), count = 14) {
  const base = getLimaDateParts(now);
  const days = [];
  for (let i = 0; i < count; i += 1) {
    const dayDate = buildLimaDate(base.year, base.month, base.day + i, 12, 0);
    const parts = getLimaDateParts(dayDate);
    days.push({
      key: getLimaDayKey(dayDate),
      year: parts.year,
      month: parts.month,
      day: parts.day,
      dayOfWeek: parts.dayOfWeek,
      weekdayLabel: i === 0 ? 'HOY' : WEEKDAYS_SHORT[parts.dayOfWeek],
      monthShort: MONTHS_SHORT[parts.month],
      isToday: i === 0,
      isNewMonth: i > 0 && parts.day === 1,
    });
  }
  return days;
}

/**
 * Genera los bloques horarios (por hora) para un día de Lima dado.
 * Marca `disabled = true` si el bloque ya pasó respecto a `now` (+ margen mínimo en minutos).
 */
export function generateTimeSlotsForDay(
  dayObj,
  now = new Date(),
  { startHour = DEFAULT_START_HOUR, endHour = DEFAULT_END_HOUR, minLeadMinutes = 5 } = {}
) {
  if (!dayObj) return [];
  const nowMs = (now instanceof Date ? now.getTime() : Number(now)) + minLeadMinutes * 60 * 1000;
  const slots = [];
  for (let hour = startHour; hour <= endHour; hour += 1) {
    const date = buildLimaDate(dayObj.year, dayObj.month, dayObj.day, hour, 0);
    slots.push({
      id: `${dayObj.key}-${String(hour).padStart(2, '0')}:00`,
      hour,
      minute: 0,
      label: formatHour12(hour, 0),
      date,
      disabled: date.getTime() <= nowMs,
    });
  }
  return slots;
}

/**
 * Devuelve un resumen legible para la tarjeta previa: "Hoy · 8:00 PM" o "Mié 9 Dic · 7:30 PM".
 */
export function formatScheduleSummary(dateInput, now = new Date()) {
  if (!dateInput) return 'Elige día y horario';
  const target = getLimaDateParts(dateInput);
  const todayKey = getLimaDayKey(now);
  const targetKey = getLimaDayKey(dateInput);
  const timeStr = formatHour12(target.hour, target.minute);

  if (targetKey === todayKey) {
    return `Hoy · ${timeStr}`;
  }
  const dayLabel = WEEKDAYS_SHORT[target.dayOfWeek];
  const formattedDay = dayLabel.charAt(0) + dayLabel.slice(1).toLowerCase();
  return `${formattedDay} ${target.day} ${MONTHS_SHORT[target.month]} · ${timeStr}`;
}
