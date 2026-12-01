import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCircles } from '@/lib/api';
import type { BackendCircleSummary } from '@/lib/shared/types';
import { useAuthSession } from '@/lib/auth/authContext';
import {
  buildOpenCircleCapacity,
} from '@/lib/circles/circleCapacity';
import {
  shouldShowCreateTabLimitCard,
} from '@/lib/shared/createTabPaint';
import { useEntitlements } from '@/lib/billing/entitlementsContext';
import { circleWorkspaceHref, myCirclesHref } from '@/lib/platform/navigation';
import {
  createRequestGeneration,
  shouldReplaceFinancialStateOnError,
} from '@/lib/shared/requestGeneration';
import { CONTENT_MAX_WIDTH } from '@/lib/shared/responsive';
import { colors, radii, spacing } from '@/lib/shared/theme';
import { useLayoutMetrics } from '@/lib/shared/useLayoutMetrics';

type BenefitIcon = React.ComponentProps<typeof FontAwesome>['name'];

export default function CreateCircleGuideScreen() {
  const { t } = useTranslation('createCircle');
  const { session } = useAuthSession();
  const { planTier, entitlements } = useEntitlements();
  const token = session?.session.token;

  const [circles, setCircles] = useState<BackendCircleSummary[]>([]);
  const [hasSnapshot, setHasSnapshot] = useState(false);
  const requestGeneration = useRef(createRequestGeneration());
  const hasSnapshotRef = useRef(false);

  const load = useCallback(async () => {
    const generation = requestGeneration.current.next();
    if (!token) {
      return;
    }

    try {
      const next = await getCircles(token);
      if (!requestGeneration.current.isCurrent(generation)) {
        return;
      }
      hasSnapshotRef.current = true;
      setHasSnapshot(true);
      setCircles(next);
    } catch {
      if (!requestGeneration.current.isCurrent(generation)) {
        return;
      }
      if (shouldReplaceFinancialStateOnError(hasSnapshotRef.current)) {
        setCircles([]);
      }
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openCap = buildOpenCircleCapacity({
    circles,
    organizerRoleOrTier: planTier,
    organizerOwnedOnly: true,
    maxOpenCircles: entitlements.capabilities.maxOpenCircles,
  });
  const hasReachedLimit = shouldShowCreateTabLimitCard({
    hasSnapshot,
    atCapacity: openCap.atCapacity,
  });
  const existingId = openCap.primaryOpenCircleId;
  const existing = existingId
    ? circles.find((c) => c.id === existingId)
    : undefined;
  const existingIsSetup =
    existing &&
    ['draft', 'setup', 'forming'].includes(
      String(existing.status || '').toLowerCase(),
    );

  const layout = useLayoutMetrics();
  const compact = layout.compact;

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: layout.gutter,
            maxWidth: layout.wide ? CONTENT_MAX_WIDTH : undefined,
          },
          compact && styles.contentCompact,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, compact && styles.heroCompact]}>
          <Text style={[styles.emoji, compact && styles.emojiCompact]}>👥</Text>
          <Text style={[styles.title, compact && styles.titleCompact]}>
            {t('landing.title')}
          </Text>
          <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>
            {t('landing.subtitle')}
          </Text>
        </View>

        {hasReachedLimit ? null : (
          <View style={[styles.planNote, compact && styles.planNoteCompact]}>
            <FontAwesome name="info-circle" size={16} color={colors.primary} />
            <Text style={styles.planNoteText}>
              {t('landing.planNote')}
            </Text>
          </View>
        )}

        <View style={[styles.benefits, compact && styles.benefitsCompact]}>
          <Benefit icon="lock" text={t('landing.ledger')} />
          <Benefit icon="users" text={t('landing.trusted')} />
          <Benefit icon="calendar" text={t('landing.reminders')} />
        </View>

        {hasReachedLimit ? (
          <View style={[styles.limitCard, compact && styles.limitCardCompact]}>
            <View style={styles.limitIcon}>
              <FontAwesome name="lock" size={24} color={colors.warning} />
            </View>
            <Text style={styles.limitTitle}>
              {planTier === 'premium' ? t('landing.limitTitlePaid') : t('landing.limitTitle')}
            </Text>
            <Text style={styles.limitText}>
              {planTier === 'premium'
                ? t('landing.limitMessagePaid', { count: openCap.maxOpenCircles ?? 0 })
                : t('landing.limitMessage')}
            </Text>
            {existingId ? (
              <Pressable
                style={styles.upgradeButton}
                onPress={() => router.push(circleWorkspaceHref(existingId))}
              >
                <Text style={styles.upgradeButtonText}>
                  {existingIsSetup
                    ? t('landing.continueCircle', {
                        circleName:
                          existing?.name || t('landing.circleFallback'),
                      })
                    : t('landing.openCircle', {
                        circleName:
                          existing?.name || t('landing.circleFallback'),
                      })}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.upgradeButton}
                onPress={() => router.push(myCirclesHref)}
              >
                <Text style={styles.upgradeButtonText}>{t('landing.myCircles')}</Text>
              </Pressable>
            )}
            <Pressable
              style={styles.secondaryButton}
              onPress={() => router.push('/subscription')}
            >
              <Text style={styles.secondaryButtonText}>{t('landing.premium')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                compact && styles.primaryButtonCompact,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/create-circle/setup')}
              accessibilityRole="button"
              accessibilityLabel={t('landing.createAccessibility')}
            >
              <Text style={styles.primaryButtonText}>{t('landing.create')}</Text>
            </Pressable>

            <Text style={styles.note}>
              {t('landing.note')}
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Benefit({ icon, text }: { icon: BenefitIcon; text: string }) {
  const compact = useLayoutMetrics().compact;
  return (
    <View style={[styles.benefitRow, compact && styles.benefitRowCompact]}>
      <View style={[styles.benefitIcon, compact && styles.benefitIconCompact]}>
        <FontAwesome name={icon} size={compact ? 18 : 22} color={colors.primary} />
      </View>
      <Text style={[styles.benefitText, compact && styles.benefitTextCompact]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Compact (short or narrow) windows: trim the decorative hero and gaps.
  contentCompact: { paddingBottom: 80, paddingTop: 12 },
  heroCompact: { marginBottom: 12 },
  emojiCompact: { fontSize: 40, marginBottom: 6 },
  titleCompact: { fontSize: 26 },
  subtitleCompact: { fontSize: 15, lineHeight: 22, marginTop: 6 },
  planNoteCompact: { marginBottom: 14, padding: 12 },
  benefitsCompact: { gap: 10, marginBottom: 14 },
  benefitRowCompact: { gap: 12 },
  benefitIconCompact: { borderRadius: 18, height: 40, width: 40 },
  benefitTextCompact: { fontSize: 15 },
  primaryButtonCompact: { minHeight: 52 },
  limitCardCompact: { padding: 16 },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    alignSelf: 'center',
    paddingBottom: 100,
    paddingTop: 24,
    width: '100%',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    color: colors.textStrong,
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 26,
    marginTop: 12,
    textAlign: 'center',
  },
  planNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    padding: 14,
    marginBottom: 28,
  },
  planNoteText: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  planNoteStrong: {
    fontWeight: '800',
  },
  benefits: {
    gap: 16,
    marginBottom: 20,
  },
  benefitRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
  },
  benefitIcon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 22,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  benefitText: {
    color: colors.text,
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    justifyContent: 'center',
    marginBottom: 16,
    minHeight: 62,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: colors.onColor,
    fontSize: 18,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  note: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
  },
  limitCard: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    padding: spacing.card,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.warning,
  },
  limitIcon: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  limitTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textStrong,
    marginBottom: 8,
  },
  limitText: {
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  upgradeButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  upgradeButtonText: {
    color: colors.onColor,
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryButton: {
    paddingVertical: 12,
    width: '100%',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '800',
  },
});
