import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Text,
  TouchableOpacity,
  StyleSheet,
  View,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

const TYPE_CONFIG = {
  info: {
    bg: THEME.colors.textPrimary,
    text: '#FFFFFF',
    accent: THEME.colors.accent,
    icon: 'ℹ️',
  },
  success: {
    bg: THEME.colors.primary,
    text: '#FFFFFF',
    accent: THEME.colors.accent,
    icon: '✓',
  },
  warning: {
    bg: '#92400E',
    text: '#FFFFFF',
    accent: '#FCD34D',
    icon: '⚠️',
  },
  error: {
    bg: THEME.colors.danger,
    text: '#FFFFFF',
    accent: '#FCA5A5',
    icon: '✕',
  },
};

export default function Toast({
  visible = false,
  message = '',
  type = 'info',
  duration = 2600,
  position = 'bottom', // 'bottom' | 'top'
  onHide,
}) {
  const translateY = useRef(new Animated.Value(position === 'top' ? -24 : 24)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (visible && message) {
      try {
        if (type === 'success') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (type === 'error') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } else if (type === 'warning') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      } catch (e) {}

      translateY.setValue(position === 'top' ? -20 : 20);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 18,
          stiffness: 220,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();

      if (duration > 0) {
        timerRef.current = setTimeout(() => {
          dismiss();
        }, duration);
      }
    } else {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: position === 'top' ? -16 : 16,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, message, type, duration, position]);

  const dismiss = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: position === 'top' ? -16 : 16,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (onHide) onHide();
    });
  };

  if (!visible || !message) return null;

  const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.info;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        position === 'top' ? styles.wrapperTop : styles.wrapperBottom,
      ]}
    >
      <Animated.View
        style={[
          styles.toast,
          {
            backgroundColor: cfg.bg,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={dismiss}
          style={styles.touchable}
          accessibilityRole="alert"
          accessibilityLabel={message}
        >
          <View style={[styles.badge, { backgroundColor: cfg.accent }]}>
            <Text style={styles.badgeIcon}>{cfg.icon}</Text>
          </View>
          <Text style={[styles.message, { color: cfg.text }]} numberOfLines={3}>
            {message}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: THEME.spacing.lg,
    right: THEME.spacing.lg,
    zIndex: 9999,
    alignItems: 'center',
  },
  wrapperBottom: {
    bottom: Platform.OS === 'ios' ? 88 : 80,
  },
  wrapperTop: {
    top: Platform.OS === 'ios' ? 56 : 24,
  },
  toast: {
    width: '100%',
    maxWidth: 440,
    borderRadius: THEME.radius.lg,
    ...THEME.shadows.lg,
  },
  touchable: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    minHeight: 48,
    gap: THEME.spacing.md,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIcon: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primaryDark,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
});
