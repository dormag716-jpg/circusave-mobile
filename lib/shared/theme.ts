// Brand palette mirrors Web/src/app/brand-theme.css (the website source of truth).
export const brand = {
  navy: '#102E50',
  navyHover: '#17456E',
  teal: '#079982',
  tealDark: '#087E70',
  tealBright: '#6DD9C2',
  tealSoft: '#D6EBE5',
  tealWash: '#E1F5EE',
  gold: '#F5AA20',
  goldWash: '#F8D993',
  mintWash: '#A8E4D7',
  warmWhite: '#FBFAF6',
  surface: '#FFFFFF',
  border: '#E8ECE8',
  borderHover: '#9ACFC3',
  surfaceHover: '#F1F5F2',
  paperHover: '#EDF5F1',
};

export const colors = {
  // Navy is the primary action / heading color (buttons, selected fills).
  primary: brand.navy,
  primaryDark: brand.navy,
  primaryLight: brand.tealBright,
  primarySoft: brand.tealWash,
  primaryBorder: brand.tealSoft,
  primaryTint: 'rgba(16, 46, 80, 0.08)',
  onColor: '#FFFFFF',

  // Teal accents: links, small teal text, selected tabs, progress.
  accent: brand.teal,
  accentText: brand.tealDark,
  accentBright: brand.tealBright,
  accentWash: brand.tealWash,
  accentSoft: brand.tealSoft,
  gold: brand.gold,
  goldWash: brand.goldWash,

  // Status colors stay distinct from the teal brand: success is a true green,
  // warning amber/orange text on cream, danger red, info blue.
  success: '#16A34A',
  successLight: '#DCFCE7',
  successSoft: '#DCFCE7',
  successText: '#166534',
  successBorder: '#86EFAC',

  warning: '#F59E0B',
  warningStrong: '#D97706',
  warningSoft: '#FEF3C7',
  warningText: '#92400E',
  warningBorder: '#FCD34D',
  warningBorderMuted: 'rgba(245, 158, 11, 0.333)',

  danger: '#DC2626',
  dangerText: '#991B1B',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  info: '#2563EB',
  infoText: '#1E40AF',
  infoSoft: '#EFF6FF',
  infoBorder: '#BFDBFE',

  background: brand.warmWhite,
  card: brand.surface,
  surfaceMuted: brand.surfaceHover,
  cardBorder: brand.border,

  textStrong: brand.navy,
  text: '#1E293B',
  muted: '#475569', // slate-600, same as website body copy
  subtle: '#64748B', // slate-500
  shadow: brand.navy,

  gradientPrimary: [brand.navy, brand.navyHover] as const,

  // Sender-name colors in group chat. Each is 4.5:1 or better on surfaceMuted.
  chatSenders: [
    brand.navy,
    brand.tealDark,
    '#B45309',
    '#1D4ED8',
    '#BE185D',
    '#4D7C0F',
  ] as const,

  premiumCanvas: brand.warmWhite,
  premiumGlow: brand.goldWash,
  premiumMintGlow: brand.mintWash,
  premiumAccent: brand.tealBright,
  premiumAccentSoft: brand.tealWash,
  premiumAccentBadge: brand.tealWash,
  premiumGold: brand.gold,
};

export const radii = {
  card: 18,
  control: 12,
  pill: 999,
  modal: 24,
};

export const spacing = {
  screenX: 20,
  card: 20,
};

export const shadows = {
  small: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 3,
  },
  medium: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 6,
  },
};
