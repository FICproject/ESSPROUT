export const colors = {
  primary: '#079B55',
  primaryDark: '#056B3C',
  primaryLight: '#E6F5ED',
  background: '#FFFFFF',
  backgroundSecondary: '#F7F8F6',
  text: '#151515',
  textMuted: '#5C6460',
  border: '#E2E6E3',
  danger: '#DC2626',
  warning: '#D97706',
  info: '#2563EB',
  success: '#079B55',
} as const;

export const typography = {
  fontDisplay: '"Playfair Display", "DM Serif Display", Georgia, serif',
  fontSans: '"Inter", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
} as const;

export const shadows = {
  card: '0 4px 20px rgba(21, 21, 21, 0.06)',
  floating: '0 12px 32px rgba(21, 21, 21, 0.10)',
} as const;
