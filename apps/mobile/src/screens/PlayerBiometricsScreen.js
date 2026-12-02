import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  StatusBar,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../services/api';
import { storage } from '../services/storage';
import { THEME } from '../theme';
import Toast from '../components/Toast';
import BottomSheet from '../components/BottomSheet';

const POSITIONS = [
  { id: 'Delantero', code: 'DEL', tag: 'DEL / Delantero (ST)', sub: 'Definición y Ataque' },
  { id: 'Mediocampista', code: 'MED', tag: 'MED / Mediocampista (CAM)', sub: 'Creación y Visión' },
  { id: 'Defensa', code: 'DEF', tag: 'DEF / Defensa (CB)', sub: 'Marca y Cobertura' },
  { id: 'Portero', code: 'POR', tag: 'POR / Guardameta (GK)', sub: 'Reflejos y Arco' },
];

const VARIANTS = ['Extremo Izq', 'Pivote Defensivo', 'Lateral Ofensivo', 'Segundo Delantero'];

export default function PlayerBiometricsScreen({ user, onCompleteProfile, onCancel }) {
  const [avatarUri, setAvatarUri] = useState(
    user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
  );
  const [age, setAge] = useState(user?.age ? String(user.age) : '24');
  const [weight, setWeight] = useState(user?.weight ? String(user.weight) : '74.5');
  const [height, setHeight] = useState(user?.height ? String(user.height) : '178');
  const [position, setPosition] = useState(user?.position || 'Mediocampista');
  const [selectedVariant, setSelectedVariant] = useState(VARIANTS[0]);
  const [dominantFoot, setDominantFoot] = useState('right'); // 'right' | 'left'
  const [district, setDistrict] = useState(user?.district || 'Surco, Lima');
  const [reference, setReference] = useState(user?.reference || '');
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState({});
  const [helpVisible, setHelpVisible] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') => {
    setToast({ visible: true, message, type });
  };

  const selectedPosObj =
    POSITIONS.find((p) => p.id === position || p.code === position) || POSITIONS[1];

  const handlePickAvatar = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Se necesita acceso a la galería para cambiar tu foto.', 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!res.canceled && res.assets && res.assets[0]?.uri) {
        setAvatarUri(res.assets[0].uri);
        showToast('Foto de perfil actualizada', 'success');
      }
    } catch (e) {
      console.warn('Error seleccionando foto:', e);
      showToast('No se pudo abrir la galería.', 'error');
    }
  };

  const handleHelp = () => {
    try {
      Haptics.selectionAsync();
    } catch {}
    setHelpVisible(true);
  };

  const clearFieldError = (field) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleContinue = async () => {
    const nextErrors = {};
    const numAge = parseInt(age, 10);
    const numWeight = parseFloat(weight);
    const numHeight = parseInt(height, 10);

    if (isNaN(numHeight) || numHeight < 120 || numHeight > 230) {
      nextErrors.height = 'Ingresa una estatura válida (120 - 230 cm).';
    }
    if (isNaN(numWeight) || numWeight < 35 || numWeight > 160) {
      nextErrors.weight = 'Ingresa un peso válido (35 - 160 kg).';
    }
    if (isNaN(numAge) || numAge < 12 || numAge > 75) {
      nextErrors.age = 'Edad entre 12 y 75 años.';
    }
    if (!district || district.trim().length < 2) {
      nextErrors.district = 'Ingresa el distrito donde sueles jugar.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {}
      showToast('Revisa los campos marcados antes de continuar.', 'error');
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setLoading(true);

      const res = await api.completeProfile({
        userId: user.id,
        age: numAge,
        weight: numWeight,
        height: numHeight,
        position: selectedPosObj.code,
        reference: reference.trim(),
        department: user?.department || 'Lima',
        district: district.trim(),
        country: user?.country || 'Perú',
        primarySport: 'futbol',
      });

      const updatedUser = res.user || {
        ...user,
        avatar: avatarUri,
        age: numAge,
        weight: numWeight,
        height: numHeight,
        position: selectedPosObj.code,
        district: district.trim(),
        reference: reference.trim(),
        hasCompletedProfile: true,
      };

      await storage.saveUserSession(updatedUser);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (onCompleteProfile) {
        onCompleteProfile(updatedUser);
      }
    } catch (err) {
      console.error('[BIOMETRICS] Error guardando:', err);
      showToast(err.message || 'No se pudo guardar la ficha técnica.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.colors.bgCanvas} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Top Navigation Bar */}
        <View style={styles.topHeader}>
          {onCancel ? (
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={onCancel}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel="Volver atrás"
            >
              <Text style={styles.circleBtnText}>←</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 44 }} />
          )}

          <View style={styles.stepperContainer}>
            <View style={styles.stepperRow}>
              <View style={styles.activeDot} />
              <Text style={styles.stepperLabel}>PASO 1 DE 2 • CALIBRACIÓN FÍSICA</Text>
            </View>
            <View style={styles.stepBars}>
              <View style={[styles.stepBar, styles.stepBarActive]} />
              <View style={styles.stepBar} />
            </View>
          </View>

          <TouchableOpacity
            style={styles.circleBtn}
            onPress={handleHelp}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityLabel="Ayuda"
          >
            <Text style={styles.circleBtnText}>?</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Section */}
          <View style={styles.headerBlock}>
            <View style={styles.tagBadge}>
              <View style={styles.tagDot} />
              <Text style={styles.tagBadgeText}>FICHA TÉCNICA OFICIAL</Text>
            </View>
            <Text style={styles.mainTitle}>Calibra tu Perfil</Text>
            <Text style={styles.subtitle}>
              Configura tus datos biométricos y zona de juego para emparejarte en partidos equilibrados.
            </Text>
          </View>

          {/* Player Avatar Card */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarWrapper}>
              <View style={styles.avatarFrame}>
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                <View style={styles.dorsalOverlay}>
                  <Text style={styles.dorsalText}>#10</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.cameraBtn}
                onPress={handlePickAvatar}
                activeOpacity={0.85}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityLabel="Cambiar foto de perfil"
              >
                <Text style={styles.cameraIcon}>📷</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeCheck}>✓</Text>
              <Text style={styles.roleBadgeText}>
                {user?.name || 'Jugador'} • Dorsal #10
              </Text>
            </View>
          </View>

          {/* Tactical Field & Position Selector */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardSuperLabel}>ZONA TÁCTICA</Text>
                <Text style={styles.cardTitle}>Posición en Cancha</Text>
              </View>
              <View style={styles.roleTag}>
                <Text style={styles.roleTagText}>{selectedPosObj.tag}</Text>
              </View>
            </View>

            {/* Interactive Mini Pitch */}
            <View style={styles.miniPitch}>
              <View style={styles.pitchCenterCircle} />
              <View style={styles.pitchHalfLine} />

              <View style={styles.pitchNodesContainer}>
                {POSITIONS.map((pos) => {
                  const isActive = selectedPosObj.code === pos.code;
                  return (
                    <TouchableOpacity
                      key={pos.code}
                      style={[styles.pitchNode, isActive && styles.pitchNodeActive]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setPosition(pos.id);
                      }}
                      activeOpacity={0.82}
                    >
                      <View style={[styles.nodeDot, isActive && styles.nodeDotActive]} />
                      <Text style={[styles.nodeText, isActive && styles.nodeTextActive]}>
                        {pos.code}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Variantes secundarias */}
            <View style={styles.variantsSection}>
              <Text style={styles.variantsLabel}>VARIANTES SECUNDARIAS</Text>
              <View style={styles.variantsRow}>
                {VARIANTS.map((v) => {
                  const isSel = selectedVariant === v;
                  return (
                    <TouchableOpacity
                      key={v}
                      style={[styles.variantChip, isSel && styles.variantChipActive]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedVariant(v);
                      }}
                      activeOpacity={0.82}
                    >
                      <Text style={[styles.variantText, isSel && styles.variantTextActive]}>
                        {v}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Physical Biometrics Modules */}
          <View style={styles.biometricsStack}>
            {/* Altura */}
            <View style={[styles.card, errors.height && styles.cardError]}>
              <View style={styles.cardHeader}>
                <View style={styles.bioTitleRow}>
                  <Text style={styles.bioIcon}>↕</Text>
                  <Text style={styles.bioLabel}>ALTURA</Text>
                </View>
                <View style={styles.percentilBadge}>
                  <Text style={styles.percentilText}>Percentil 68%</Text>
                </View>
              </View>

              <View style={styles.bioValueRow}>
                <View style={styles.valueWrap}>
                  <TextInput
                    style={styles.giantValueInput}
                    value={height}
                    onChangeText={(val) => {
                      setHeight(val);
                      clearFieldError('height');
                    }}
                    keyboardType="numeric"
                    returnKeyType="next"
                    maxLength={3}
                    placeholder="178"
                    placeholderTextColor={THEME.colors.textMuted}
                  />
                  <Text style={styles.unitText}>cm</Text>
                </View>
                <Text style={styles.rangeSub}>Rango: 165 - 195 cm</Text>
              </View>

              {errors.height ? <Text style={styles.errorText}>{errors.height}</Text> : null}

              <View style={styles.metricGuideRow}>
                <Text style={styles.metricGuideText}>150 cm</Text>
                <Text style={styles.metricGuideHighlight}>Media 176 cm</Text>
                <Text style={styles.metricGuideText}>210 cm</Text>
              </View>
            </View>

            {/* Peso */}
            <View style={[styles.card, errors.weight && styles.cardError]}>
              <View style={styles.cardHeader}>
                <View style={styles.bioTitleRow}>
                  <Text style={styles.bioIcon}>⚖️</Text>
                  <Text style={styles.bioLabel}>PESO CORPORAL</Text>
                </View>
                <View style={styles.percentilBadge}>
                  <View style={styles.dotGreen} />
                  <Text style={styles.percentilText}>IMC Óptimo</Text>
                </View>
              </View>

              <View style={styles.bioValueRow}>
                <View style={styles.valueWrap}>
                  <TextInput
                    style={styles.giantValueInput}
                    value={weight}
                    onChangeText={(val) => {
                      setWeight(val);
                      clearFieldError('weight');
                    }}
                    keyboardType="numeric"
                    returnKeyType="next"
                    maxLength={5}
                    placeholder="74.5"
                    placeholderTextColor={THEME.colors.textMuted}
                  />
                  <Text style={styles.unitText}>kg</Text>
                </View>
                <Text style={styles.rangeSub}>Ratio Fuerza: 1.18x</Text>
              </View>

              {errors.weight ? <Text style={styles.errorText}>{errors.weight}</Text> : null}

              <View style={styles.metricGuideRow}>
                <Text style={styles.metricGuideText}>55 kg</Text>
                <Text style={styles.metricGuideHighlight}>Ideal Competición</Text>
                <Text style={styles.metricGuideText}>110 kg</Text>
              </View>
            </View>

            {/* Edad & Zona en Lima */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.bioTitleRow}>
                  <Text style={styles.bioIcon}>📍</Text>
                  <Text style={styles.bioLabel}>EDAD & UBICACIÓN</Text>
                </View>
              </View>

              <View style={styles.fieldsGrid}>
                <View style={{ width: 88 }}>
                  <Text style={styles.subInputLabel}>EDAD</Text>
                  <TextInput
                    style={[styles.compactInput, errors.age && styles.inputError]}
                    value={age}
                    onChangeText={(val) => {
                      setAge(val);
                      clearFieldError('age');
                    }}
                    keyboardType="numeric"
                    returnKeyType="next"
                    maxLength={2}
                    placeholder="24"
                    placeholderTextColor={THEME.colors.textMuted}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.subInputLabel}>DISTRITO EN LIMA</Text>
                  <TextInput
                    style={[styles.compactInput, errors.district && styles.inputError]}
                    value={district}
                    onChangeText={(val) => {
                      setDistrict(val);
                      clearFieldError('district');
                    }}
                    returnKeyType="next"
                    placeholder="Ej. Surco, Lima"
                    placeholderTextColor={THEME.colors.textMuted}
                  />
                </View>
              </View>

              {errors.age ? <Text style={styles.errorText}>{errors.age}</Text> : null}
              {errors.district ? <Text style={styles.errorText}>{errors.district}</Text> : null}

              <View style={{ marginTop: THEME.spacing.xs }}>
                <Text style={styles.subInputLabel}>
                  REFERENCIA O CANCHA HABITUAL (OPCIONAL)
                </Text>
                <TextInput
                  style={styles.compactInput}
                  value={reference}
                  onChangeText={setReference}
                  returnKeyType="done"
                  placeholder="Ej. Cerca al Bonilla / Jockey"
                  placeholderTextColor={THEME.colors.textMuted}
                />
              </View>
            </View>
          </View>

          {/* Dominant Foot Selector */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.bioTitleRow}>
                <Text style={styles.bioIcon}>⚽</Text>
                <Text style={styles.cardTitle}>Pierna Hábil</Text>
              </View>
              <View style={styles.percentilBadge}>
                <Text style={styles.percentilText}>Perfil Técnico</Text>
              </View>
            </View>

            <View style={styles.footSelectorRow}>
              <TouchableOpacity
                style={[styles.footBtn, dominantFoot === 'right' && styles.footBtnActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDominantFoot('right');
                }}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.footArrow,
                    dominantFoot === 'right' && styles.footArrowActive,
                  ]}
                >
                  ➔
                </Text>
                <Text
                  style={[
                    styles.footBtnText,
                    dominantFoot === 'right' && styles.footBtnTextActive,
                  ]}
                >
                  DIESTRO (Der)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.footBtn, dominantFoot === 'left' && styles.footBtnActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDominantFoot('left');
                }}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.footArrow,
                    dominantFoot === 'left' && styles.footArrowActive,
                  ]}
                >
                  ←
                </Text>
                <Text
                  style={[
                    styles.footBtnText,
                    dominantFoot === 'left' && styles.footBtnTextActive,
                  ]}
                >
                  ZURDO (Izq)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Call To Action (Thumb Zone) */}
          <TouchableOpacity
            style={[styles.continueBtn, loading && { opacity: 0.7 }]}
            onPress={handleContinue}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color={THEME.colors.textOnPrimary} />
            ) : (
              <View style={styles.continueInner}>
                <Text style={styles.continueText}>CONTINUAR AL TEST TÁCTICO</Text>
                <Text style={styles.continueArrow}>➔</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.trustFooter}>
            <Text style={styles.shieldIcon}>🛡️</Text>
            <Text style={styles.trustText}>
              Datos protegidos bajo reglamento oficial de la Liga MatchSport
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom Sheet de Ayuda */}
      <BottomSheet
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
        title="Ficha Técnica Oficial"
        subtitle="¿Para qué usamos tus datos?"
      >
        <Text style={styles.helpSheetBody}>
          Configura tus datos físicos reales. El motor de MatchSport utilizará tu estatura, peso, posición en cancha y distrito para emparejarte en partidos equilibrados y justos de tu nivel.
        </Text>
        <TouchableOpacity
          style={styles.helpSheetBtn}
          onPress={() => setHelpVisible(false)}
          activeOpacity={0.88}
        >
          <Text style={styles.helpSheetBtnText}>Entendido</Text>
        </TouchableOpacity>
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.md,
    backgroundColor: THEME.colors.bgCanvas,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  circleBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  stepperContainer: {
    alignItems: 'center',
    gap: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.colors.primary,
  },
  stepperLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  stepBars: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.colors.border,
  },
  stepBarActive: {
    backgroundColor: THEME.colors.primary,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.xs,
    paddingBottom: THEME.spacing.xxl + 8,
    gap: THEME.spacing.lg,
  },
  headerBlock: {
    gap: THEME.spacing.xs,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.xs,
    borderRadius: THEME.radius.pill,
    gap: 6,
    marginBottom: THEME.spacing.xs,
  },
  tagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.primary,
  },
  tagBadgeText: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  mainTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: THEME.colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  avatarSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: THEME.spacing.xs,
  },
  avatarWrapper: {
    position: 'relative',
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFrame: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 3,
    borderColor: THEME.colors.primary,
    overflow: 'hidden',
    position: 'relative',
    ...THEME.shadows.md,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  dorsalOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 92, 51, 0.88)',
    alignItems: 'center',
    paddingVertical: 2,
  },
  dorsalText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.colors.primary,
    borderWidth: 2,
    borderColor: THEME.colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  cameraIcon: {
    fontSize: 14,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 6,
    borderRadius: THEME.radius.pill,
    gap: 6,
    marginTop: THEME.spacing.sm,
    ...THEME.shadows.sm,
  },
  roleBadgeCheck: {
    color: THEME.colors.primary,
    fontSize: 12,
    fontWeight: '900',
  },
  roleBadgeText: {
    color: THEME.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.md,
    ...THEME.shadows.sm,
  },
  cardError: {
    borderColor: THEME.colors.danger,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  cardSuperLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  cardTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  roleTag: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.pill,
  },
  roleTagText: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  miniPitch: {
    height: 184,
    backgroundColor: THEME.colors.primaryDark,
    borderRadius: THEME.radius.md,
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
    paddingVertical: THEME.spacing.md,
    paddingHorizontal: THEME.spacing.md,
  },
  pitchCenterCircle: {
    position: 'absolute',
    top: '34%',
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  pitchHalfLine: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  pitchNodesContainer: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pitchNode: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: 6,
    borderRadius: THEME.radius.pill,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    minHeight: 34,
  },
  pitchNodeActive: {
    backgroundColor: THEME.colors.bgSurface,
    borderColor: THEME.colors.accent,
    transform: [{ scale: 1.06 }],
    ...THEME.shadows.md,
  },
  nodeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  nodeDotActive: {
    backgroundColor: THEME.colors.primary,
  },
  nodeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  nodeTextActive: {
    color: THEME.colors.primary,
  },
  variantsSection: {
    gap: THEME.spacing.sm,
    paddingTop: THEME.spacing.xs,
  },
  variantsLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  variantsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.sm,
  },
  variantChip: {
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 7,
    borderRadius: THEME.radius.pill,
  },
  variantChipActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  variantText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  variantTextActive: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },
  biometricsStack: {
    gap: THEME.spacing.md,
  },
  bioTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  bioIcon: {
    fontSize: 16,
  },
  bioLabel: {
    color: THEME.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  percentilBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.pill,
    gap: 5,
  },
  dotGreen: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.primary,
  },
  percentilText: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  bioValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  valueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  giantValueInput: {
    color: THEME.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    paddingVertical: 2,
    paddingHorizontal: THEME.spacing.sm,
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    minWidth: 76,
    textAlign: 'center',
  },
  unitText: {
    color: THEME.colors.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  rangeSub: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  metricGuideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  metricGuideText: {
    color: THEME.colors.textMuted,
    fontSize: 11,
  },
  metricGuideHighlight: {
    color: THEME.colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  fieldsGrid: {
    flexDirection: 'row',
    gap: THEME.spacing.md,
  },
  subInputLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  compactInput: {
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: THEME.spacing.md,
    height: 46,
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  inputError: {
    borderColor: THEME.colors.danger,
    backgroundColor: THEME.colors.dangerLight,
  },
  errorText: {
    color: THEME.colors.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  footSelectorRow: {
    flexDirection: 'row',
    gap: THEME.spacing.md,
  },
  footBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.sm,
  },
  footBtnActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
    ...THEME.shadows.sm,
  },
  footArrow: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
  },
  footArrowActive: {
    color: THEME.colors.textOnPrimary,
  },
  footBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  footBtnTextActive: {
    color: THEME.colors.textOnPrimary,
  },
  continueBtn: {
    marginTop: THEME.spacing.xs,
    height: 54,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.md,
  },
  continueInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  continueText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  continueArrow: {
    color: THEME.colors.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  trustFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: THEME.spacing.xs,
  },
  shieldIcon: {
    fontSize: 13,
  },
  trustText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
  },
  helpSheetBody: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.colors.textSecondary,
    marginBottom: THEME.spacing.lg,
  },
  helpSheetBtn: {
    height: 48,
    borderRadius: THEME.radius.pill,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpSheetBtnText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
