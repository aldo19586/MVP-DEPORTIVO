import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ImageBackground,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ONBOARDING_SLIDES = [
  {
    id: 'find',
    title: 'Encuentra tu partido',
    description:
      'Convocatorias cerca de ti, con rivales de tu nivel y horarios reales. Elige dónde quieres jugar hoy.',
    imageUrl:
      'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80',
    fallbackBg: '#0C2D1B',
  },
  {
    id: 'reserve',
    title: 'Arma sala en segundos',
    description:
      'Mira disponibilidad, elige la hora y confirma tu cupo. Sin cadenas de WhatsApp ni vueltas.',
    imageUrl:
      'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1200&q=80',
    fallbackBg: '#092316',
  },
  {
    id: 'play',
    title: 'Sal a jugar',
    description:
      'Calibra tu nivel, llega a la cancha y disfruta el partido. MatchSport se encarga del resto.',
    imageUrl:
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
    fallbackBg: '#071D12',
  },
];

export default function SplashScreen({ onLoginPress, onRegisterPress, onGuestPress }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  const isLastSlide = activeIndex === ONBOARDING_SLIDES.length - 1;

  const triggerHaptic = (style = 'selection') => {
    try {
      if (style === 'medium') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } else {
        Haptics.selectionAsync();
      }
    } catch {}
  };

  const handleFinish = () => {
    triggerHaptic('medium');
    if (onLoginPress) {
      onLoginPress();
    } else if (onRegisterPress) {
      onRegisterPress();
    } else if (onGuestPress) {
      onGuestPress();
    }
  };

  const handleSkip = () => {
    triggerHaptic('selection');
    if (onLoginPress) {
      onLoginPress();
    } else if (onGuestPress) {
      onGuestPress();
    }
  };

  const handleNext = () => {
    if (isLastSlide) {
      handleFinish();
      return;
    }
    triggerHaptic('selection');
    const nextIdx = activeIndex + 1;
    flatListRef.current?.scrollToIndex({ index: nextIdx, animated: true });
    setActiveIndex(nextIdx);
  };

  const handleDotPress = (index) => {
    triggerHaptic('selection');
    flatListRef.current?.scrollToIndex({ index, animated: true });
    setActiveIndex(index);
  };

  const onMomentumScrollEnd = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / SCREEN_WIDTH);
    if (index >= 0 && index < ONBOARDING_SLIDES.length && index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  const renderSlide = ({ item }) => (
    <View style={[styles.slide, { backgroundColor: item.fallbackBg }]}>
      <ImageBackground
        source={{ uri: item.imageUrl }}
        style={styles.slideImage}
        resizeMode="cover"
      >
        {/* Viñeta superior suave para legibilidad del header */}
        <View style={styles.topGradient} pointerEvents="none" />

        {/* Gradiente inferior por capas para contraste del texto y botones */}
        <View style={styles.bottomGradientContainer} pointerEvents="none">
          <View style={[styles.gradBand, { backgroundColor: 'rgba(6, 22, 13, 0.08)' }]} />
          <View style={[styles.gradBand, { backgroundColor: 'rgba(6, 22, 13, 0.34)' }]} />
          <View style={[styles.gradBand, { backgroundColor: 'rgba(6, 22, 13, 0.64)' }]} />
          <View style={[styles.gradBandDeep, { backgroundColor: 'rgba(6, 22, 13, 0.90)' }]} />
        </View>
      </ImageBackground>
    </View>
  );

  const currentSlide = ONBOARDING_SLIDES[activeIndex] || ONBOARDING_SLIDES[0];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Carrusel de fondo inmersivo */}
      <FlatList
        ref={flatListRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(item) => item.id}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        style={styles.carousel}
      />

      {/* Capa superior fija: Header (Logo + Saltar) */}
      <SafeAreaView style={styles.overlaySafe} pointerEvents="box-none">
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoIcon}>⚽</Text>
            </View>
            <Text style={styles.brandName}>MatchSport</Text>
          </View>

          {!isLastSlide ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Saltar introducción"
              onPress={handleSkip}
              style={styles.skipBtn}
              hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
              activeOpacity={0.75}
            >
              <Text style={styles.skipText}>Saltar</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.skipPlaceholder} />
          )}
        </View>

        {/* Zona inferior (Thumb Zone): Copy + Indicadores + CTA Blanco */}
        <View style={styles.footer} pointerEvents="box-none">
          <View style={styles.copyBlock} pointerEvents="none">
            <Text style={styles.title}>{currentSlide.title}</Text>
            <Text style={styles.description}>{currentSlide.description}</Text>
          </View>

          {/* Indicador de 3 pasos */}
          <View style={styles.paginationRow}>
            {ONBOARDING_SLIDES.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <TouchableOpacity
                  key={slide.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Ir al paso ${idx + 1}`}
                  onPress={() => handleDotPress(idx)}
                  hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.dot,
                      isActive ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* CTA Principal Blanco */}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isLastSlide ? 'Empezar' : 'Siguiente'}
            onPress={handleNext}
            style={styles.primaryCta}
            activeOpacity={0.88}
          >
            <Text style={styles.primaryCtaText}>
              {isLastSlide ? 'Empezar' : 'Siguiente'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#071D12',
  },
  carousel: {
    flex: 1,
  },
  slide: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  slideImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
    backgroundColor: 'rgba(6, 22, 13, 0.38)',
  },
  bottomGradientContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: SCREEN_HEIGHT * 0.52,
    justifyContent: 'flex-end',
  },
  gradBand: {
    flex: 1,
  },
  gradBandDeep: {
    flex: 2.2,
  },
  overlaySafe: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.xl,
    paddingTop: THEME.spacing.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm + 2,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.colors.primary,
    borderWidth: 1,
    borderColor: 'rgba(126, 217, 87, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  logoIcon: {
    fontSize: 18,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  skipBtn: {
    minWidth: 56,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipPlaceholder: {
    minWidth: 56,
    minHeight: 44,
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: THEME.spacing.xl,
    paddingBottom: Platform.OS === 'ios' ? THEME.spacing.xl : THEME.spacing.xxl,
  },
  copyBlock: {
    marginBottom: THEME.spacing.lg,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: THEME.spacing.sm + 2,
  },
  description: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    marginBottom: THEME.spacing.xl,
  },
  dot: {
    height: 6,
    borderRadius: THEME.radius.pill,
  },
  dotActive: {
    width: 24,
    backgroundColor: '#FFFFFF',
  },
  dotInactive: {
    width: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  primaryCta: {
    width: '100%',
    height: 54,
    borderRadius: THEME.radius.lg,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.md,
  },
  primaryCtaText: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
