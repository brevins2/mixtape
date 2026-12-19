import type { NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { LocalStackParamList } from '../screens/LocalScreen';

export type RootTabParamList = {
  Local: NavigatorScreenParams<LocalStackParamList> | undefined;
  YouTube: undefined;
  Spotify: undefined;
  Settings: undefined;
};

export type RootTabScreenProps<T extends keyof RootTabParamList> =
  BottomTabScreenProps<RootTabParamList, T>;
