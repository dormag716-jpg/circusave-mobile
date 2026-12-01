import React from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAuthSession } from '@/lib/auth/authContext';
import { brand, colors } from '@/lib/shared/theme';

// Same artwork the website uses (Web/public/circusave-google-play-icon-512.png).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('@/assets/images/brand-logo.png');

/**
 * Logo + wordmark, mirroring Web BrandLogo / the phone-preview wordmark:
 * logo in a rounded white tile (art scaled 1.15 and clipped), "Circu" navy +
 * "Save" teal in 800 weight, tagline underneath.
 */
export function BrandWordmark({
  size = 36,
  showTagline = true,
  style,
}: {
  size?: number;
  showTagline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation('common');
  const nameSize = Math.round(size * 0.5);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`CircuSave. ${t('brandTagline')}`}
      style={[styles.row, style]}
    >
      <View
        style={[
          styles.logoTile,
          { width: size, height: size, borderRadius: Math.round(size * 0.2) },
        ]}
      >
        <Image
          source={LOGO}
          style={{ width: size, height: size, transform: [{ scale: 1.15 }] }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </View>
      <View style={styles.textCol}>
        <Text
          style={[styles.name, { fontSize: nameSize, lineHeight: nameSize + 3 }]}
          allowFontScaling={false}
        >
          <Text style={{ color: brand.navy }}>Circu</Text>
          <Text style={{ color: brand.teal }}>Save</Text>
        </Text>
        {showTagline ? (
          <Text style={styles.tagline} numberOfLines={1}>
            {t('brandTagline')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** White top bar: wordmark on the left, signed-in first name in a warm-white pill on the right. */
export function BrandHeader({ style }: { style?: StyleProp<ViewStyle> }) {
  const { session } = useAuthSession();
  const first = session?.user.name?.trim().split(/\s+/)[0];
  return (
    <View style={[styles.bar, style]}>
      <BrandWordmark size={32} />
      {first ? (
        <View style={styles.pill}>
          <Text style={styles.pillText} numberOfLines={1}>
            {first}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  logoTile: {
    backgroundColor: brand.surface,
    overflow: 'hidden',
  },
  textCol: { flexShrink: 1 },
  name: { fontWeight: '800', letterSpacing: -0.3 },
  tagline: { color: colors.muted, fontSize: 10, lineHeight: 13, marginTop: 1 },
  pill: {
    backgroundColor: brand.warmWhite,
    borderRadius: 999,
    maxWidth: 140,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  bar: {
    alignItems: 'center',
    backgroundColor: brand.surface,
    borderBottomColor: brand.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
