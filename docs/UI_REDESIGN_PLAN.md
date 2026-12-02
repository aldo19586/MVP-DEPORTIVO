# Plan de Rediseño UI/UX — MatchSport Mobile (Referencia Canchapp)

Este plan adapta el diseño visual de las 14 pantallas de referencia ubicadas en `C:\Users\vldo\Pictures\XX\frotned` al flujo real de **MatchSport** en `apps/mobile` (100% React Native / Expo).

## Decisiones de Diseño Acordadas
1. **Paleta (Light Mode Deportivo):** Fondo `#F4F7F4`, tarjetas `#FFFFFF`, verde bosque principal `#0F5C33` / `#146C3B`, acento lima `#7ED957`, texto principal `#111827`, texto secundario `#6B7280`.
2. **Navegación Inferior (`BottomNavBar`):** 4 pestañas (`Inicio`, `Explorar`, `Partidos`, `Perfil`). `Ranking` queda accesible desde `Inicio` y `Perfil`.
3. **Alcance MVP (`AGENTS.md`):** No se incluye la pantalla *"Tengo una cancha"* (módulo B2B postpuesto). Todo usuario entra directo como Jugador.
4. **Botones Google / Apple:** Se muestran visualmente en Login y Registro según la referencia, pero sin integración OAuth aún (al pulsar muestran un Toast de *"Próximamente"*).

---

## Directrices de UI/UX Móvil y Experiencia de Usuario (Obligatorias en todos los pasos)

Actúa como un Senior Mobile Product Designer & Frontend Engineer. Al diseñar, maquetar o refactorizar cualquier pantalla o componente móvil en `apps/mobile`, aplica estrictamente:

### 1. Navegación y Ergonomía (Thumb Zone)
- **Bottom Navigation Bar:** Máximo 4 destinos principales (`Inicio`, `Explorar`, `Partidos`, `Perfil`). Iconos claros con etiquetas cortas de una palabra y estado activo evidente.
- **Thumb Zone:** Acciones primarias (CTAs, confirmar, FABs) en la mitad inferior de la pantalla para uso con una sola mano.
- **Safe Areas:** Respetar siempre márgenes del sistema (notch, Dynamic Island, barra de estado y barra inferior de gestos) usando `SafeAreaView` / insets sin pegar elementos interactivos a los bordes.

### 2. Componentes Nativos e Interacción
- **Bottom Sheets sobre Modales:** Evitar modales centrados estilo escritorio o menús desplegables pequeños. Usar **Bottom Sheets** deslizables (con *drag handle* superior y cierre al deslizar hacia abajo o tocar el fondo) para filtros, opciones secundarias, confirmaciones o formularios rápidos.
- **Gestos Naturales:** *Pull-to-Refresh* en listas dinámicas y *swipe* donde agilice acciones repetitivas.
- **Toasts / Snackbars:** Notificaciones flotantes breves que desaparecen solas para confirmar acciones (*"Guardado"*, *"Copiado"*, *"Próximamente"*), evitando `Alert.alert` intrusivos para feedback simple.

### 3. Estados de Carga y Retroalimentación (Zero Dead Screens)
- **Skeleton Loaders:** Esqueletos animados que imiten tarjetas/listas mientras cargan datos; evitar spinners genéricos en pantallas en blanco.
- **Branded Loaders:** Transición limpia con el logo/identidad de MatchSport para cargas iniciales o procesos pesados.
- **Botones con Estado:** Al disparar una petición, mostrar spinner interno y deshabilitar de inmediato para evitar envíos duplicados.
- **Optimistic UI:** En acciones rápidas (favorito, unirse, ready), actualizar la UI al instante y revertir con Toast si el servidor falla.
- **Empty & Error States:** Toda vista con datos debe contemplar estado vacío (icono/ilustración + texto útil + botón de acción) y estado de error (mensaje claro + botón *"Reintentar"*).

### 4. Microinteracciones y Sensación Táctil
- **Touch Targets:** Área táctil mínima de `44x44px` (`48x48dp`) usando padding o `hitSlop`.
- **Haptic Feedback:** Vibración háptica sutil (`expo-haptics`) en acciones clave (confirmar, cambiar de tab, abrir Bottom Sheet, errores de validación).
- **Feedback Visual:** Reacción visual al tacto en todo elemento presionable (opacidad, escala ligera o ripple).

### 5. Formularios y Teclado
- **Manejo del Teclado:** `KeyboardAvoidingView` + cierre al tocar fuera (`TouchableWithoutFeedback` / `keyboardShouldPersistTaps="handled"`).
- **Teclados Contextuales:** `keyboardType` adecuado (`email-address`, `numeric`, `phone-pad`) y `returnKeyType` (`next`, `search`, `send`, `done`).
- **Validación Inline:** Errores debajo del campo específico en tiempo real o `onBlur`, nunca en un pop-up genérico.

### 6. Jerarquía Visual y Consistencia
- **Sistema de Espaciado:** Grilla base de `4px`/`8px` para márgenes y paddings consistentes.
- **Divulgación Progresiva:** Mostrar solo lo esencial en tarjetas principales; detalles secundarios dentro del detalle o Bottom Sheet.
- **Contraste y Legibilidad:** Alto contraste y fuentes `>= 12px` para secundarios y `14–16px` para cuerpo.

### Regla de Ejecución
> **Antes de generar código para una pantalla nueva o rediseñada**, enumera brevemente qué estados (`Loading/Skeleton`, `Empty`, `Error`) y qué componentes de interacción (`Bottom Sheet`, `Toast`, `Haptics`, `Keyboard`) vas a incluir.

---

## Paso 1: Sistema de Diseño (`theme.js`), Primitivas UI (`Toast`, `BottomSheet`, `Skeleton`), Navegación (`BottomNavBar.js`, `App.js`) y `Avisos`
- **Alcance:**
  - Actualizar `apps/mobile/src/theme.js` con los tokens del Light Mode deportivo, grilla de espaciado (4/8px) y aliases de compatibilidad para no romper pantallas pendientes.
  - Crear primitivas reutilizables en `apps/mobile/src/components/`:
    - `Toast.js` (notificación flotante breve auto-descartable)
    - `BottomSheet.js` (hoja inferior deslizable con drag handle y haptics)
    - `SkeletonLoader.js` (esqueletos animados para cargas sin spinners genéricos)
  - Actualizar `apps/mobile/src/components/BottomNavBar.js` a 4 tabs (`INICIO`, `EXPLORAR`, `PARTIDOS`, `PERFIL`) con touch targets `>= 48dp` y haptics.
  - Actualizar `apps/mobile/App.js` para manejar las 4 tabs, conectar `Avisos` y `Ranking`, y respetar `SafeAreaView`.
  - Rediseñar `apps/mobile/src/screens/NotificationsScreen.js` al estilo `< Avisos` (con Skeleton, Empty State, Error State + Reintentar y Pull-to-Refresh).
- **Imágenes de referencia:** `WhatsApp Image 2026-12-01 at 11.13.56 PM (5).jpeg` (Avisos) y barra inferior en `...56 PM.jpeg`.
- **Verificación:** `npm run export -- --platform android` en `apps/mobile` sin errores de compilación.

### Prompt para Chat Nuevo — Paso 1
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 1 del plan de rediseño UI de apps/mobile aplicando estrictamente las "Directrices de UI/UX Móvil y Experiencia de Usuario" del documento (incluyendo la Regla de Ejecución: antes de escribir código, enumera los estados y componentes de interacción de cada pantalla/componente).
Revisa las imágenes de referencia en C:\Users\vldo\Pictures\XX\frotned\WhatsApp Image 2026-12-01 at 11.13.56 PM (5).jpeg y WhatsApp Image 2026-12-01 at 11.13.56 PM.jpeg.
Implementa:
1. Nuevo sistema de colores Light Mode y espaciado en apps/mobile/src/theme.js (conservando claves de compatibilidad).
2. Primitivas reutilizables en apps/mobile/src/components/: Toast.js, BottomSheet.js y SkeletonLoader.js.
3. BottomNavBar.js con 4 tabs (Inicio, Explorar, Partidos, Perfil), touch targets >= 48dp y haptics.
4. Ajustes de navegación en App.js para soportar las 4 tabs y acceso a Avisos y Ranking.
5. Rediseño de NotificationsScreen.js al estilo "< Avisos" con Skeleton, Empty State, Error State y Pull-to-Refresh.
Verifica que apps/mobile compile con expo export. Al terminar, recuérdame el prompt del Paso 2.
```

---

## Paso 2: Onboarding (`SplashScreen.js`) y Autenticación (`LoginScreen.js`)
- **Alcance:**
  - Rediseñar `apps/mobile/src/screens/SplashScreen.js` con el carrusel inmersivo de 3 slides (imagen de fondo + gradiente oscuro inferior + logo + botón `Saltar` + indicador de 3 pasos + botón blanco `Siguiente` / `Empezar`) con textos de MatchSport.
  - Rediseñar `apps/mobile/src/screens/LoginScreen.js`:
    - Modo **Login**: cabecera con imagen de balón/cancha + tarjeta inferior redondeada, botones `Continuar con Google` y `Continuar con Apple` (con alerta/toast *"Próximamente"*), separador *"o con tu correo"*, inputs redondeados y CTA verde `Ingresar`.
    - Modo **Registro (`Crea tu cuenta`)**: header `< Crea tu cuenta`, botones sociales *"Próximamente"*, campos de nombre, correo y contraseña/PIN, botón `Crear cuenta` y enlace `Ya tengo una cuenta. Ingresa`.
- **Imágenes de referencia:** `...57 PM (2).jpeg`, `...57 PM (3).jpeg`, `...57 PM (4).jpeg` (Onboarding), `...55 PM.jpeg` (Login), `...57 PM.jpeg` (Registro).
- **Verificación:** Flujo Splash -> Login -> Registro compilando sin errores y manteniendo intactas las llamadas a `api.login` y `api.register`.

### Prompt para Chat Nuevo — Paso 2
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 2 del plan de rediseño UI de apps/mobile (el Paso 1 ya fue completado).
Revisa las imágenes de referencia en C:\Users\vldo\Pictures\XX\frotned\:
- Onboarding: WhatsApp Image 2026-12-01 at 11.13.57 PM (2).jpeg, (3).jpeg y (4).jpeg
- Login: WhatsApp Image 2026-12-01 at 11.13.55 PM.jpeg
- Registro: WhatsApp Image 2026-12-01 at 11.13.57 PM.jpeg
Implementa el rediseño de SplashScreen.js y LoginScreen.js manteniendo la lógica real de autenticación con api.js y storage.js, y mostrando los botones de Google/Apple con mensaje "Próximamente" al pulsarlos.
Verifica que apps/mobile compile con expo export.
```

---

## Paso 3: Calibración Post-Registro (`PlayerBiometricsScreen.js` y `FootballLevelTestScreen.js`)
- **Alcance:**
  - Migrar `PlayerBiometricsScreen.js` y `FootballLevelTestScreen.js` al nuevo sistema visual Light Mode (tarjetas blancas, chips verde bosque, barras de progreso limpias y botones redondeados).
  - Omitir cualquier bifurcación B2B (todos los usuarios entran directo como Jugador).
- **Verificación:** Compilación limpia y flujo completo de onboarding técnico del jugador.

### Prompt para Chat Nuevo — Paso 3
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 3 del plan de rediseño UI de apps/mobile (Pasos 1 y 2 ya completados).
Rediseña apps/mobile/src/screens/PlayerBiometricsScreen.js y apps/mobile/src/screens/FootballLevelTestScreen.js usando los tokens de theme.js (Light Mode, tarjetas blancas, chips e inputs redondeados, botones verde bosque), manteniendo intacta toda la lógica de guardado en backend.
Verifica que apps/mobile compile con expo export.
```

---

## Paso 4: Tab `Inicio` y Tab `Explorar` (`CompetitionScreen.js`, `LocationSettingsScreen.js`, `JoinCodeScreen.js`)
- **Alcance:**
  - Adaptar la vista `Inicio`: fecha superior, `Hola, [Nombre]`, campana de avisos, buscador, carrusel **"¿Qué quieres jugar?"** (`Fútbol 5`, `Fútbol 8`, `Fútbol 11`), chips de filtro (`Cerca de mí`, `Hoy`, `Abiertas`, `Por nivel`) y tarjetas de salas disponibles.
  - Adaptar la vista `Explorar`: buscador + chips + bloque de ubicación/radio + lista de salas y acceso rápido a unirse por código (`JoinCodeScreen.js`) o ajustar zona (`LocationSettingsScreen.js`).
- **Imágenes de referencia:** `...56 PM.jpeg` (Inicio) y `...56 PM (1).jpeg` (Explorar).
- **Verificación:** Compilación limpia y navegación entre `Inicio`, `Explorar`, filtros y salas.

### Prompt para Chat Nuevo — Paso 4
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 4 del plan de rediseño UI de apps/mobile (Pasos 1-3 ya completados).
Revisa las imágenes de referencia en C:\Users\vldo\Pictures\XX\frotned\WhatsApp Image 2026-12-01 at 11.13.56 PM.jpeg (Inicio) y WhatsApp Image 2026-12-01 at 11.13.56 PM (1).jpeg (Explorar).
Adapta CompetitionScreen.js (y las vistas de LocationSettingsScreen.js / JoinCodeScreen.js si aplica) para implementar la estética de las tabs Inicio y Explorar manteniendo toda la lógica de matchmaking, sockets y filtros reales de MatchSport.
Verifica que apps/mobile compile con expo export.
```

---

## Paso 5: Tab `Partidos` (`Próximas` | `Historial`), Salas y Flujo de Partido en Vivo
- **Alcance:**
  - Implementar la tab `Partidos` con header grande, contador, segmented control `Próximas` | `Historial` y estado vacío ilustrado.
  - Migrar al Light Mode las pantallas de sala y partido: `LobbyRoomScreen.js`, `MatchAcceptanceScreen.js`, `MatchRoomScreen.js`, `PeerReviewScreen.js` y `MatchSummaryScreen.js` (inspirado en las tarjetas limpias y badges de `...56 PM (2).jpeg`).
- **Imágenes de referencia:** `...56 PM (4).jpeg` (Mis Reservas / Partidos) y `...56 PM (2).jpeg` (Tarjetas de detalle).
- **Verificación:** Compilación limpia y preservación de eventos Socket.IO.

### Prompt para Chat Nuevo — Paso 5
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 5 del plan de rediseño UI de apps/mobile (Pasos 1-4 ya completados).
Revisa las imágenes de referencia en C:\Users\vldo\Pictures\XX\frotned\WhatsApp Image 2026-12-01 at 11.13.56 PM (4).jpeg (Mis Reservas -> Partidos) y WhatsApp Image 2026-12-01 at 11.13.56 PM (2).jpeg (Tarjetas de detalle).
Implementa la vista de la tab Partidos (Próximas | Historial) y adapta al nuevo tema claro LobbyRoomScreen.js, MatchAcceptanceScreen.js, MatchRoomScreen.js, PeerReviewScreen.js y MatchSummaryScreen.js sin alterar la lógica de Socket.IO.
Verifica que apps/mobile compile con expo export.
```

---

## Paso 6: Tab `Perfil` (`ProfileScreen.js`), Editar Perfil (Bottom Sheet) y `Ranking` (`LeaderboardScreen.js`)
- **Alcance:**
  - Rediseñar `ProfileScreen.js`: tarjeta verde oscuro con avatar + cámara, nombre, correo, badge de nivel, 3 cajas translúcidas (Partidos, OVR/Rating, Nivel), mensaje de fiabilidad, sección `TU ACTIVIDAD`, sección `CUENTA` (`Cerrar sesión`, `Eliminar cuenta`, acceso a `Ranking`), y Bottom Sheet para **Editar Perfil**.
  - Adaptar `LeaderboardScreen.js` y `FutCard.js` al sistema visual claro + verde bosque.
- **Imágenes de referencia:** `...56 PM (3).jpeg` (Perfil) y `...57 PM (1).jpeg` (Bottom Sheet Editar Perfil).
- **Verificación:** Compilación limpia, cierre de sesión, edición de perfil y revisión completa de todas las pantallas.

### Prompt para Chat Nuevo — Paso 6
```text
Lee D:\MATCHMAKING_DEPORTIVO_WEB\AGENTS.md y D:\MATCHMAKING_DEPORTIVO_WEB\docs\UI_REDESIGN_PLAN.md.
Vamos a ejecutar el PASO 6 (final) del plan de rediseño UI de apps/mobile (Pasos 1-5 ya completados).
Revisa las imágenes de referencia en C:\Users\vldo\Pictures\XX\frotned\WhatsApp Image 2026-12-01 at 11.13.56 PM (3).jpeg (Perfil) y WhatsApp Image 2026-12-01 at 11.13.57 PM (1).jpeg (Editar Perfil).
Rediseña ProfileScreen.js (incluyendo el bottom sheet de Editar Perfil) y adapta LeaderboardScreen.js y FutCard.js al nuevo diseño Light Mode.
Verifica que apps/mobile compile con expo export y actualiza docs/BACKLOG.md si corresponde.
```
