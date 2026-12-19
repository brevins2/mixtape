import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { storage } from '../storage/storage';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceHighlight: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  overlay: string;
  tabBar: string;
  danger: string;
  shadow: string;
};

const LIGHT_COLORS: ThemeColors = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F7',
  surfaceHighlight: '#E2E8F0',
  border: '#DDE3EC',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  accent: '#FF6B6B',
  accentSoft: 'rgba(255, 107, 107, 0.14)',
  accentText: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.45)',
  tabBar: '#FFFFFF',
  danger: '#DC2626',
  shadow: '#0F172A',
};

const DARK_COLORS: ThemeColors = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceAlt: '#273549',
  surfaceHighlight: '#334155',
  border: '#334155',
  text: '#F8FAFC',
  textMuted: '#CBD5E1',
  textSubtle: '#94A3B8',
  accent: '#FF6B6B',
  accentSoft: 'rgba(255, 107, 107, 0.18)',
  accentText: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.65)',
  tabBar: '#1E293B',
  danger: '#F87171',
  shadow: '#000000',
};

const STORAGE_KEY = 'mixtape.theme-mode';

function isThemeMode(value: string | undefined): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

type ThemeContextValue = {
  mode: ThemeMode;
  scheme: ColorScheme;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const deviceScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const stored = storage.getString(STORAGE_KEY);
    return isThemeMode(stored) ? stored : 'system';
  });

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    storage.set(STORAGE_KEY, nextMode);
  }, []);

  const scheme: ColorScheme =
    mode === 'system' ? (deviceScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = scheme === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, scheme, isDark, colors, setMode }),
    [mode, scheme, isDark, colors, setMode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
