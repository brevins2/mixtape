import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ThemeColors, ThemeMode, useTheme } from '../theme/ThemeContext';

type ThemeOption = {
  mode: ThemeMode;
  label: string;
  description: string;
  icon: string;
};

const THEME_OPTIONS: ThemeOption[] = [
  {
    mode: 'system',
    label: "Device default",
    description: "Follow your phone's light or dark appearance",
    icon: 'phone-portrait-outline',
  },
  {
    mode: 'light',
    label: 'Light',
    description: 'Always use the light theme',
    icon: 'sunny-outline',
  },
  {
    mode: 'dark',
    label: 'Dark',
    description: 'Always use the dark theme',
    icon: 'moon-outline',
  },
];

export default function SettingsScreen() {
  const { mode, setMode, colors, scheme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Settings</Text>
        <Text style={styles.subheading}>Appearance</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Theme</Text>
          <Text style={styles.cardSubtitle}>
            Choose how MixTape looks. Device default follows your phone's
            system setting.
          </Text>

          {THEME_OPTIONS.map(option => {
            const selected = mode === option.mode;
            return (
              <TouchableOpacity
                key={option.mode}
                style={[styles.option, selected && styles.optionSelected]}
                activeOpacity={0.8}
                onPress={() => setMode(option.mode)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <View
                  style={[
                    styles.optionIcon,
                    selected && styles.optionIconSelected,
                  ]}
                >
                  <Ionicons
                    name={option.icon}
                    size={20}
                    color={selected ? colors.accent : colors.textSubtle}
                  />
                </View>

                <View style={styles.optionInfo}>
                  <Text
                    style={[
                      styles.optionLabel,
                      selected && styles.optionLabelSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text style={styles.optionDescription}>
                    {option.description}
                  </Text>
                </View>

                <View style={[styles.radio, selected && styles.radioSelected]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.footnote}>
          Currently showing the {isDark ? 'dark' : 'light'} theme
          {mode === 'system' ? ` (device is set to ${scheme})` : ''}.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 8,
      paddingBottom: 110,
    },
    heading: {
      color: colors.text,
      fontSize: 26,
      fontWeight: '800',
    },
    subheading: {
      color: colors.textSubtle,
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
      marginTop: 24,
      marginBottom: 10,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
    },
    cardSubtitle: {
      color: colors.textSubtle,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 4,
      marginBottom: 14,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'transparent',
      paddingVertical: 12,
      paddingHorizontal: 12,
      marginBottom: 10,
    },
    optionSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    optionIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    optionIconSelected: {
      backgroundColor: colors.surface,
    },
    optionInfo: {
      flex: 1,
      marginRight: 10,
    },
    optionLabel: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
    },
    optionLabelSelected: {
      color: colors.accent,
    },
    optionDescription: {
      color: colors.textSubtle,
      fontSize: 12,
      marginTop: 2,
    },
    radio: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: colors.textSubtle,
      justifyContent: 'center',
      alignItems: 'center',
    },
    radioSelected: {
      borderColor: colors.accent,
    },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.accent,
    },
    footnote: {
      color: colors.textSubtle,
      fontSize: 12,
      lineHeight: 18,
      textAlign: 'center',
      marginTop: 16,
      paddingHorizontal: 12,
    },
  });
