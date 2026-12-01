import Feather from '@expo/vector-icons/Feather';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  deleteAllSetupDrafts,
  deleteCircle,
  getCircles,
  getCircleDetail,
  type BackendCircleDetail,
} from '@/lib/api';
import { shouldLoadAuthenticatedScreen } from '@/lib/auth/activityAuthGate';
import { focusReloadOptions } from '@/lib/auth/authBoundary';
import { useAuthSession } from '@/lib/auth/authContext';
import { seedCircleWorkspaceCache } from '@/lib/circles/circleWorkspaceCache';
import {
  mergeRetainedCircleDetails,
  selectCircleDetailTargets,
  shouldUseSilentCirclesRefresh,
} from '@/lib/shared/circlesListPaint';
import {
  createRequestGeneration,
  shouldReplaceFinancialStateOnError,
  shouldShowBlockingLoadState,
} from '@/lib/shared/requestGeneration';
import { formatCurrency } from '@/lib/i18n/formatters';
import { buildOpenCircleCapacity } from '@/lib/circles/circleCapacity';
import { useEntitlements } from '@/lib/billing/entitlementsContext';
import { CONTENT_MAX_WIDTH } from '@/lib/shared/responsive';
import { useLayoutMetrics } from '@/lib/shared/useLayoutMetrics';
import { formatHandsPeopleMetrics } from '@/lib/circles/circleLifecycleCopy';
import { circlePeopleCount } from '@/lib/circles/circlePeopleCount';
import {
  ASSISTANT_FAB_MARGIN,
  ASSISTANT_FAB_SIZE,
} from '@/lib/assistant/assistantFab';
import {
  circleWorkspaceHref,
  completedCirclesHref,
  createCircleHref,
} from '@/lib/platform/navigation';
import { isOrganizer } from '@/lib/platform/permissions';
import { ProgressRing } from '@/components/ProgressRing';
import { colors, radii, shadows } from '@/lib/shared/theme';
import type { BackendCircleSummary } from '@/lib/shared/types';
import {
  circleLifecycleBadgeLabel,
  getCircleListLifecycle,
  getViewerPayoutPosition,
  isActiveCircleStatus,
  isClosedCircleStatus,
  isPausedCircleStatus,
  isSetupCircleStatus,
} from '@/lib/circles/circleSummary';
import { canOrganizerArchiveStartedCircle } from '@/lib/circles/circleArchive';

type ListItem =
  | { type: 'header'; id: string; title: string; count: number }
  | { type: 'circle'; id: string; circle: BackendCircleSummary };

export default function CirclesScreen() {
  const { t } = useTranslation('circles');
  const layout = useLayoutMetrics();
  const compact = layout.compact;
  const { session, status } = useAuthSession();
  const { planTier, entitlements } = useEntitlements();
  const [circles, setCircles] = useState<BackendCircleSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [howItWorksExpanded, setHowItWorksExpanded] = useState(false);
  const [purgingSetup, setPurgingSetup] = useState(false);
  const [circleDetails, setCircleDetails] = useState<
    Record<string, BackendCircleDetail>
  >({});
  const requestGeneration = useRef(createRequestGeneration());
  const hasLastKnownStateRef = useRef(false);
  const token = session?.session.token;
  const userId = session?.user?.id;

  const activeCircles = useMemo(
    () =>
      circles.filter(
        (circle) =>
          circle.status !== 'archived' &&
          isActiveCircleStatus(circle.status, circle.pot_status),
      ),
    [circles],
  );
  const setupCircles = useMemo(
    () =>
      circles.filter(
        (circle) =>
          circle.status !== 'archived' && isSetupCircleStatus(circle.status),
      ),
    [circles],
  );
  const pausedCircles = useMemo(
    () =>
      circles.filter(
        (circle) =>
          circle.status !== 'archived' && isPausedCircleStatus(circle.status),
      ),
    [circles],
  );
  const closedCircles = useMemo(
    () =>
      circles.filter(
        (circle) =>
          isClosedCircleStatus(circle.status) || circle.status === 'archived',
      ),
    [circles],
  );
  const hasAnyCircles =
    activeCircles.length > 0 ||
    setupCircles.length > 0 ||
    pausedCircles.length > 0 ||
    closedCircles.length > 0;
  const openCap = useMemo(
    () =>
      buildOpenCircleCapacity({
        circles,
        organizerRoleOrTier: planTier,
        organizerOwnedOnly: true,
        maxOpenCircles: entitlements.capabilities.maxOpenCircles,
      }),
    [circles, planTier, entitlements.capabilities.maxOpenCircles],
  );

  const listData = useMemo(() => {
    const items: ListItem[] = [];
    if (!hasAnyCircles) {
      return items;
    }

    if (setupCircles.length > 0) {
      items.push({
        type: 'header',
        id: 'header-setup',
        title: t('inSetup'),
        count: setupCircles.length,
      });
      for (const circle of setupCircles) {
        items.push({ type: 'circle', id: circle.id, circle });
      }
    }

    if (activeCircles.length > 0) {
      items.push({
        type: 'header',
        id: 'header-active',
        title: t('activeCircles'),
        count: activeCircles.length,
      });
      for (const circle of activeCircles) {
        items.push({ type: 'circle', id: circle.id, circle });
      }
    }

    // Paused / closed are never folded into Active (P0.5.3).
    if (pausedCircles.length > 0) {
      items.push({
        type: 'header',
        id: 'header-paused',
        title: t('status.paused', { defaultValue: 'Paused' }),
        count: pausedCircles.length,
      });
      for (const circle of pausedCircles) {
        items.push({ type: 'circle', id: circle.id, circle });
      }
    }

    if (closedCircles.length > 0) {
      items.push({
        type: 'header',
        id: 'header-closed',
        title: t('status.closed', { defaultValue: 'Closed' }),
        count: closedCircles.length,
      });
      for (const circle of closedCircles) {
        items.push({ type: 'circle', id: circle.id, circle });
      }
    }

    return items;
  }, [
    activeCircles,
    setupCircles,
    pausedCircles,
    closedCircles,
    hasAnyCircles,
    t,
  ]);

  const loadCircles = useCallback(
    async (options?: { silent?: boolean; revalidate?: boolean }) => {
      const generation = requestGeneration.current.next();
      const accessToken = String(token ?? '').trim();
      // Logout / unauthenticated: quiet no-op (not sessionMissing).
      if (!shouldLoadAuthenticatedScreen({ status, token: accessToken })) {
        if (requestGeneration.current.isCurrent(generation)) {
          setLoading(false);
        }
        return;
      }

      const firstPaint = !hasLastKnownStateRef.current;
      if (!options?.silent && firstPaint) {
        setLoading(true);
      }
      if (requestGeneration.current.isCurrent(generation)) {
        setError(null);
      }

      try {
        const getOptions = options?.revalidate ? { revalidate: true } : undefined;
        const summaries = await getCircles(accessToken, getOptions);
        if (!requestGeneration.current.isCurrent(generation)) {
          return;
        }

        hasLastKnownStateRef.current = true;
        setCircles(summaries);
        setLoading(false);

        const toLoad = selectCircleDetailTargets(summaries);
        const details = await Promise.all(
          toLoad.map((circle) =>
            getCircleDetail(accessToken, circle.id, getOptions).catch(() => null),
          ),
        );
        if (!requestGeneration.current.isCurrent(generation)) {
          return;
        }

        const incoming: Record<string, BackendCircleDetail> = {};
        toLoad.forEach((circle, index) => {
          const detail = details[index];
          if (detail) {
            incoming[circle.id] = detail;
            seedCircleWorkspaceCache({
              circleId: circle.id,
              detail,
            });
          }
        });
        setCircleDetails((current) =>
          mergeRetainedCircleDetails({
            current,
            incoming,
            circleIds: summaries.map((circle) => circle.id),
          }),
        );
      } catch {
        if (!requestGeneration.current.isCurrent(generation)) {
          return;
        }
        setError(t('loadError'));
        if (shouldReplaceFinancialStateOnError(hasLastKnownStateRef.current)) {
          setCircles([]);
          setCircleDetails({});
        }
      } finally {
        if (requestGeneration.current.isCurrent(generation)) {
          setLoading(false);
        }
      }
    },
    [status, t, token],
  );

  useFocusEffect(
    useCallback(() => {
      void loadCircles(focusReloadOptions(hasLastKnownStateRef.current));
    }, [loadCircles]),
  );

  const organizerSetupCircles = useMemo(
    () =>
      setupCircles.filter(
        (c) => String(c.userRole || '').toLowerCase() === 'organizer',
      ),
    [setupCircles],
  );

  function confirmPurgeAllSetup() {
    if (!token || organizerSetupCircles.length === 0 || purgingSetup) {
      return;
    }
    Alert.alert(
      t('deleteAllTitle'),
      t('deleteAllMessage', { count: organizerSetupCircles.length }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('deletePermanently'),
          style: 'destructive',
          onPress: () => void purgeAllSetup(),
        },
      ],
    );
  }

  async function purgeAllSetup() {
    if (!token) return;
    setPurgingSetup(true);
    try {
      const result = await deleteAllSetupDrafts(token);
      await loadCircles({ silent: true, revalidate: true });
      Alert.alert(
        t('setupRemovedTitle'),
        result.deletedCount > 0
          ? t('setupRemoved', { count: result.deletedCount })
          : t('nothingRemoved'),
      );
    } catch {
      Alert.alert(
        t('deleteSetupError'),
        t('tryAgain'),
      );
    } finally {
      setPurgingSetup(false);
    }
  }

  async function confirmDeleteOneSetup(circle: BackendCircleSummary) {
    if (!token) return;
    Alert.alert(
      t('archiveOneTitle'),
      t('deleteOneMessage', { circleName: circle.name }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('archive'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCircle(token, circle.id);
              await loadCircles({ silent: true, revalidate: true });
            } catch {
              Alert.alert(
                t('deleteErrorTitle'),
                t('tryAgain'),
              );
            }
          },
        },
      ],
    );
  }

  // A circle that already started: the same server call archives it (records are
  // kept, nothing is erased). The warning is stronger because other members are
  // in it and money may be moving.
  async function confirmArchiveStarted(circle: BackendCircleSummary) {
    if (!token) return;
    Alert.alert(
      t('archiveStartedTitle'),
      t('archiveStartedMessage', { circleName: circle.name }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('archive'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCircle(token, circle.id);
              await loadCircles({ silent: true, revalidate: true });
            } catch {
              Alert.alert(t('deleteErrorTitle'), t('tryAgain'));
            }
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <FlatList
        data={listData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: layout.gutter,
            maxWidth: layout.wide ? CONTENT_MAX_WIDTH : undefined,
          },
          compact && styles.contentCompact,
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={[styles.header, compact && styles.headerCompact]}>
            <View
              style={[
                styles.titleBand,
                { marginHorizontal: -layout.gutter, paddingHorizontal: layout.gutter },
              ]}
            >
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160 }}>
                <Text style={[styles.title, compact && styles.titleCompact]}>{t('myCircles')}</Text>
                <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>
                  {t('subtitle')}
                </Text>
                {!openCap.unlimited ? (
                  <Text style={styles.freePlanHint}>
                    {t('freePlan')}
                    {openCap.usedOpenCircles > 0
                      ? t('openCount', { count: openCap.usedOpenCircles })
                      : ''}
                  </Text>
                ) : null}
                {organizerSetupCircles.length > 0 ? (
                  <Pressable
                    style={styles.purgeSetupBtn}
                    onPress={confirmPurgeAllSetup}
                    disabled={purgingSetup}
                    accessibilityRole="button"
                    accessibilityLabel={t('deleteAllAccessibility')}
                  >
                    {purgingSetup ? (
                      <ActivityIndicator color={colors.danger} size="small" />
                    ) : (
                      <Text style={styles.purgeSetupBtnText}>
                        {t('deleteAllSetup', {
                          count: organizerSetupCircles.length,
                        })}
                      </Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                style={({ pressed }) => [styles.joinButton, pressed && { opacity: 0.7 }]}
                onPress={() => router.push('/join-circle')}
                accessibilityRole="button"
                accessibilityLabel={t('joinByCodeAccessibility')}
              >
                <Feather name="key" size={14} color={colors.primary} />
                <Text style={styles.joinButtonText}>{t('joinByCode')}</Text>
              </Pressable>
            </View>
            {error && hasAnyCircles ? (
              <View style={styles.inlineErrorBanner}>
                <FontAwesome name="warning" size={14} color={colors.warning} />
                <Text style={styles.inlineErrorText}>{error}</Text>
                <Pressable
                  onPress={() =>
                    void loadCircles({
                      silent: true,
                      revalidate: true,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('retryCircles')}
                >
                  <Text style={styles.inlineErrorRetry}>{t('retry')}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          shouldShowBlockingLoadState(
            loading,
            hasLastKnownStateRef.current || hasAnyCircles,
          ) ? (
            <View style={styles.centerCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.centerText}>{t('loading')}</Text>
            </View>
          ) : error ? (
            <View style={styles.centerCard}>
              <FontAwesome name="warning" size={32} color={colors.warning} />
              <Text style={styles.emptyTitle}>{t('loadErrorTitle')}</Text>
              <Text style={styles.emptySubtitle}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() =>
                  void loadCircles({
                    silent: shouldUseSilentCirclesRefresh(
                      hasLastKnownStateRef.current,
                    ),
                    revalidate: true,
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={t('retryCircles')}
              >
                <Text style={styles.retryButtonText}>{t('retry')}</Text>
              </Pressable>
            </View>
          ) : (
            <EmptyState />
          )
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{item.title}</Text>
                <Text style={styles.sectionCount}>{item.count}</Text>
              </View>
            );
          }

          return (
            <CircleCard
              circle={item.circle}
              detail={circleDetails[item.circle.id]}
              userId={userId}
              onDeleteSetup={
                isSetupCircleStatus(item.circle.status) &&
                isOrganizer(item.circle.userRole)
                  ? () => void confirmDeleteOneSetup(item.circle)
                  : undefined
              }
              onArchiveStarted={
                canOrganizerArchiveStartedCircle(
                  isOrganizer(item.circle.userRole),
                  item.circle.status,
                  item.circle.pot_status,
                )
                  ? () => void confirmArchiveStarted(item.circle)
                  : undefined
              }
            />
          );
        }}
        ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        ListFooterComponent={
          <View>
            <Pressable
              style={({ pressed }) => [
                styles.completedLink,
                pressed && styles.cardPressed,
              ]}
              onPress={() => router.push(completedCirclesHref)}
              accessibilityRole="button"
              accessibilityLabel={t('viewCompletedAccessibility')}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.completedLinkTitle}>{t('completedCircles')}</Text>
                <Text style={styles.completedLinkSubtitle}>
                  {t('completedDescription')}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.muted} />
            </Pressable>

            <View style={[styles.howItWorksContainer, compact && styles.howItWorksCompact]}>
              <Pressable
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
                onPress={() => setHowItWorksExpanded(!howItWorksExpanded)}
                accessibilityRole="button"
              >
                <Text style={[styles.howItWorksTitle, { marginBottom: 0 }]}>
                  {t('joiningTitle')}
                </Text>
                <Feather
                  name={howItWorksExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.muted}
                />
              </Pressable>

              {howItWorksExpanded ? (
                <View style={{ marginTop: 24 }}>
                  <View style={styles.stepRow}>
                    <View style={styles.stepNumber}>
                      <Text style={styles.stepNumberText}>1</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>
                        {t('joinStep1Title')}
                      </Text>
                      <Text style={styles.stepDescription}>
                        {t('joinStep1Description')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepRow}>
                    <View style={styles.stepNumber}>
                      <Text style={styles.stepNumberText}>2</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>{t('joinStep2Title')}</Text>
                      <Text style={styles.stepDescription}>
                        {t('joinStep2Description')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepRow}>
                    <View style={styles.stepNumber}>
                      <Text style={styles.stepNumberText}>3</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>{t('joinStep3Title')}</Text>
                      <Text style={styles.stepDescription}>
                        {t('joinStep3Description')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepRow}>
                    <View style={styles.stepNumber}>
                      <Text style={styles.stepNumberText}>4</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>{t('joinStep4Title')}</Text>
                      <Text style={styles.stepDescription}>
                        {t('joinStep4Description')}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        }
      />

      <Pressable
        style={({ pressed }) => [
          styles.fab,
          compact && styles.fabCompact,
          pressed && styles.fabPressed,
        ]}
        onPress={() => {
          if (openCap.atCapacity && openCap.primaryOpenCircleId) {
            router.push(circleWorkspaceHref(openCap.primaryOpenCircleId));
            return;
          }
          if (openCap.atCapacity) {
            router.push(createCircleHref);
            return;
          }
          router.push(createCircleHref);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          openCap.atCapacity
            ? t('continueOpenCircle')
            : t('createCircle')
        }
      >
        <Feather
          name={openCap.atCapacity ? 'arrow-right' : 'plus'}
          size={24}
          color={colors.onColor}
        />
      </Pressable>
    </SafeAreaView>
  );
}

function CircleCard({
  circle,
  detail,
  userId,
  onDeleteSetup,
  onArchiveStarted,
}: {
  circle: BackendCircleSummary;
  detail?: BackendCircleDetail;
  userId?: string;
  onDeleteSetup?: () => void;
  /** Set only for the organizer of a circle that already started. */
  onArchiveStarted?: () => void;
}) {
  const { t, i18n } = useTranslation('circles');
  const compact = useLayoutMetrics().compact;
  const userIsOrganizer = isOrganizer(circle.userRole);
  const isSetup = isSetupCircleStatus(circle.status);
  const lifecycle = getCircleListLifecycle(circle.status, circle.pot_status);
  const isPaused = lifecycle === 'paused';
  const isClosed = lifecycle === 'closed';
  const isLiveActive = lifecycle === 'active';
  const badgeLabel = circleLifecycleBadgeLabel(circle.status, circle.pot_status);
  const progress = circle.currentRoundProgress?.percentConfirmed ?? 0;

  const handCount =
    detail?.handCount ??
    circle.handCount ??
    detail?.participatingHandCount ??
    circle.participatingHandCount ??
    circle.memberCount;
  const peopleCount = circlePeopleCount(detail, circle);
  const totalRounds =
    detail?.totalRounds ??
    circle.totalRounds ??
    handCount;
  const viewerPosition =
    detail && userId ? getViewerPayoutPosition(detail, userId) : null;
  const peopleHandsLabel = formatHandsPeopleMetrics({
    handCount,
    uniqueMemberCount: peopleCount,
    memberCount: handCount,
  });

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        pressed && styles.cardPressed,
      ]}
      onPress={() => router.push(circleWorkspaceHref(circle.id))}
      accessibilityRole="button"
      accessibilityLabel={
        isSetup
          ? t('continueSetupFor', { circleName: circle.name })
          : t('openCircle', { circleName: circle.name })
      }
    >
      <View style={styles.cardHeader}>
        <View style={styles.circleInfo}>
          <View style={styles.circleTitleRow}>
            <Text style={[styles.circleName, compact && styles.circleNameCompact]}>
              {circle.name}
            </Text>
            {isSetup ? (
              <View style={styles.setupTag}>
                <Text style={styles.setupTagText}>{t('setup')}</Text>
              </View>
            ) : (
              <View
                style={[
                  styles.setupTag,
                  isPaused
                    ? { backgroundColor: colors.warningSoft }
                    : isClosed
                      ? { backgroundColor: colors.surfaceMuted }
                      : isLiveActive
                        ? { backgroundColor: colors.accentWash }
                        : null,
                ]}
              >
                <Text
                  style={[
                    styles.setupTagText,
                    {
                      color: isPaused
                        ? colors.warningText
                        : isClosed
                          ? colors.text
                          : isLiveActive
                            ? colors.accentText
                            : colors.primary,
                    },
                  ]}
                >
                  {t(`status.${lifecycle}`, { defaultValue: badgeLabel })}
                </Text>
              </View>
            )}
            {userIsOrganizer ? (
              <View style={styles.organizerTag}>
                <Text style={styles.organizerTagText}>{t('organizer')}</Text>
              </View>
            ) : null}
          </View>
          {isSetup ? (
            <>
              <Text style={styles.circleMeta}>
                {t(`status.${circle.status}`, { defaultValue: circle.status })} •{' '}
                {peopleHandsLabel} •{' '}
                {formatCurrency(
                  circle.contributionAmount,
                  i18n.resolvedLanguage || i18n.language,
                )}
              </Text>
              {onDeleteSetup ? (
                <Pressable
                  style={styles.cardDeleteBtn}
                  onPress={onDeleteSetup}
                  accessibilityRole="button"
                  accessibilityLabel={t('deleteSetupAccessibility', {
                    circleName: circle.name,
                  })}
                >
                  <FontAwesome name="trash-o" size={14} color={colors.danger} />
                  <Text style={styles.cardDeleteBtnText}>{t('deletePermanently')}</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.circleMeta}>
                {t(`frequency.${circle.frequency}`, {
                  defaultValue: circle.frequency,
                })}{' '}
                • {t('round', { current: circle.currentRound, total: totalRounds })}
                {isPaused || isClosed
                  ? ` • ${t(`status.${lifecycle}`, { defaultValue: badgeLabel })}`
                  : ''}
              </Text>
              {viewerPosition ? (
                <Text
                  style={{
                    color: colors.accentText,
                    fontSize: 13,
                    fontWeight: '700',
                    marginTop: 4,
                  }}
                >
                  {t('yourPosition', { position: viewerPosition })}
                </Text>
              ) : null}
              {onArchiveStarted ? (
                <Pressable
                  style={styles.cardDeleteBtn}
                  onPress={onArchiveStarted}
                  accessibilityRole="button"
                  accessibilityLabel={t('archiveStartedAccessibility', {
                    circleName: circle.name,
                  })}
                >
                  <FontAwesome name="archive" size={14} color={colors.danger} />
                  <Text style={styles.cardDeleteBtnText}>{t('archive')}</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
        {!isSetup && isLiveActive ? (
          <View style={{ alignItems: 'center', maxWidth: 96 }}>
            <ProgressRing percent={progress} size={compact ? 52 : 60} stroke={5} />
            <Text
              style={{
                color: colors.subtle,
                fontSize: 11,
                fontWeight: '600',
                marginTop: 6,
                textAlign: 'center',
              }}
            >
              {t('confirmed', {
                confirmed: circle.currentRoundProgress?.confirmedCount ?? 0,
                total: totalRounds,
              })}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.detailsRow, compact && styles.detailsRowCompact]}>
        <View style={styles.detail}>
          <Text style={styles.detailLabel}>{t('contributionLabel')}</Text>
          <Text style={styles.detailValue}>
            {formatCurrency(
              circle.contributionAmount,
              i18n.resolvedLanguage || i18n.language,
            )}
          </Text>
        </View>
        <View style={styles.detail}>
          <Text style={styles.detailLabel}>{t('members')}</Text>
          <Text style={styles.detailValue}>{peopleHandsLabel}</Text>
        </View>
      </View>

      <View style={[styles.openButton, compact && styles.openButtonCompact]}>
        <Text style={styles.openButtonText}>
          {isSetup ? t('continueSetup') : t('openCircleButton')}
        </Text>
        <Feather name="arrow-right" size={16} color={colors.onColor} />
      </View>
    </Pressable>
  );
}

function EmptyState() {
  const { t } = useTranslation('circles');
  const compact = useLayoutMetrics().compact;
  return (
    <View style={[styles.emptyState, compact && styles.emptyStateCompact]}>
      <FontAwesome name="users" size={compact ? 44 : 80} color={colors.muted} />
      <Text style={[styles.emptyTitle, compact && styles.emptyTitleCompact]}>
        {t('emptyTitle')}
      </Text>
      <Text style={[styles.emptySubtitle, compact && styles.emptySubtitleCompact]}>
        {t('emptyDescription')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleBand: {
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    borderBottomColor: colors.cardBorder,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    marginBottom: 4,
    paddingBottom: 12,
    paddingTop: 12,
  },
  joinButton: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  joinButtonText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  // Compact (short or narrow) windows: smaller type, padding and gaps so cards
  // stay readable without filling the screen.
  contentCompact: { paddingTop: 0 },
  headerCompact: { marginBottom: 12 },
  titleCompact: { fontSize: 22 },
  subtitleCompact: { fontSize: 13, lineHeight: 18 },
  howItWorksCompact: { marginTop: 12, padding: 14 },
  fabCompact: { borderRadius: 28, height: 56, width: 56 },
  cardCompact: { borderRadius: 18, padding: 14 },
  circleNameCompact: { fontSize: 18 },
  progressRingCompact: { borderRadius: 30, borderWidth: 5, height: 60, width: 60 },
  progressTextCompact: { fontSize: 16 },
  detailsRowCompact: { gap: 12, marginTop: 12 },
  openButtonCompact: { marginTop: 12, minHeight: 46 },
  emptyStateCompact: { paddingVertical: 28 },
  emptyTitleCompact: { fontSize: 20, marginTop: 14 },
  emptySubtitleCompact: { fontSize: 15, marginTop: 8 },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    alignSelf: 'center',
    // Clears the create button, which sits above the assistant button.
    paddingBottom: 120 + ASSISTANT_FAB_SIZE + ASSISTANT_FAB_MARGIN,
    paddingTop: 0,
    width: '100%',
  },
  header: {
    marginBottom: 0,
  },
  title: {
    color: colors.textStrong,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  freePlanHint: {
    color: colors.accentText,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  inlineErrorBanner: {
    alignItems: 'center',
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inlineErrorText: {
    color: colors.warningText,
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  inlineErrorRetry: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  purgeSetupBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSoft,
  },
  purgeSetupBtnText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '800',
  },
  cardDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.dangerSoft,
  },
  cardDeleteBtnText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '800',
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    marginTop: 8,
  },
  sectionTitle: {
    color: colors.textStrong,
    fontSize: 16,
    fontWeight: '800',
  },
  sectionCount: {
    color: colors.accentText,
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    ...shadows.small,
  },
  cardPressed: {
    opacity: 0.95,
    transform: [{ scale: 0.985 }],
  },
  cardHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circleInfo: {
    flex: 1,
    paddingRight: 16,
  },
  circleTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  circleName: {
    color: colors.textStrong,
    fontSize: 19,
    fontWeight: '800',
  },
  organizerTag: {
    backgroundColor: colors.goldWash,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  organizerTagText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  setupTag: {
    backgroundColor: colors.warningSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  setupTagText: {
    color: colors.warningText,
    fontSize: 11,
    fontWeight: '700',
  },
  circleMeta: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
  },
  progressRing: {
    alignItems: 'center',
    borderColor: colors.primary,
    borderRadius: 39,
    borderWidth: 7,
    height: 78,
    justifyContent: 'center',
    width: 78,
  },
  progressText: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '800',
  },
  detailsRow: {
    borderTopColor: colors.cardBorder,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 16,
    marginTop: 14,
    paddingTop: 12,
  },
  detail: {
    flex: 1,
  },
  detailLabel: {
    color: colors.subtle,
    fontSize: 12,
    fontWeight: '600',
  },
  detailValue: {
    color: colors.textStrong,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  openButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.control,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 48,
  },
  openButtonText: {
    color: colors.onColor,
    fontSize: 15,
    fontWeight: '700',
  },
  centerCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
  },
  centerText: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 12,
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryButtonText: {
    color: colors.onColor,
    fontWeight: '800',
  },
  fab: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 28,
    // The assistant button uses this same corner. Keep the create/continue
    // button one button-height above it, with a small gap.
    bottom: 24 + 68 + ASSISTANT_FAB_MARGIN,
    height: 56,
    justifyContent: 'center',
    position: 'absolute',
    right: 24,
    width: 56,
    ...shadows.medium,
  },
  fabPressed: {
    transform: [{ scale: 0.95 }],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 32,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: colors.muted,
    fontSize: 17,
    marginTop: 12,
    textAlign: 'center',
  },
  completedLink: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  completedLinkTitle: {
    color: colors.textStrong,
    fontSize: 14,
    fontWeight: '700',
  },
  completedLinkSubtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  howItWorksContainer: {
    marginTop: 12,
    backgroundColor: colors.card,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  howItWorksTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textStrong,
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  stepNumberText: {
    color: colors.accentText,
    fontSize: 12,
    fontWeight: '800',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textStrong,
  },
  stepDescription: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
    lineHeight: 20,
  },
});
