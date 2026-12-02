// MatchSport Mobile - Sistema de Diseño Light Mode Deportivo (Referencia Canchapp)
// Grilla base de espaciado 4px/8px, paleta verde bosque + lima sobre canvas claro,
// conservando aliases de compatibilidad para pantallas en transición.

export const THEME = {
  colors: {
    // Paleta principal Light Mode Deportivo
    bgCanvas: '#F4F7F4',           // Fondo general verde muy pálido / off-white
    bgSurface: '#FFFFFF',          // Superficie blanca limpia
    cardBg: '#FFFFFF',             // Tarjetas principales
    cardElevated: '#F9FAFB',       // Superficies secundarias / inputs
    cardHighest: '#EEF2EE',        // Hover / active item highlight

    primary: '#0F5C33',            // Verde bosque principal (botones, tabs activos, badges)
    primaryHover: '#146C3B',       // Verde bosque hover / énfasis
    primaryLight: '#E8F3EC',       // Verde suave para fondos de chips/badges
    primaryDark: '#0A3E22',        // Verde oscuro profundo

    accent: '#7ED957',             // Acento lima (badges numéricos, indicadores activos)
    accentText: '#0A3E22',         // Texto de alto contraste sobre acento lima

    gold: '#F59E0B',               // Championship Gold (OVR, MVP, rankings)
    goldLight: '#FEF3C7',          // Fondo suave dorado
    goldDark: '#92400E',           // Texto dorado oscuro legible en Light Mode

    danger: '#DC2626',             // Rojo alerta / cancelar / disputas
    dangerLight: '#FEE2E2',        // Fondo suave error
    dangerDark: '#991B1B',         // Texto error oscuro

    success: '#16A34A',            // Verde confirmación
    successLight: '#DCFCE7',

    warning: '#D97706',            // Ámbar advertencia
    warningLight: '#FEF3C7',

    teamA: '#2563EB',              // Azul Equipo A
    teamB: '#DC2626',              // Rojo Equipo B

    textPrimary: '#111827',        // Texto principal alto contraste
    textSecondary: '#6B7280',      // Texto secundario legible
    textMuted: '#9CA3AF',          // Captions / placeholders
    textOnPrimary: '#FFFFFF',      // Texto sobre botón verde bosque
    textGold: '#B45309',           // Gold label text en fondo claro

    border: '#E5E7EB',             // Borde sutil estándar
    borderLight: '#F3F4F6',        // Divisor suave
    borderHover: '#D1D5DB',        // Borde hover / enfocado
    borderActive: '#0F5C33',       // Borde activo verde bosque
    borderGold: 'rgba(245, 158, 11, 0.45)',

    overlay: 'rgba(17, 24, 39, 0.45)', // Backdrop para BottomSheets / modales
    tabBarBg: '#FFFFFF',           // Fondo barra inferior

    // Aliases de compatibilidad (pantallas pendientes de migrar en Pasos 2-6)
    surfaceLowest: '#F4F7F4',
    surfaceLow: '#FFFFFF',
    surfaceContainer: '#FFFFFF',
    surfaceHigh: '#F3F4F6',
    surfaceHighest: '#E5E7EB',
    surfaceBright: '#F9FAFB',
    neonPitch: '#0F5C33',
    neonSecondary: '#146C3B',
    onSurface: '#111827',
    onSurfaceVariant: '#6B7280',
    outline: '#9CA3AF',
    outlineVariant: '#E5E7EB',
    coralError: '#DC2626',
    coralErrorBg: '#FEE2E2',
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },

  fonts: {
    display: {
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    tactical: {
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
  },

  radius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 9999,
  },

  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 18,
      elevation: 8,
    },
  },
};
