import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { THEME } from '../theme';

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = THEME.radius.sm,
  style,
}) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.95,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.box,
        {
          width,
          height,
          borderRadius,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCardList({ count = 4 }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.card}>
          <View style={styles.cardHeader}>
            <SkeletonBox width={36} height={36} borderRadius={18} />
            <View style={styles.cardHeaderText}>
              <SkeletonBox width="62%" height={14} borderRadius={6} />
              <SkeletonBox width="38%" height={12} borderRadius={6} />
            </View>
          </View>
          <SkeletonBox width="95%" height={12} borderRadius={6} />
          <SkeletonBox width="72%" height={12} borderRadius={6} />
        </View>
      ))}
    </View>
  );
}

export default SkeletonBox;

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#E2E8E2',
  },
  list: {
    gap: THEME.spacing.md,
  },
  card: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: THEME.spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.md,
    marginBottom: THEME.spacing.xs,
  },
  cardHeaderText: {
    flex: 1,
    gap: 6,
  },
});
