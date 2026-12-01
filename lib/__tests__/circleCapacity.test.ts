import {
  FREE_MAX_PARTICIPATING_HANDS,
  PREMIUM_MAX_PARTICIPATING_HANDS,
  buildRosterCapacity,
  canAddParticipatingHands,
  capacityExceededMessage,
  maxParticipatingHandsForRole,
  normalizePlanTier,
} from '../circles/circleCapacity';

describe('circleCapacity', () => {
  test('free and premium limits', () => {
    expect(maxParticipatingHandsForRole('user')).toBe(FREE_MAX_PARTICIPATING_HANDS);
    expect(maxParticipatingHandsForRole('premium')).toBe(
      PREMIUM_MAX_PARTICIPATING_HANDS,
    );
    expect(normalizePlanTier('Premium Organizer')).toBe('premium');
  });

  test('counts only participating hands', () => {
    const capacity = buildRosterCapacity({
      organizerRoleOrTier: 'free',
      members: [
        { isParticipating: true },
        { isParticipating: true },
        { isParticipating: false },
      ],
    });
    expect(capacity.usedHands).toBe(2);
    expect(capacity.maxHands).toBe(20);
    expect(capacity.remainingHands).toBe(18);
  });

  test('free at capacity blocks further hands', () => {
    const members = Array.from({ length: 20 }, () => ({ isParticipating: true }));
    const capacity = buildRosterCapacity({
      organizerRoleOrTier: 'basic',
      members,
      pendingNewHands: 1,
    });
    expect(capacity.atCapacity).toBe(true);
    expect(capacity.wouldExceed).toBe(true);
    expect(canAddParticipatingHands(capacity, 1)).toBe(false);
    expect(capacityExceededMessage(capacity)).toMatch(/Free circles are limited to 20/i);
    expect(capacityExceededMessage(capacity)).toContain('Organizer Pro');
    expect(capacityExceededMessage(capacity)).not.toMatch(/Upgrade to Premium/i);
  });

  test('premium allows up to 50', () => {
    const members = Array.from({ length: 40 }, () => ({ isParticipating: true }));
    const capacity = buildRosterCapacity({
      organizerRoleOrTier: 'premium',
      members,
      pendingNewHands: 10,
    });
    expect(capacity.maxHands).toBe(50);
    expect(capacity.wouldExceed).toBe(false);
    expect(canAddParticipatingHands(capacity, 10)).toBe(true);
  });

  test('backend snapshot is preferred when present', () => {
    const capacity = buildRosterCapacity({
      organizerRoleOrTier: 'free',
      members: [{ isParticipating: true }],
      backendCapacity: {
        tier: 'premium',
        maxHands: 50,
        usedHands: 12,
      },
    });
    expect(capacity.tier).toBe('premium');
    expect(capacity.maxHands).toBe(50);
    expect(capacity.usedHands).toBe(12);
    expect(capacity.remainingHands).toBe(38);
  });

  test('free open-circle limit is one setup or active', () => {
    const { buildOpenCircleCapacity, openCircleLimitMessage } = require('../circles/circleCapacity');
    const atCap = buildOpenCircleCapacity({
      organizerRoleOrTier: 'free',
      circles: [
        { id: 'c1', status: 'draft', userRole: 'organizer' },
        { id: 'c2', status: 'active', userRole: 'member' },
      ],
    });
    expect(atCap.usedOpenCircles).toBe(1);
    expect(atCap.atCapacity).toBe(true);
    expect(openCircleLimitMessage(atCap)).toMatch(/1 open circle/i);
    expect(openCircleLimitMessage(atCap)).toContain('Organizer Pro');
    expect(openCircleLimitMessage(atCap)).not.toMatch(/Upgrade to Premium/i);

    const premium = buildOpenCircleCapacity({
      organizerRoleOrTier: 'premium',
      circles: [
        { id: 'c1', status: 'draft', userRole: 'organizer' },
        { id: 'c2', status: 'active', userRole: 'organizer' },
      ],
    });
    expect(premium.unlimited).toBe(true);
    expect(premium.atCapacity).toBe(false);
    expect(openCircleLimitMessage(premium)).toContain('Organizer Pro');
    expect(openCircleLimitMessage(premium)).not.toMatch(/Premium organizers/i);
  });

  test('backend open-circle limit wins over the tier guess (Organizer Pro runs 2)', () => {
    const { buildOpenCircleCapacity } = require('../circles/circleCapacity');
    const circles = [
      { id: 'c1', status: 'draft', userRole: 'organizer' },
      { id: 'c2', status: 'active', userRole: 'organizer' },
    ];
    const organizerPro = buildOpenCircleCapacity({
      organizerRoleOrTier: 'premium',
      maxOpenCircles: 2,
      circles,
    });
    expect(organizerPro.maxOpenCircles).toBe(2);
    expect(organizerPro.atCapacity).toBe(true);
    expect(organizerPro.unlimited).toBe(false);
    const oneOpen = buildOpenCircleCapacity({
      organizerRoleOrTier: 'premium',
      maxOpenCircles: 2,
      circles: circles.slice(0, 1),
    });
    expect(oneOpen.atCapacity).toBe(false);
    expect(oneOpen.remainingOpenCircles).toBe(1);
    const legacy = buildOpenCircleCapacity({
      organizerRoleOrTier: 'premium',
      maxOpenCircles: null,
      circles,
    });
    expect(legacy.unlimited).toBe(true);
    expect(legacy.atCapacity).toBe(false);
  });
});
