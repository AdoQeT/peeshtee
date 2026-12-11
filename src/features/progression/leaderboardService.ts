import { rtdb, ref, get, query, orderByChild, limitToLast } from '../../core/firebase';
import { logger } from '../../utils/logger';
import { getUserProfile, isGuestName, isGuestProfile } from '../profile/profileManager';

export interface LeaderboardEntry {
  rank: number;
  id: string;
  friendCode: string;
  name: string;
  avatarId: string;
  avatarThumb?: string | null;
  customTitle?: string | null;
  isOwner?: boolean;
  level: number;
  xp: number;
  elo: number;
  wins: number;
  pistiCount: number;
  unoWins: number;
}

type LeaderboardCategory = 'xp' | 'elo' | 'wins' | 'pistis';

const ORDER_FIELD: Record<LeaderboardCategory, string> = {
  xp: 'xp',
  elo: 'elo',
  wins: 'stats/wins',
  pistis: 'stats/pistiCount'
};

const cachedLeaderboard: Partial<Record<LeaderboardCategory, { timestamp: number; data: LeaderboardEntry[] }>> = {};
const CACHE_DURATION_MS = 25000; // 25s cache

export async function fetchLeaderboard(
  category: 'xp' | 'elo' | 'wins' | 'pistis' = 'xp'
): Promise<LeaderboardEntry[]> {
  const now = Date.now();
  const cached = cachedLeaderboard[category];
  if (cached && now - cached.timestamp < CACHE_DURATION_MS) {
    return sortLeaderboardEntries(cached.data, category);
  }

  try {
    if (!rtdb) return getFallbackLeaderboard(category);

    const profilesQuery = query(ref(rtdb, 'profiles'), orderByChild(ORDER_FIELD[category]), limitToLast(60));
    const snap = await get(profilesQuery);

    if (snap.exists()) {
      const raw = snap.val();
      const entries: LeaderboardEntry[] = [];

      Object.keys(raw).forEach(key => {
        const p = raw[key];
        if (!p || typeof p.name !== 'string') return;

        // Gerçek kullanıcı filtreleme: Bot, test ve isimsiz misafir hesaplarını kesinlikle hariç tut
        const lowerName = p.name.toLowerCase();
        const pid = String(p.id || key).toLowerCase();
        if (
          p.isBot ||
          p.isGuest ||
          isGuestName(p.name) ||
          pid.startsWith('bot-') ||
          key.startsWith('bot-') ||
          lowerName.includes('bot') ||
          lowerName.startsWith('test')
        ) {
          return;
        }

        entries.push({
          rank: 0,
          id: p.id || key,
          friendCode: p.friendCode || key,
          name: p.name,
          avatarId: p.avatarId || 'wolf',
          avatarThumb: p.avatarThumb || undefined,
          customTitle: p.customTitle || undefined,
          isOwner: Boolean(p.isOwner),
          level: typeof p.level === 'number' ? p.level : 1,
          xp: typeof p.xp === 'number' ? p.xp : 0,
          elo: typeof p.elo === 'number' && p.elo >= 0 ? p.elo : 0,
          wins: p.stats?.wins || 0,
          pistiCount: p.stats?.pistiCount || 0,
          unoWins: p.stats?.unoWins || 0
        });
      });

      cachedLeaderboard[category] = { timestamp: now, data: entries };
      return sortLeaderboardEntries(entries, category);
    }
  } catch (err) {
    logger.warn('Failed to fetch leaderboard from RTDB:', err);
  }

  return getFallbackLeaderboard(category);
}

function sortLeaderboardEntries(
  entries: LeaderboardEntry[],
  category: 'xp' | 'elo' | 'wins' | 'pistis'
): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (category === 'elo') {
      return b.elo - a.elo || b.xp - a.xp;
    }
    if (category === 'wins') {
      return (b.wins + b.unoWins) - (a.wins + a.unoWins) || b.xp - a.xp;
    }
    if (category === 'pistis') {
      return b.pistiCount - a.pistiCount || b.xp - a.xp;
    }
    return b.xp - a.xp || b.level - a.level;
  });

  return sorted.slice(0, 25).map((entry, idx) => ({
    ...entry,
    rank: idx + 1
  }));
}

function getFallbackLeaderboard(category: 'xp' | 'elo' | 'wins' | 'pistis'): LeaderboardEntry[] {
  // Mock bot hesapları tamamen temizlendi — sadece aktif gerçek kullanıcı varsa onu göster
  const myProfile = getUserProfile();
  if (
    myProfile &&
    myProfile.name &&
    !isGuestProfile(myProfile) &&
    !myProfile.name.toLowerCase().includes('bot')
  ) {
    return sortLeaderboardEntries([
      {
        rank: 1,
        id: myProfile.id,
        friendCode: myProfile.friendCode,
        name: myProfile.name,
        avatarId: myProfile.avatarId || 'wolf',
        customTitle: myProfile.customTitle || undefined,
        isOwner: Boolean(myProfile.isOwner),
        level: myProfile.level || 1,
        xp: myProfile.xp || 0,
        elo: typeof myProfile.elo === 'number' && myProfile.elo >= 0 ? myProfile.elo : 0,
        wins: myProfile.stats?.wins || 0,
        pistiCount: myProfile.stats?.pistiCount || 0,
        unoWins: myProfile.stats?.unoWins || 0
      }
    ], category);
  }

  return [];
}
