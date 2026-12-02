import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';
import Toast from '../components/Toast';

export default function JoinCodeScreen({ onJoinCode, onBack }) {
  const [code, setCode] = useState('');
  const [inlineError, setInlineError] = useState('');
  const [toast, setToast] = useState({ visible: false, message: '', type: 'warning' });

  const handleChangeCode = (val) => {
    const cleaned = val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    setCode(cleaned);
    if (inlineError) setInlineError('');
  };

  const handleSubmit = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || trimmed.length < 4) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch (e) {}
      setInlineError('Ingresa al menos 4 caracteres para buscar la sala.');
      setToast({
        visible: true,
        message: 'Código incompleto (ej. X8K2)',
        type: 'warning',
      });
      return;
    }
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {}
    Keyboard.dismiss();
    onJoinCode(trimmed);
  };

  const isReady = code.trim().length >= 4;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.flex}>
            {/* Top Header */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  try {
                    Haptics.selectionAsync();
                  } catch (e) {}
                  onBack();
                }}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Volver"
              >
                <Text style={styles.backArrow}>←</Text>
              </TouchableOpacity>

              <View style={styles.headerCenter}>
                <Text style={styles.headerTitle}>Unirse con código</Text>
                <Text style={styles.headerSubtitle}>Sala privada o convocatoria</Text>
              </View>

              <View style={styles.headerSpacer} />
            </View>

            <View style={styles.content}>
              <View style={styles.card}>
                <View style={styles.codeIconBox}>
                  <Text style={styles.codeIcon}>🔑</Text>
                </View>

                <Text style={styles.title}>Ingresa el código de la sala</Text>
                <Text style={styles.subtitle}>
                  Pídele el código de invitación al anfitrión de la sala o equipo para unirte de inmediato.
                </Text>

                <TextInput
                  style={[styles.input, inlineError ? styles.inputError : null]}
                  placeholder="ABCD"
                  placeholderTextColor={THEME.colors.textMuted}
                  value={code}
                  onChangeText={handleChangeCode}
                  maxLength={8}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit}
                  autoFocus
                />

                {inlineError ? (
                  <Text style={styles.inlineError}>{inlineError}</Text>
                ) : (
                  <Text style={styles.helperText}>
                    Acepta códigos de 4 a 8 caracteres alfanuméricos
                  </Text>
                )}

                <TouchableOpacity
                  style={[styles.joinBtn, !isReady && styles.joinBtnDisabled]}
                  onPress={handleSubmit}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Ingresar a la sala"
                >
                  <Text style={styles.joinBtnText}>Ingresar a la sala</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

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
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.md,
    backgroundColor: THEME.colors.bgCanvas,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  backButton: {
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
  backArrow: {
    color: THEME.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    flex: 1,
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.xl,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: THEME.colors.bgSurface,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.md,
  },
  codeIconBox: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.borderActive,
    marginBottom: THEME.spacing.lg,
  },
  codeIcon: {
    fontSize: 30,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: THEME.spacing.xs,
    marginBottom: THEME.spacing.xl,
    lineHeight: 20,
  },
  input: {
    width: '100%',
    maxWidth: 260,
    height: 64,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
    borderRadius: THEME.radius.lg,
    color: THEME.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 6,
    marginBottom: THEME.spacing.sm,
  },
  inputError: {
    borderColor: THEME.colors.danger,
    backgroundColor: THEME.colors.dangerLight,
  },
  inlineError: {
    fontSize: 12,
    color: THEME.colors.danger,
    fontWeight: '600',
    marginBottom: THEME.spacing.lg,
    textAlign: 'center',
  },
  helperText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    marginBottom: THEME.spacing.lg,
    textAlign: 'center',
  },
  joinBtn: {
    width: '100%',
    height: 50,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  joinBtnDisabled: {
    opacity: 0.45,
  },
  joinBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textOnPrimary,
  },
});
