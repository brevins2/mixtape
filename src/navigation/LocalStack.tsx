import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LocalHomeScreen, { LocalStackParamList } from '../screens/LocalScreen';
import CreateEditMixScreen from '../screens/LocalStack/CreateEditMixScreen';
import MoodMixScreen from '../screens/LocalStack/MoodMixScreen';
import PhoneLibraryScreen from '../screens/LocalStack/PhoneLibraryScreen';
import NowPlayingMixScreen from '../screens/LocalStack/NowPlayingMixScreen';
import { useTheme } from '../theme/ThemeContext';

const Stack = createNativeStackNavigator<LocalStackParamList>();

export default function LocalStack() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen
        name="LocalHome"
        component={LocalHomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MoodMix"
        component={MoodMixScreen}
        options={{ title: 'Create from Mood' }}
      />
      <Stack.Screen
        name="CreateEditMix"
        component={CreateEditMixScreen}
        options={{ title: 'Edit Mix Queue' }}
      />
      <Stack.Screen
        name="PhoneLibrary"
        component={PhoneLibraryScreen}
        options={{ title: 'Phone Music' }}
      />
      <Stack.Screen
        name="NowPlayingMix"
        component={NowPlayingMixScreen}
        options={{ headerShown: false, presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}
