import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ScrollView,
  SafeAreaView,
  StatusBar,
  ImageBackground,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { storage } from '../services/storage';
import { THEME } from '../theme';
import Toast from '../components/Toast';
import BottomSheet from '../components/BottomSheet';

const HERO_IMAGE_URL =
  'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80';

export default function LoginScreen({
  onLoginSuccess,
  initialIsRegistering = false,
  onBackToSplash,
}) {
  const [isRegistering, setIsRegistering] = useState(initialIsRegistering);
  const [authChannel, setAuthChannel] = useState('EMAIL'); // 'EMAIL' | 'PIN'

  // Campos de formulario
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Verificación de apodo en tiempo real (/api/auth/check-name/:name) para modo PIN
  const [nameCheck, setNameCheck] = useState({ status: 'idle', exists: false });

  // Estados de foco y errores
  const [focusedField, setFocusedField] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  // Toast & BottomSheet
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });
  const [helpSheetVisible, setHelpSheetVisible] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const pinRef = useRef(null);

  useEffect(() => {
    setIsRegistering(initialIsRegistering);
  }, [initialIsRegistering]);

  useEffect(() => {
    if (authChannel !== 'PIN') return undefined;
    const clean = name.trim();
    if (clean.length < 2) {
      setNameCheck({ status: 'idle', exists: false });
      return undefined;
    }

    let cancelled = false;
    setNameCheck((prev) => ({ ...prev, status: 'checking' }));

    const timer = setTimeout(async () => {
      try {
        const res = await api.checkName(clean);
        if (!cancelled) {
          setNameCheck({ status: 'done', exists: !!res?.exists });
        }
      } catch {
        if (!cancelled) {
          setNameCheck({ status: 'idle', exists: false });
        }
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, authChannel]);

  const triggerHaptic = (type = 'light') => {
    try {
      if (type === 'selection') Haptics.selectionAsync();
      else if (type === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      else if (type === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if (type === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const showToast = (message, type = 'info') => {
    setToast({ visible: true, message, type });
  };

  const clearErrors = (fieldKey = null) => {
    setServerError('');
    if (fieldKey) {
      setFieldErrors((prev) => {
        if (!prev[fieldKey]) return prev;
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    } else {
      setFieldErrors({});
    }
  };

  const handleSocialPress = (provider) => {
    triggerHaptic('selection');
    showToast(`Próximamente: inicio de sesión con ${provider}`, 'info');
  };

  const handleToggleRegister = () => {
    triggerHaptic('selection');
    clearErrors();
    setPin('');
    setPassword('');
    setIsRegistering((prev) => !prev);
  };

  const handleChannelChange = (channel) => {
    if (channel === authChannel) return;
    triggerHaptic('selection');
    clearErrors();
    Keyboard.dismiss();
    setAuthChannel(channel);
  };

  const handleBack = () => {
    triggerHaptic('light');
    if (isRegistering) {
      clearErrors();
      setIsRegistering(false);
    } else if (onBackToSplash) {
      onBackToSplash();
    }
  };

  const validate = () => {
    const errors = {};

    if (authChannel === 'EMAIL') {
      if (isRegistering && name.trim().length < 2) {
        errors.name = 'Ingresa tu nombre o apodo (mínimo 2 caracteres).';
      }
      const cleanEmail = email.trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        errors.email = 'Ingresa un correo electrónico válido.';
      }
      if (!password || password.length < (isRegistering ? 6 : 4)) {
        errors.password = isRegistering
          ? 'La contraseña debe tener al menos 6 caracteres.'
          : 'Ingresa tu contraseña (mínimo 4 caracteres).';
      }
    } else {
      if (name.trim().length < 2) {
        errors.name = 'Ingresa tu apodo de jugador (mínimo 2 caracteres).';
      }
      if (!/^\d{4}$/.test(pin)) {
        errors.pin = 'Ingresa exactamente 4 dígitos numéricos.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    setServerError('');

    if (!validate()) {
      triggerHaptic('error');
      return;
    }

    setLoading(true);
    try {
      let result;
      if (authChannel === 'EMAIL') {
        const cleanEmail = email.trim().toLowerCase();
        result = isRegistering
          ? await api.emailRegister({
              email: cleanEmail,
              password,
              name: name.trim(),
              primarySport: 'futbol',
            })
          : await api.emailLogin(cleanEmail, password);
      } else {
        const cleanName = name.trim();
        result = isRegistering
          ? await api.pinRegister({
              name: cleanName,
              pin,
              primarySport: 'futbol',
            })
          : await api.pinLogin(cleanName, pin);
      }

      triggerHaptic('success');
      await storage.saveUserSession(result.user, result.token);
      onLoginSuccess(result.user);
    } catch (err) {
      triggerHaptic('error');
      setServerError(err?.message || 'No pudimos autenticar tu cuenta. Verifica tus datos.');
    } finally {
      setLoading(false);
    }
  };

  const renderSocialButtons = () => (
    <View style={styles.socialStack}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Continuar con Google"
        style={styles.googleBtn}
        onPress={() => handleSocialPress('Google')}
        activeOpacity={0.85}
        disabled={loading}
      >
        <View style={styles.googleBadge}>
          <Text style={styles.googleBadgeText}>G</Text>
        </View>
        <Text style={styles.googleBtnText}>Continuar con Google</Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Continuar con Apple"
        style={styles.appleBtn}
        onPress={() => handleSocialPress('Apple')}
        activeOpacity={0.85}
        disabled={loading}
      >
        <Text style={styles.appleIcon}></Text>
        <Text style={styles.appleBtnText}>Continuar con Apple</Text>
      </TouchableOpacity>
    </View>
  );

  const renderChannelSwitcher = () => (
    <View style={styles.channelRow}>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => handleChannelChange('EMAIL')}
        style={[styles.channelPill, authChannel === 'EMAIL' && styles.channelPillActive]}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.channelPillText,
            authChannel === 'EMAIL' && styles.channelPillTextActive,
          ]}
        >
          Correo electrónico
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => handleChannelChange('PIN')}
        style={[styles.channelPill, authChannel === 'PIN' && styles.channelPillActive]}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.channelPillText,
            authChannel === 'PIN' && styles.channelPillTextActive,
          ]}
        >
          Apodo y PIN
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderNameAvailability = () => {
    if (authChannel !== 'PIN') return null;
    if (nameCheck.status === 'checking') {
      return <Text style={styles.availabilityMuted}>Verificando...</Text>;
    }
    if (nameCheck.status !== 'done') return null;
    if (isRegistering) {
      return nameCheck.exists ? (
        <Text style={styles.availabilityWarn}>Ya existe</Text>
      ) : (
        <Text style={styles.availabilityOk}>✓ Disponible</Text>
      );
    }
    return nameCheck.exists ? (
      <Text style={styles.availabilityOk}>✓ Jugador activo</Text>
    ) : (
      <Text style={styles.availabilityWarn}>No encontrado</Text>
    );
  };

  const renderFormFields = () => (
    <View style={styles.formStack}>
      {(isRegistering || authChannel === 'PIN') && (
        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>
              {authChannel === 'PIN' ? 'Apodo de jugador' : 'Nombre completo'}
            </Text>
            {renderNameAvailability()}
          </View>
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'name' && styles.inputWrapperFocused,
              fieldErrors.name && styles.inputWrapperError,
            ]}
          >
            <TextInput
              style={styles.input}
              placeholder={authChannel === 'PIN' ? 'Ej. Mateo Ramos' : 'Camilo Restrepo'}
              placeholderTextColor={THEME.colors.textMuted}
              value={name}
              onChangeText={(val) => {
                setName(val);
                clearErrors('name');
              }}
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => {
                if (authChannel === 'EMAIL') emailRef.current?.focus();
                else pinRef.current?.focus();
              }}
              editable={!loading}
            />
          </View>
          {fieldErrors.name ? <Text style={styles.errorInline}>{fieldErrors.name}</Text> : null}
        </View>
      )}

      {authChannel === 'EMAIL' ? (
        <>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email</Text>
            <View
              style={[
                styles.inputWrapper,
                focusedField === 'email' && styles.inputWrapperFocused,
                fieldErrors.email && styles.inputWrapperError,
              ]}
            >
              <TextInput
                ref={emailRef}
                style={styles.input}
                placeholder="tucorreo@ejemplo.com"
                placeholderTextColor={THEME.colors.textMuted}
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  clearErrors('email');
                }}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!loading}
              />
            </View>
            {fieldErrors.email ? (
              <Text style={styles.errorInline}>{fieldErrors.email}</Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Contraseña</Text>
            <View
              style={[
                styles.inputWrapper,
                focusedField === 'password' && styles.inputWrapperFocused,
                fieldErrors.password && styles.inputWrapperError,
              ]}
            >
              <TextInput
                ref={passwordRef}
                style={styles.input}
                placeholder={isRegistering ? 'Mínimo 6 caracteres' : '••••••••'}
                placeholderTextColor={THEME.colors.textMuted}
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  clearErrors('password');
                }}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                editable={!loading}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onPress={() => {
                  triggerHaptic('selection');
                  setShowPassword((prev) => !prev);
                }}
                style={styles.eyeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
              </TouchableOpacity>
            </View>
            {fieldErrors.password ? (
              <Text style={styles.errorInline}>{fieldErrors.password}</Text>
            ) : null}
          </View>
        </>
      ) : (
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>PIN de 4 dígitos</Text>
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'pin' && styles.inputWrapperFocused,
              fieldErrors.pin && styles.inputWrapperError,
            ]}
          >
            <TextInput
              ref={pinRef}
              style={styles.input}
              placeholder="••••"
              placeholderTextColor={THEME.colors.textMuted}
              value={pin}
              onChangeText={(val) => {
                const digits = val.replace(/\D/g, '').slice(0, 4);
                setPin(digits);
                clearErrors('pin');
              }}
              onFocus={() => setFocusedField('pin')}
              onBlur={() => setFocusedField(null)}
              keyboardType="number-pad"
              secureTextEntry={!showPin}
              maxLength={4}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              editable={!loading}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
              onPress={() => {
                triggerHaptic('selection');
                setShowPin((prev) => !prev);
              }}
              style={styles.eyeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.eyeIcon}>{showPin ? '🙈' : '👁'}</Text>
            </TouchableOpacity>
          </View>
          {fieldErrors.pin ? <Text style={styles.errorInline}>{fieldErrors.pin}</Text> : null}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle={isRegistering ? 'dark-content' : 'light-content'}
        backgroundColor={isRegistering ? THEME.colors.bgCanvas : '#0A2E1A'}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexOne}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {!isRegistering ? (
            /* MODO LOGIN: Hero superior con imagen de cancha/balón + tarjeta inferior redondeada */
            <>
              <View style={styles.heroBanner}>
                <ImageBackground
                  source={{ uri: HERO_IMAGE_URL }}
                  style={styles.heroImage}
                  resizeMode="cover"
                >
                  <View style={styles.heroOverlay} />
                  <SafeAreaView style={styles.heroSafe}>
                    <View style={styles.heroTopRow}>
                      {onBackToSplash ? (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Volver al inicio"
                          onPress={handleBack}
                          style={styles.heroBackBtn}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.heroBackIcon}>‹</Text>
                        </TouchableOpacity>
                      ) : (
                        <View />
                      )}
                    </View>

                    <View style={styles.heroBrandRow}>
                      <View style={styles.logoBadge}>
                        <Text style={styles.logoIcon}>⚽</Text>
                      </View>
                      <Text style={styles.heroBrandText}>MatchSport</Text>
                    </View>
                  </SafeAreaView>
                </ImageBackground>
              </View>

              <View style={styles.loginSheetCard}>
                <Text style={styles.loginTitle}>Bienvenido</Text>
                <Text style={styles.loginSubtitle}>
                  Encuentra partido, arma tu sala y juega hoy.
                </Text>

                {renderSocialButtons()}

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>
                    {authChannel === 'EMAIL' ? 'o con tu correo' : 'o con tu apodo'}
                  </Text>
                  <View style={styles.dividerLine} />
                </View>

                {renderChannelSwitcher()}
                {renderFormFields()}

                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    triggerHaptic('selection');
                    setHelpSheetVisible(true);
                  }}
                  style={styles.forgotRow}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
                </TouchableOpacity>

                {serverError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{serverError}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Ingresar"
                  onPress={handleSubmit}
                  disabled={loading}
                  style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={styles.primaryBtnText}>Ingresando...</Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryBtnText}>Ingresar</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.switchModeRow}>
                  <Text style={styles.switchModeMuted}>¿No tienes una cuenta? </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={handleToggleRegister}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  >
                    <Text style={styles.switchModeLink}>Crea tu cuenta</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          ) : (
            /* MODO REGISTRO: Header "< Crea tu cuenta" sobre canvas claro */
            <SafeAreaView style={styles.registerSafe}>
              <View style={styles.registerContainer}>
                <View style={styles.registerHeader}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Volver"
                    onPress={handleBack}
                    style={styles.registerBackBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.registerBackIcon}>‹</Text>
                  </TouchableOpacity>
                  <Text style={styles.registerTitle}>Crea tu cuenta</Text>
                </View>

                <Text style={styles.registerSubtitle}>
                  Únete a partidos cerca de ti y calibra tu nivel competitivo. Empieza con Google o
                  con tu correo.
                </Text>

                {renderSocialButtons()}

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>
                    {authChannel === 'EMAIL' ? 'o con tu correo' : 'o con tu apodo'}
                  </Text>
                  <View style={styles.dividerLine} />
                </View>

                {renderChannelSwitcher()}
                {renderFormFields()}

                <Text style={styles.registerHelperText}>
                  Al entrar calibraremos tu perfil físico y nivel de juego.
                </Text>

                {serverError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{serverError}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Crear cuenta"
                  onPress={handleSubmit}
                  disabled={loading}
                  style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
                  activeOpacity={0.88}
                >
                  {loading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={styles.primaryBtnText}>Creando cuenta...</Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryBtnText}>Crear cuenta</Text>
                  )}
                </TouchableOpacity>

                <View style={styles.switchModeRow}>
                  <Text style={styles.switchModeMuted}>Ya tengo una cuenta. </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={handleToggleRegister}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  >
                    <Text style={styles.switchModeLink}>Ingresa</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </SafeAreaView>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        position="top"
        onHide={() => setToast((prev) => ({ ...prev, visible: false }))}
      />

      <BottomSheet
        visible={helpSheetVisible}
        onClose={() => setHelpSheetVisible(false)}
        title="Recuperar acceso"
        subtitle="Opciones de soporte para tu cuenta MatchSport"
      >
        <View style={styles.helpSheetBody}>
          <Text style={styles.helpSheetText}>
            • Si ingresabas con <Text style={styles.helpBold}>Apodo y PIN de 4 dígitos</Text>,
            puedes solicitar un reseteo verificado al SuperAdmin de tu liga.
          </Text>
          <Text style={styles.helpSheetText}>
            • Si olvidaste la contraseña de tu <Text style={styles.helpBold}>correo electrónico</Text>,
            contacta al soporte de tu sede o cambia a tu acceso con Apodo y PIN si ya lo vinculaste.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setHelpSheetVisible(false)}
            style={styles.helpCloseBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.helpCloseBtnText}>Entendido</Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },

  // Hero superior (Modo Login)
  heroBanner: {
    height: 220,
    backgroundColor: '#0A2E1A',
  },
  heroImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 46, 26, 0.56)',
  },
  heroSafe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.xl,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 8,
    paddingBottom: 42,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBackIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '400',
    marginTop: -2,
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm + 2,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: THEME.colors.primary,
    borderWidth: 1,
    borderColor: 'rgba(126, 217, 87, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoIcon: {
    fontSize: 19,
  },
  heroBrandText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  // Tarjeta inferior redondeada (Modo Login)
  loginSheetCard: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
    paddingHorizontal: THEME.spacing.xl,
    paddingTop: THEME.spacing.xl + 4,
    paddingBottom: THEME.spacing.xxl,
  },
  loginTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: THEME.spacing.xs + 2,
  },
  loginSubtitle: {
    color: THEME.colors.textSecondary,
    fontSize: 15,
    lineHeight: 21,
    marginBottom: THEME.spacing.xl,
  },

  // Modo Registro
  registerSafe: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 20 : 0,
  },
  registerContainer: {
    flex: 1,
    paddingHorizontal: THEME.spacing.xl,
    paddingTop: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  registerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    marginBottom: THEME.spacing.md,
  },
  registerBackBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerBackIcon: {
    color: THEME.colors.textPrimary,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '400',
  },
  registerTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  registerSubtitle: {
    color: THEME.colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: THEME.spacing.xl,
  },
  registerHelperText: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: THEME.spacing.md,
    marginBottom: THEME.spacing.lg,
  },

  // Botones sociales (Google / Apple)
  socialStack: {
    gap: THEME.spacing.md,
  },
  googleBtn: {
    height: 52,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: THEME.spacing.sm + 2,
    ...THEME.shadows.sm,
  },
  googleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBadgeText: {
    color: '#EA4335',
    fontSize: 14,
    fontWeight: '800',
  },
  googleBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  appleBtn: {
    height: 52,
    borderRadius: THEME.radius.lg,
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: THEME.spacing.sm + 2,
    ...THEME.shadows.sm,
  },
  appleIcon: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: -2,
  },
  appleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },

  // Separador
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: THEME.spacing.xl,
    gap: THEME.spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: THEME.colors.border,
  },
  dividerText: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },

  // Selector Correo vs Apodo/PIN
  channelRow: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.cardHighest,
    borderRadius: THEME.radius.md,
    padding: 4,
    marginBottom: THEME.spacing.lg,
    gap: 4,
  },
  channelPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: THEME.radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelPillActive: {
    backgroundColor: THEME.colors.bgSurface,
    ...THEME.shadows.sm,
  },
  channelPillText: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  channelPillTextActive: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },

  // Formulario
  formStack: {
    gap: THEME.spacing.md + 2,
  },
  fieldGroup: {
    gap: THEME.spacing.xs + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '600',
  },
  availabilityMuted: {
    color: THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  availabilityOk: {
    color: THEME.colors.success,
    fontSize: 12,
    fontWeight: '600',
  },
  availabilityWarn: {
    color: THEME.colors.warning,
    fontSize: 12,
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.md + 2,
    borderWidth: 1.5,
    borderColor: THEME.colors.borderLight,
    minHeight: 52,
    paddingHorizontal: THEME.spacing.lg,
  },
  inputWrapperFocused: {
    borderColor: THEME.colors.primary,
  },
  inputWrapperError: {
    borderColor: THEME.colors.danger,
  },
  input: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontSize: 15,
    paddingVertical: THEME.spacing.md,
  },
  eyeBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  eyeIcon: {
    fontSize: 17,
  },
  errorInline: {
    color: THEME.colors.danger,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },

  forgotRow: {
    alignSelf: 'flex-end',
    marginTop: THEME.spacing.md,
    marginBottom: THEME.spacing.lg,
    minHeight: 32,
    justifyContent: 'center',
  },
  forgotText: {
    color: THEME.colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },

  errorBanner: {
    backgroundColor: THEME.colors.dangerLight,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md + 2,
    paddingVertical: THEME.spacing.md,
    marginBottom: THEME.spacing.md,
  },
  errorBannerText: {
    color: THEME.colors.dangerDark,
    fontSize: 13,
    fontWeight: '600',
  },

  primaryBtn: {
    height: 54,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.xs,
    ...THEME.shadows.sm,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  switchModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.xl,
    minHeight: 44,
  },
  switchModeMuted: {
    color: THEME.colors.textSecondary,
    fontSize: 14,
  },
  switchModeLink: {
    color: THEME.colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },

  // BottomSheet ayuda
  helpSheetBody: {
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.lg,
  },
  helpSheetText: {
    color: THEME.colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  helpBold: {
    color: THEME.colors.textPrimary,
    fontWeight: '700',
  },
  helpCloseBtn: {
    height: 48,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.sm,
  },
  helpCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
