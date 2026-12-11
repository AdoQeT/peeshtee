export interface SeasonBadge {
  seasonId: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';
  badge: string;
  peakDp: number;
}

export const FIRST_WIN_BONUS_DP = 15;
export const FIRST_WIN_BONUS_XP = 60;

export function getCurrentSeasonId(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimFirstWinBonus(
  lastFirstWinDate: string | undefined,
  now: Date = new Date()
): boolean {
  return lastFirstWinDate !== getTodayDateKey(now);
}

export function getTierForDp(dp: number): {
  tier: SeasonBadge['tier'];
  badge: string;
} {
  if (dp >= 850) return { tier: 'Diamond', badge: '💎' };
  if (dp >= 500) return { tier: 'Platinum', badge: '💠' };
  if (dp >= 250) return { tier: 'Gold', badge: '🥇' };
  if (dp >= 100) return { tier: 'Silver', badge: '🥈' };
  return { tier: 'Bronze', badge: '🥉' };
}

/**
 * Pure monthly season rollover:
 * - If profile belongs to an older season, grants a permanent badge for Silver+ tiers
 *   and performs a 50% soft DP reset for the new season.
 */
export function computeSeasonRollover(
  current: {
    seasonId?: string;
    elo?: number;
    seasonBadges?: SeasonBadge[];
  },
  now: Date = new Date()
): {
  changed: boolean;
  seasonId: string;
  elo: number;
  seasonBadges: SeasonBadge[];
} {
  const activeSeason = getCurrentSeasonId(now);
  const existingBadges = Array.isArray(current.seasonBadges) ? [...current.seasonBadges] : [];
  const currentDp = typeof current.elo === 'number' && current.elo >= 0 ? current.elo : 0;

  if (!current.seasonId) {
    return {
      changed: true,
      seasonId: activeSeason,
      elo: currentDp,
      seasonBadges: existingBadges
    };
  }

  if (current.seasonId === activeSeason) {
    return {
      changed: false,
      seasonId: activeSeason,
      elo: currentDp,
      seasonBadges: existingBadges
    };
  }

  // Season changed! Award permanent badge if player reached Silver+ (100+ DP)
  const { tier, badge } = getTierForDp(currentDp);
  if (currentDp >= 100 && !existingBadges.some((b) => b.seasonId === current.seasonId)) {
    existingBadges.unshift({
      seasonId: current.seasonId,
      tier,
      badge,
      peakDp: currentDp
    });
  }

  return {
    changed: true,
    seasonId: activeSeason,
    elo: Math.floor(currentDp * 0.5),
    seasonBadges: existingBadges.slice(0, 12)
  };
}
