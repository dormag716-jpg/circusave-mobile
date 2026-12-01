import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { brand } from '@/lib/shared/theme';

/**
 * Progress ring like the website preview: soft track, teal arc, navy % label.
 * Built from two clipped half rings so it needs no SVG dependency.
 * (Arc ends are square; the website's SVG uses round caps.)
 */
export function ProgressRing({
  percent,
  size = 60,
  stroke = 5,
  label,
  color = brand.teal,
  fontSize,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
  color?: string;
  fontSize?: number;
}) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  const half = size / 2;
  const ring = {
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: stroke,
  };
  const rightDeg = -135 + (Math.min(p, 50) / 50) * 180;
  const leftDeg = -135 + (Math.max(p - 50, 0) / 50) * 180;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: p }}
      style={{ width: size, height: size }}
    >
      <View style={[StyleSheet.absoluteFill, ring, { borderColor: brand.border }]} />
      {p > 0 ? (
        <View style={[styles.clip, { left: half, width: half, height: size }]}>
          <View
            style={[
              ring,
              {
                left: -half,
                borderColor: color,
                borderLeftColor: 'transparent',
                borderBottomColor: 'transparent',
                transform: [{ rotate: `${rightDeg}deg` }],
              },
            ]}
          />
        </View>
      ) : null}
      {p > 50 ? (
        <View style={[styles.clip, { left: 0, width: half, height: size }]}>
          <View
            style={[
              ring,
              {
                borderColor: color,
                borderTopColor: 'transparent',
                borderRightColor: 'transparent',
                transform: [{ rotate: `${leftDeg}deg` }],
              },
            ]}
          />
        </View>
      ) : null}
      <View style={styles.center} pointerEvents="none">
        <Text
          style={{ color: brand.navy, fontSize: fontSize ?? Math.round(size * 0.24), fontWeight: '800' }}
          allowFontScaling={false}
        >
          {label ?? `${p}%`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', position: 'absolute', top: 0 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
