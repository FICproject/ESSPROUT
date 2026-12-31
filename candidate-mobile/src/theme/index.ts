import { colors as tokenColors } from '@essprout/design-tokens';

export const colors = {
  ...tokenColors,
  surface: '#FFFFFF',
  surfaceMuted: '#F3F5F4',
  white: '#FFFFFF',
  black: '#111827',
  overlay: 'rgba(17, 24, 39, 0.45)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: '#151515',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
};
