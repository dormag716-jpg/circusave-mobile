import { colors as themeColors } from '@/lib/shared/theme';

export default {
  light: {
    ...themeColors,
    tint: themeColors.primary,
    tabIconDefault: themeColors.muted,
    tabIconSelected: themeColors.primary,
  },
  dark: {
    text: '#F1F5F9',
    background: '#0B1F36',
    card: '#102E50',
    tint: '#6DD9C2',
    tabIconDefault: '#94A3B8',
    tabIconSelected: '#6DD9C2',
  },
};
