import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

const TAB_ALIASES = {
  SALAS: 'INICIO',
  MIS_PARTIDOS: 'PARTIDOS',
};

function NavIcon({ tabKey, active }) {
  const color = active ? THEME.colors.primary : THEME.colors.textSecondary;

  if (tabKey === 'INICIO') {
    return (
      <View style={styles.iconBox}>
        {/* Casa minimalista */}
        <View
          style={[
            styles.homeRoof,
            { borderBottomColor: color },
          ]}
        />
        <View
          style={[
            styles.homeBody,
            active
              ? { backgroundColor: color, borderColor: color }
              : { borderColor: color, backgroundColor: 'transparent' },
          ]}
        >
          {active && <View style={styles.homeDoor} />}
        </View>
      </View>
    );
  }

  if (tabKey === 'EXPLORAR') {
    return (
      <View style={styles.iconBox}>
        {/* Brújula */}
        <View
          style={[
            styles.compassOuter,
            { borderColor: color },
            active && { backgroundColor: THEME.colors.primaryLight },
          ]}
        >
          <View style={[styles.compassNeedle, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }

  if (tabKey === 'PARTIDOS') {
    return (
      <View style={styles.iconBox}>
        {/* Calendario / Partidos */}
        <View
          style={[
            styles.calOuter,
            { borderColor: color },
            active && { backgroundColor: THEME.colors.primaryLight },
          ]}
        >
          <View style={[styles.calTopBar, { backgroundColor: color }]} />
          <View style={styles.calDotsRow}>
            <View style={[styles.calDot, { backgroundColor: color }]} />
            <View style={[styles.calDot, { backgroundColor: color }]} />
          </View>
        </View>
      </View>
    );
  }

  // PERFIL
  return (
    <View style={styles.iconBox}>
      <View
        style={[
          styles.profileHead,
          { borderColor: color },
          active && { backgroundColor: color },
        ]}
      />
      <View
        style={[
          styles.profileShoulders,
          { borderColor: color },
          active && { backgroundColor: color },
        ]}
      />
    </View>
  );
}

export default function BottomNavBar({ activeTab, onSelectTab, openRoomsCount = 0 }) {
  const handleTabPress = (tabKey) => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    if (onSelectTab) onSelectTab(tabKey);
  };

  const normalizedActiveTab = TAB_ALIASES[activeTab] || activeTab || 'INICIO';

  const tabs = [
    { key: 'INICIO', label: 'Inicio' },
    { key: 'EXPLORAR', label: 'Explorar' },
    {
      key: 'PARTIDOS',
      label: 'Partidos',
      badge: openRoomsCount > 0 ? openRoomsCount : null,
    },
    { key: 'PERFIL', label: 'Perfil' },
  ];

  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const isActive = normalizedActiveTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabButton}
            onPress={() => handleTabPress(tab.key)}
            activeOpacity={0.7}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
          >
            <View style={styles.iconWrapper}>
              <NavIcon tabKey={tab.key} active={isActive} />
              {tab.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{tab.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[styles.tabLabel, isActive && styles.activeTabLabel]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    minHeight: Platform.OS === 'ios' ? 66 : 64,
    backgroundColor: THEME.colors.tabBarBg,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    paddingTop: THEME.spacing.xs,
    paddingBottom: Platform.OS === 'ios' ? THEME.spacing.sm : THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.sm,
    alignItems: 'center',
    justifyContent: 'space-around',
    ...THEME.shadows.sm,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
    paddingVertical: THEME.spacing.xs,
  },
  iconWrapper: {
    position: 'relative',
    width: 28,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Inicio (Casa)
  homeRoof: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  homeBody: {
    width: 15,
    height: 11,
    borderWidth: 1.8,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2.5,
    borderBottomRightRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  homeDoor: {
    width: 4,
    height: 5,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  // Explorar (Brújula)
  compassOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassNeedle: {
    width: 7,
    height: 7,
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  // Partidos (Calendario)
  calOuter: {
    width: 19,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 3,
  },
  calTopBar: {
    width: '100%',
    height: 5,
  },
  calDotsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  calDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  // Perfil
  profileHead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.8,
    marginBottom: 2,
  },
  profileShoulders: {
    width: 15,
    height: 8,
    borderTopLeftRadius: 7.5,
    borderTopRightRadius: 7.5,
    borderWidth: 1.8,
    borderBottomWidth: 0,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  activeTabLabel: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: THEME.colors.accent,
    borderRadius: THEME.radius.pill,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: THEME.colors.bgSurface,
  },
  badgeText: {
    color: THEME.colors.accentText,
    fontSize: 10,
    fontWeight: '800',
  },
});
