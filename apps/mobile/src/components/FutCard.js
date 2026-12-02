import React, { useState, useEffect } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';
import BottomSheet from './BottomSheet';

export default function FutCard({ user, onAvatarUpdated, onError }) {
  const [avatarUri, setAvatarUri] = useState(user?.avatar || null);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);

  useEffect(() => {
    setAvatarUri(user?.avatar || null);
  }, [user?.avatar]);

  const stats = user?.futStats || {
    rit: 78,
    tir: 75,
    pas: 80,
    reg: 77,
    def: 72,
    fis: 76,
  };

  const rit = stats.rit ?? stats.ritmo ?? 75;
  const tir = stats.tir ?? stats.tiro ?? 75;
  const pas = stats.pas ?? stats.pase ?? 75;
  const reg = stats.reg ?? stats.regate ?? 75;
  const def = stats.def ?? stats.defensa ?? 75;
  const fis = stats.fis ?? stats.fisico ?? 75;

  const ovr =
    stats.ovr ||
    user?.ovr ||
    Math.round((rit + tir + pas + reg + def + fis) / 6);

  const initials = (user?.name || 'MP')
    .trim()
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleOpenPicker = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    setPhotoSheetVisible(true);
  };

  const launchCamera = async () => {
    setPhotoSheetVisible(false);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        if (onError) onError('Se requiere permiso de cámara para tomar tu foto.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        if (onAvatarUpdated) onAvatarUpdated(uri);
        try {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e) {}
      }
    } catch (err) {
      if (onError) onError('No se pudo abrir la cámara.');
    }
  };

  const launchGallery = async () => {
    setPhotoSheetVisible(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        if (onError) onError('Se requiere permiso de galería para elegir tu foto.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setAvatarUri(uri);
        if (onAvatarUpdated) onAvatarUpdated(uri);
        try {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e) {}
      }
    } catch (err) {
      if (onError) onError('No se pudo abrir la galería.');
    }
  };

  return (
    <View style={styles.cardContainer}>
      {/* Marco decorativo sutil */}
      <View style={styles.decorCircle} pointerEvents="none" />

      {/* Cabecera con OVR, Posición y Avatar */}
      <View style={styles.cardHeader}>
        <View style={styles.ratingBadge}>
          <Text style={styles.ovrText}>{ovr}</Text>
          <Text style={styles.posText}>{user?.position || 'MED'}</Text>
          <View style={styles.sportPill}>
            <Text style={styles.sportBadge}>
              {user?.primarySport?.toUpperCase() || 'FÚTBOL'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.photoContainer}
          onPress={handleOpenPicker}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Cambiar foto de carta FUT"
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.playerPhoto} />
          ) : (
            <View style={styles.placeholderPhoto}>
              <Text style={styles.placeholderInitials}>{initials}</Text>
              <Text style={styles.changePhotoText}>Tocar p/ foto</Text>
            </View>
          )}
          <View style={styles.editIconBadge}>
            <Text style={styles.editIconText}>📷</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Nombre y Distrito */}
      <View style={styles.nameSection}>
        <Text style={styles.playerName} numberOfLines={1}>
          {user?.name || 'Jugador'}
        </Text>
        <Text style={styles.playerDistrict} numberOfLines={1}>
          📍 {user?.district || 'Lima, Perú'}
        </Text>
      </View>

      {/* Separador */}
      <View style={styles.divider} />

      {/* Matriz de 6 Atributos FUT */}
      <View style={styles.statsGrid}>
        <View style={styles.statColumn}>
          <View style={styles.statRow}>
            <Text style={styles.statVal}>{rit}</Text>
            <Text style={styles.statLbl}>RIT</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={[styles.statVal, styles.statValGold]}>{tir}</Text>
            <Text style={styles.statLbl}>TIR</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statVal}>{pas}</Text>
            <Text style={styles.statLbl}>PAS</Text>
          </View>
        </View>

        <View style={styles.statVerticalDivider} />

        <View style={styles.statColumn}>
          <View style={styles.statRow}>
            <Text style={styles.statVal}>{reg}</Text>
            <Text style={styles.statLbl}>REG</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statVal}>{def}</Text>
            <Text style={styles.statLbl}>DEF</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statVal}>{fis}</Text>
            <Text style={styles.statLbl}>FÍS</Text>
          </View>
        </View>
      </View>

      {/* Pie de carta con ranking Glicko-2 */}
      <View style={styles.cardFooter}>
        <Text style={styles.glickoText}>
          GLICKO-2 ELO:{' '}
          <Text style={styles.glickoVal}>
            {Math.round(user?.ratingOverall || user?.rating || 1500)} pts
          </Text>
        </Text>
      </View>

      {/* Bottom Sheet para elegir Cámara o Galería */}
      <BottomSheet
        visible={photoSheetVisible}
        onClose={() => setPhotoSheetVisible(false)}
        title="Foto de Carta FUT"
        subtitle="Elige cómo actualizar tu imagen de jugador"
      >
        <View style={styles.sheetOptions}>
          <TouchableOpacity
            style={styles.sheetOptionBtn}
            onPress={launchCamera}
            activeOpacity={0.8}
          >
            <View style={styles.sheetOptionIconWrap}>
              <Text style={styles.sheetOptionIcon}>📸</Text>
            </View>
            <View style={styles.sheetOptionTextCol}>
              <Text style={styles.sheetOptionTitle}>Tomar foto con cámara</Text>
              <Text style={styles.sheetOptionSub}>Captura una selfie o foto nueva</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sheetOptionBtn}
            onPress={launchGallery}
            activeOpacity={0.8}
          >
            <View style={styles.sheetOptionIconWrap}>
              <Text style={styles.sheetOptionIcon}>🖼️</Text>
            </View>
            <View style={styles.sheetOptionTextCol}>
              <Text style={styles.sheetOptionTitle}>Elegir de la galería</Text>
              <Text style={styles.sheetOptionSub}>Selecciona una imagen guardada</Text>
            </View>
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.xl,
    borderWidth: 2,
    borderColor: THEME.colors.gold,
    padding: THEME.spacing.lg,
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    overflow: 'hidden',
    position: 'relative',
    ...THEME.shadows.lg,
  },
  decorCircle: {
    position: 'absolute',
    right: -48,
    top: -48,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: THEME.spacing.sm,
  },
  ratingBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 76,
  },
  ovrText: {
    color: THEME.colors.gold,
    fontSize: 40,
    fontWeight: '900',
    lineHeight: 44,
  },
  posText: {
    color: THEME.colors.accent,
    fontSize: 16,
    fontWeight: '800',
    marginTop: -2,
  },
  sportPill: {
    marginTop: THEME.spacing.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: THEME.spacing.sm,
    paddingVertical: 2,
    borderRadius: THEME.radius.pill,
  },
  sportBadge: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  photoContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2.5,
    borderColor: THEME.colors.accent,
    overflow: 'visible',
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  playerPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
  },
  placeholderPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
    backgroundColor: THEME.colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderInitials: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
  },
  changePhotoText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 10,
    marginTop: 2,
  },
  editIconBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
    ...THEME.shadows.sm,
  },
  editIconText: {
    fontSize: 13,
  },
  nameSection: {
    alignItems: 'center',
    marginVertical: THEME.spacing.xs,
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  playerDistrict: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    marginVertical: THEME.spacing.md,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 62, 34, 0.55)',
    borderRadius: THEME.radius.md,
    paddingVertical: THEME.spacing.md,
    paddingHorizontal: THEME.spacing.md,
  },
  statColumn: {
    flex: 1,
    paddingHorizontal: THEME.spacing.sm,
  },
  statVerticalDivider: {
    width: 1,
    height: '80%',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  statVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  statValGold: {
    color: THEME.colors.gold,
  },
  statLbl: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12,
    fontWeight: '700',
  },
  cardFooter: {
    marginTop: THEME.spacing.md,
    paddingTop: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
  },
  glickoText: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  glickoVal: {
    color: THEME.colors.accent,
    fontWeight: '900',
  },
  sheetOptions: {
    gap: THEME.spacing.md,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.cardElevated,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.md,
    minHeight: 60,
    gap: THEME.spacing.md,
  },
  sheetOptionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionIcon: {
    fontSize: 20,
  },
  sheetOptionTextCol: {
    flex: 1,
  },
  sheetOptionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  sheetOptionSub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
});
