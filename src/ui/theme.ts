import { useColorScheme } from 'react-native';

const light = {
  bg: '#EEF1F0', surface: '#FFFFFF', ink: '#18211F', muted: '#5C6966', line: '#D5DBD9',
  accent: '#0E5A5E', onAccent: '#FFFFFF', danger: '#B3261E', up: '#B3261E', down: '#1C6B3C',
  label: '#FFD92B', onLabel: '#18160A', onLabelMuted: '#544B12',
};
const dark: typeof light = {
  bg: '#111716', surface: '#1B2322', ink: '#E9EFED', muted: '#9BAAA6', line: '#313C3A',
  accent: '#7CC7C6', onAccent: '#0B2425', danger: '#FFB4AB', up: '#FFB4AB', down: '#8FD6A6',
  label: '#F4CC1F', onLabel: '#18160A', onLabelMuted: '#544B12',
};
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
export const PRICE_FONT = 'BarlowCondensed_700Bold';
