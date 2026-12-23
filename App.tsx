/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { useMemo, useRef } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer, type NavigationContainerRef, Theme as NavigationTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { RootTabParamList } from './src/navigation/type';
import LocalStack from './src/navigation/LocalStack';
import YouTubeScreen from './src/screens/YouTubeScreen';
import SpotifyScreen from './src/screens/SpotifyScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { AudioLibraryProvider } from './src/context/AudioLibraryContext';
import { MixesProvider } from './src/context/MixesContext';
import { PlaybackProvider } from './src/context/PlaybackContext';
import MiniPlayer from './src/components/MiniPlayer';

const Tab = createBottomTabNavigator<RootTabParamList>();

const TAB_ICONS: Record<
  keyof RootTabParamList,
  { focused: string; unfocused: string }
> = {
  Local: { focused: 'library', unfocused: 'library-outline' },
  YouTube: { focused: 'logo-youtube', unfocused: 'logo-youtube' },
  Spotify: { focused: 'musical-notes', unfocused: 'musical-notes-outline' },
  Settings: { focused: 'settings', unfocused: 'settings-outline' },
};

type TabBarIconProps = {
  focused: boolean;
  color: string;
  size: number;
};

function renderTabBarIcon(routeName: keyof RootTabParamList) {
  const icons = TAB_ICONS[routeName];

  return function TabBarIcon({ focused, color, size }: TabBarIconProps) {
    return (
      <Ionicons
        name={focused ? icons.focused : icons.unfocused}
        size={size}
        color={color}
      />
    );
  };
}

function AppNavigations() {
  const { colors, isDark } = useTheme();
  const navigationRef = useRef<NavigationContainerRef<RootTabParamList> | null>(
    null,
  );

  const navigationTheme = useMemo<NavigationTheme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;

    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    };
  }, [colors, isDark]);

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: renderTabBarIcon(route.name),
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarIconSize: 18,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopWidth: 0,
            borderRadius: 100,
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
            marginHorizontal: 8,
            marginBottom: 10,
            elevation: 2,
            shadowColor: colors.shadow,
            shadowOpacity: 0.12,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
          },
        })}
      >
        <Tab.Screen name="Local" component={LocalStack} />
        <Tab.Screen name="YouTube" component={YouTubeScreen} />
        <Tab.Screen name="Spotify" component={SpotifyScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
      <MiniPlayer navigationRef={navigationRef} />
    </NavigationContainer>
  );
}

function AppContent() {
  const { colors, isDark } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AppNavigations />
    </View>
  );
}

function App() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <ThemeProvider>
        <SafeAreaProvider>
          <AudioLibraryProvider>
            <MixesProvider>
              <PlaybackProvider>
                <AppContent />
              </PlaybackProvider>
            </MixesProvider>
          </AudioLibraryProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;
