import { logger } from '../../utils/logger';
import { auth, rtdb, ref, set, get, remove, ensureFirebaseAuth, cleanForRtdb } from '../../core/firebase';
import { deleteUser, signInAnonymously } from 'firebase/auth';
import {
  SeasonBadge,
  FIRST_WIN_BONUS_DP,
  FIRST_WIN_BONUS_XP,
  getCurrentSeasonId,
  getTodayDateKey,
  canClaimFirstWinBonus,
  computeSeasonRollover
} from '../progression/seasonManager';
export type { SeasonBadge };

export interface AvatarPreset {
  id: string;
  name: string;
  title: string;
  gradient: string;
  borderColor: string;
  iconBg: string;
  emoji: string;
  description: string;
}

export const PRESET_AVATARS: AvatarPreset[] = [
  {
    id: 'wolf',
    name: 'Bozkurt',
    title: 'Gecenin Avcısı',
    gradient: 'from-slate-700 via-slate-800 to-zinc-950',
    borderColor: 'border-slate-400',
    iconBg: 'bg-slate-700/60',
    emoji: '🐺',
    description: 'Sessiz ve ölümcül, piştileri affetmez.'
  },
  {
    id: 'lion',
    name: 'Aslan Kral',
    title: 'Masa Hükümdarı',
    gradient: 'from-amber-600 via-yellow-700 to-amber-950',
    borderColor: 'border-amber-400',
    iconBg: 'bg-amber-600/60',
    emoji: '🦁',
    description: 'Kazanmak onun doğasında var.'
  },
  {
    id: 'eagle',
    name: 'Gök Şahin',
    title: 'Kartal Bakışlı',
    gradient: 'from-cyan-700 via-blue-800 to-slate-950',
    borderColor: 'border-cyan-400',
    iconBg: 'bg-cyan-700/60',
    emoji: '🦅',
    description: 'Masadaki her kartı hafızasında tutar.'
  },
  {
    id: 'cyber_samurai',
    name: 'Siber Samuray',
    title: 'Neo Tokyo Efendisi',
    gradient: 'from-pink-600 via-purple-800 to-slate-950',
    borderColor: 'border-pink-400',
    iconBg: 'bg-pink-600/60',
    emoji: '⚔️',
    description: 'Işık hızında kart oynar, asla tereddüt etmez.'
  },
  {
    id: 'dayi',
    name: 'Kıraathane Dayısı',
    title: 'Batak & Pişti Pirî',
    gradient: 'from-amber-800 via-stone-800 to-stone-950',
    borderColor: 'border-amber-500',
    iconBg: 'bg-amber-800/60',
    emoji: '🧔',
    description: 'Çayı demli, eli kuvvetli kıraathane ustası.'
  },
  {
    id: 'muhtar',
    name: 'Köy Muhtarı',
    title: 'Mahalle Reisi',
    gradient: 'from-emerald-700 via-teal-800 to-zinc-950',
    borderColor: 'border-emerald-400',
    iconBg: 'bg-emerald-700/60',
    emoji: '👴',
    description: 'Köyün mührü de piştisi de onda!'
  },
  {
    id: 'queen',
    name: 'Maça Kızı',
    title: 'Kraliyet Asili',
    gradient: 'from-purple-700 via-fuchsia-900 to-slate-950',
    borderColor: 'border-fuchsia-400',
    iconBg: 'bg-purple-700/60',
    emoji: '👑',
    description: 'Zarif stratejilerle rakiplerini alt eder.'
  },
  {
    id: 'pirate',
    name: 'Korsan Kaptan',
    title: 'Yedi Denizler Haydutu',
    gradient: 'from-red-800 via-rose-950 to-stone-950',
    borderColor: 'border-red-400',
    iconBg: 'bg-red-800/60',
    emoji: '🏴‍☠️',
    description: 'Masadaki bütün puanları yağmalar.'
  },
  {
    id: 'wizard',
    name: 'Gizemli Büyücü',
    title: 'Kart İllüzyonisti',
    gradient: 'from-indigo-700 via-violet-900 to-slate-950',
    borderColor: 'border-indigo-400',
    iconBg: 'bg-indigo-700/60',
    emoji: '🧙‍♂️',
    description: 'Hangi kartın geleceğini önceden hisseder.'
  },
  {
    id: 'ninja',
    name: 'Gölge Ninja',
    title: 'Karanlık El',
    gradient: 'from-zinc-700 via-stone-850 to-black',
    borderColor: 'border-zinc-400',
    iconBg: 'bg-zinc-700/60',
    emoji: '🥷',
    description: 'Hissedilmeden masayı süpürür.'
  },
  {
    id: 'detective',
    name: 'Başkomiser',
    title: 'İpucu Uzmanı',
    gradient: 'from-blue-800 via-slate-900 to-stone-950',
    borderColor: 'border-blue-400',
    iconBg: 'bg-blue-800/60',
    emoji: '🕵️',
    description: 'Rakibin elindeki son kartı bile tespit eder.'
  },
  {
    id: 'cyborg',
    name: 'Sibernetik AI',
    title: 'Kuantum İşlemci',
    gradient: 'from-teal-600 via-cyan-800 to-slate-950',
    borderColor: 'border-teal-400',
    iconBg: 'bg-teal-600/60',
    emoji: '🤖',
    description: '%99.8 olasılıkla en doğru kartı seçer.'
  },
  {
    id: 'dragon',
    name: 'Ateş Ejderi',
    title: 'Alevlerin Efendisi',
    gradient: 'from-orange-600 via-red-800 to-stone-950',
    borderColor: 'border-orange-400',
    iconBg: 'bg-orange-600/60',
    emoji: '🐉',
    description: 'Masaya her vuruşunda yeri göğü titretir.'
  },
  {
    id: 'cat',
    name: 'Şans Kedisi',
    title: 'Maneki Neko',
    gradient: 'from-pink-500 via-rose-700 to-purple-950',
    borderColor: 'border-pink-300',
    iconBg: 'bg-pink-500/60',
    emoji: '🐱',
    description: 'Tüylü patisiyle daima karo 10 çeker.'
  },
  {
    id: 'bull',
    name: 'Boğa Güreşçisi',
    title: 'Durdurulamaz Güç',
    gradient: 'from-amber-700 via-orange-900 to-stone-950',
    borderColor: 'border-amber-400',
    iconBg: 'bg-amber-700/60',
    emoji: '🐂',
    description: 'Rakiplerinin üstüne korkusuzca yürür.'
  },
  {
    id: 'joker',
    name: 'Deli Joker',
    title: 'Kaos Mimarı',
    gradient: 'from-violet-700 via-fuchsia-900 to-zinc-950',
    borderColor: 'border-fuchsia-400',
    iconBg: 'bg-violet-700/60',
    emoji: '🃏',
    description: 'Tahmin edilemez hamlelerle oyunu karıştırır.'
  }
];

export interface FriendContact {
  id: string;
  friendCode?: string;
  name: string;
  avatarId: string;
  customAvatarDataUrl?: string;
  customTitle?: string;
  roomCode?: string;
  lastPlayedAt: number;
}

export interface MatchRecord {
  id: string;
  gameType: 'pisti' | 'uno';
  result: 'win' | 'loss' | 'abort';
  score: number;
  dpDelta?: number;
  firstWinBonus?: boolean;
  opponentName: string;
  pistiCount?: number;
  doublePistiCount?: number;
  date: number; // timestamp
}

export interface DailyTask {
  id: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  current: number;
  rewardXp: number;
  claimed: boolean;
}

export type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';

export interface RankTierInfo {
  tier: RankTier;
  nameTr: string;
  nameEn: string;
  badge: string;
  colorClass: string;
  minElo: number;
  nextTierMinElo: number | null;
}

export function getRankTierInfo(dp: number = 0): RankTierInfo {
  if (dp >= 850) {
    return {
      tier: 'Diamond',
      nameTr: 'Elmas Ligi',
      nameEn: 'Diamond League',
      badge: '💎',
      colorClass: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15',
      minElo: 850,
      nextTierMinElo: null
    };
  }
  if (dp >= 500) {
    return {
      tier: 'Platinum',
      nameTr: 'Platin Ligi',
      nameEn: 'Platinum League',
      badge: '💠',
      colorClass: 'text-teal-300 border-teal-400/50 bg-teal-500/15',
      minElo: 500,
      nextTierMinElo: 850
    };
  }
  if (dp >= 250) {
    return {
      tier: 'Gold',
      nameTr: 'Altın Ligi',
      nameEn: 'Gold League',
      badge: '🥇',
      colorClass: 'text-amber-300 border-amber-400/50 bg-amber-500/15',
      minElo: 250,
      nextTierMinElo: 500
    };
  }
  if (dp >= 100) {
    return {
      tier: 'Silver',
      nameTr: 'Gümüş Ligi',
      nameEn: 'Silver League',
      badge: '🥈',
      colorClass: 'text-slate-200 border-slate-300/50 bg-slate-400/15',
      minElo: 100,
      nextTierMinElo: 250
    };
  }
  return {
    tier: 'Bronze',
    nameTr: 'Bronz Ligi',
    nameEn: 'Bronze League',
    badge: '🥉',
    colorClass: 'text-orange-300 border-orange-400/50 bg-orange-500/15',
    minElo: 0,
    nextTierMinElo: 100
  };
}

export interface UserProfile {
  id: string;
  friendCode: string; // 6-digit unique human-readable ID (e.g. "482910")
  name: string;
  isGuest?: boolean; // Unnamed / default guest account (excluded from Firebase profiles & leaderboard)
  avatarId: string;
  customAvatarDataUrl?: string; // Base64 uploaded custom profile picture
  customTitle?: string;
  isOwner?: boolean; // Creator & Owner VIP badge and golden crown
  xp?: number;
  level?: number;
  elo?: number; // Ranked DP rating (starts at 0)
  seasonId?: string;
  seasonBadges?: SeasonBadge[];
  lastFirstWinDate?: string;
  unlockedAchievements?: string[];
  matchHistory?: MatchRecord[];
  dailyTasks?: {
    lastResetDate: string; // YYYY-MM-DD
    tasks: DailyTask[];
  };
  incomingFriendRequests?: FriendContact[];
  friends?: FriendContact[];
  stats: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    pistiCount: number;
    doublePistiCount: number;
    highestScore: number;
    unoMatchesPlayed: number;
    unoWins: number;
    highestUnoScore?: number;
    currentStreak?: number;
    bestWinStreak?: number;
    recordPistiCount?: number;
  };
}

const STORAGE_KEY = 'deckly_user_profile_v3';
const OWNER_VERIFIED_UID_KEY = 'deckly_verified_admin_uid_v3';

/**
 * Checks whether the current device session has a verified developer token.
 */
export function isDeviceOwnerVerified(): boolean {
  try {
    const verifiedUid = localStorage.getItem(OWNER_VERIFIED_UID_KEY);
    return Boolean(verifiedUid && verifiedUid.length > 0);
  } catch {
    return false;
  }
}

/**
 * Verifies developer/owner status. The only source of truth is the server-managed
 * `admins/{uid}` node, which clients can read for themselves but never write.
 */
export async function grantOwnerAccess(): Promise<boolean> {
  try {
    const authUser = await ensureFirebaseAuth();
    if (!authUser) return false;
    const snap = await get(ref(rtdb, `admins/${authUser.uid}`));
    if (snap.val() !== true) {
      localStorage.removeItem(OWNER_VERIFIED_UID_KEY);
      return false;
    }
    localStorage.setItem(OWNER_VERIFIED_UID_KEY, authUser.uid);
    const profile = getUserProfile();
    profile.isOwner = true;
    profile.customTitle = '👑 Geliştirici & Kurucu';
    saveUserProfile(profile);
    return true;
  } catch (err) {
    logger.warn('Owner verification error:', err);
    return false;
  }
}

export function isDefaultPlayerName(name?: string): boolean {
  if (!name) return true;
  const n = name.trim();
  return (
    !n ||
    isGuestName(n) ||
    /^Oyuncu_\d+$/i.test(n) ||
    n === 'Oyuncu (Sen)' ||
    n === 'Usta Oyuncu' ||
    n === 'İsimsiz Oyuncu'
  );
}

export function isOwnerUser(profile?: { name?: string; isOwner?: boolean } | null): boolean {
  if (!profile) return false;
  if (!isDeviceOwnerVerified()) return false;
  return Boolean(profile.isOwner);
}

export function clearAllUserData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(OWNER_VERIFIED_UID_KEY);
    localStorage.removeItem('deckly_active_match');
  } catch (err) {
    logger.warn('Failed to clear user data:', err);
  }
}

export function exportUserDataAsJson(): void {
  try {
    const profile = getUserProfile();
    const rawSettings = localStorage.getItem('deckly_settings');
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Deckly',
      profile,
      settings: rawSettings ? JSON.parse(rawSettings) : null
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deckly_verilerim_${profile.friendCode || 'oyuncu'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (err) {
    logger.warn('Failed to export user data:', err);
  }
}

export async function deleteAccountAndRemoteData(): Promise<UserProfile> {
  try {
    const profile = getUserProfile();
    const code = profile.friendCode;
    await ensureFirebaseAuth().catch(() => null);

    if (code) {
      await Promise.allSettled([
        remove(ref(rtdb, `profiles/${code}`)),
        remove(ref(rtdb, `presence/${code}`))
      ]);
      remoteProfilesCache.delete(code);
    }

    if (auth.currentUser) {
      try {
        await deleteUser(auth.currentUser);
      } catch {}
      try {
        await signInAnonymously(auth);
      } catch {}
    }
  } catch (err) {
    logger.warn('Remote account deletion warning:', err);
  }

  clearAllUserData();
  try {
    localStorage.removeItem('deckly_settings');
    localStorage.removeItem('deckly_onboarding_completed');
    sessionStorage.clear();
  } catch {}

  return getUserProfile();
}

function generateFriendCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function getAvatarPreset(avatarId: string): AvatarPreset {
  const found = PRESET_AVATARS.find(a => a.id === avatarId);
  return found || PRESET_AVATARS[0];
}

export function isGuestName(name?: string | null): boolean {
  const trimmed = (name || '').trim();
  if (!trimmed) return true;
  return /^(guest|misafir|oyuncu(_\d+)?|player(_\d+)?|oyuncu\s*\(sen\))$/i.test(trimmed);
}

export function isGuestProfile(profile?: Pick<UserProfile, 'name' | 'isGuest'> | null): boolean {
  if (!profile) return true;
  if (profile.isGuest === true) return true;
  return isGuestName(profile.name);
}

export function getUserProfile(): UserProfile {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const resetDone = localStorage.getItem('deckly_reset_v144') === '1';
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.name === 'string') {
        const friendCode =
          typeof parsed.friendCode === 'string' && parsed.friendCode.length >= 4
            ? parsed.friendCode
            : generateFriendCode();

        const isOwner = isOwnerUser(parsed);

        const profile: UserProfile = {
          id: parsed.id || `player-${Math.random().toString(36).substring(2, 9)}`,
          friendCode,
          name: parsed.name,
          isGuest: typeof parsed.isGuest === 'boolean' ? parsed.isGuest : isGuestName(parsed.name),
          avatarId: parsed.avatarId || 'wolf',
          customAvatarDataUrl: parsed.customAvatarDataUrl,
          customTitle: isOwner
            ? parsed.customTitle || '👑 Oyun Kurucusu & Yapımcı'
            : parsed.customTitle || '🃏 Kart Ustası',
          isOwner,
          friends: Array.isArray(parsed.friends) ? parsed.friends : [],
          incomingFriendRequests: Array.isArray(parsed.incomingFriendRequests)
            ? parsed.incomingFriendRequests
            : [],
          level: resetDone && typeof parsed.level === 'number' && parsed.level >= 1 ? parsed.level : 1,
          xp: resetDone && typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
          elo: resetDone && typeof parsed.elo === 'number' && parsed.elo >= 0 ? parsed.elo : 0,
          seasonId: typeof parsed.seasonId === 'string' ? parsed.seasonId : getCurrentSeasonId(),
          seasonBadges: Array.isArray(parsed.seasonBadges) ? parsed.seasonBadges : [],
          lastFirstWinDate: typeof parsed.lastFirstWinDate === 'string' ? parsed.lastFirstWinDate : undefined,
          unlockedAchievements: resetDone && Array.isArray(parsed.unlockedAchievements)
            ? parsed.unlockedAchievements
            : [],
          matchHistory: resetDone && Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
          dailyTasks: resetDone ? parsed.dailyTasks || undefined : undefined,
          stats: resetDone ? {
            matchesPlayed: parsed.stats?.matchesPlayed || 0,
            wins: parsed.stats?.wins || 0,
            losses: parsed.stats?.losses || 0,
            pistiCount: parsed.stats?.pistiCount || 0,
            doublePistiCount: parsed.stats?.doublePistiCount || 0,
            highestScore: parsed.stats?.highestScore || 0,
            unoMatchesPlayed: parsed.stats?.unoMatchesPlayed || 0,
            unoWins: parsed.stats?.unoWins || 0,
            highestUnoScore: parsed.stats?.highestUnoScore || 0,
            currentStreak: parsed.stats?.currentStreak || 0,
            bestWinStreak: parsed.stats?.bestWinStreak || 0,
            recordPistiCount: parsed.stats?.recordPistiCount || 0
          } : {
            matchesPlayed: 0,
            wins: 0,
            losses: 0,
            pistiCount: 0,
            doublePistiCount: 0,
            highestScore: 0,
            unoMatchesPlayed: 0,
            unoWins: 0,
            highestUnoScore: 0,
            currentStreak: 0,
            bestWinStreak: 0,
            recordPistiCount: 0
          }
        };

        const rollover = computeSeasonRollover(profile);
        if (rollover.changed) {
          profile.seasonId = rollover.seasonId;
          profile.elo = rollover.elo;
          profile.seasonBadges = rollover.seasonBadges;
        }

        if (!resetDone) {
          try {
            localStorage.setItem('deckly_reset_v144', '1');
          } catch {}
          saveUserProfile(profile);
        } else if (!parsed.friendCode || rollover.changed) {
          saveUserProfile(profile);
        }

        // Migrate large legacy avatar to 96x96 square thumbnail if needed
        if (
          profile.customAvatarDataUrl &&
          profile.customAvatarDataUrl.length > 30000 &&
          typeof window !== 'undefined'
        ) {
          cropAndResizeTo96(profile.customAvatarDataUrl).then((thumb) => {
            if (thumb && thumb.length < profile.customAvatarDataUrl!.length) {
              profile.customAvatarDataUrl = thumb;
              saveUserProfile(profile);
            }
          });
        }

        return profile;
      }
    }
  } catch (e) {
    logger.warn('Profile read error:', e);
  }

  // Default unnamed profile stays as Guest (not synced to Firebase or leaderboard until named)
  const randomPreset = PRESET_AVATARS[Math.floor(Math.random() * PRESET_AVATARS.length)] || PRESET_AVATARS[0];
  const defaultProfile: UserProfile = {
    id: `player-${Math.random().toString(36).substring(2, 9)}`,
    friendCode: generateFriendCode(),
    name: 'Guest',
    isGuest: true,
    avatarId: randomPreset.id,
    customTitle: randomPreset.title || '🃏 Kart Ustası',
    isOwner: false,
    friends: [],
    level: 1,
    xp: 0,
    elo: 0,
    seasonId: getCurrentSeasonId(),
    seasonBadges: [],
    unlockedAchievements: [],
    matchHistory: [],
    stats: {
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      pistiCount: 0,
      doublePistiCount: 0,
      highestScore: 0,
      unoMatchesPlayed: 0,
      unoWins: 0,
      highestUnoScore: 0,
      currentStreak: 0,
      bestWinStreak: 0,
      recordPistiCount: 0
    }
  };
  saveUserProfile(defaultProfile);
  return defaultProfile;
}

export function addOrUpdateFriend(friend: Omit<FriendContact, 'lastPlayedAt'>): UserProfile {
  const profile = getUserProfile();
  const list = profile.friends || [];
  const cleanCode = friend.friendCode?.replace(/[^0-9A-Za-z]/g, '');

  const existingIdx = list.findIndex(
    f =>
      (cleanCode && f.friendCode === cleanCode) ||
      f.id === friend.id ||
      f.name.toLowerCase() === friend.name.toLowerCase()
  );

  const entry: FriendContact = {
    ...friend,
    friendCode: cleanCode || friend.friendCode,
    lastPlayedAt: Date.now()
  };

  if (existingIdx !== -1) {
    list[existingIdx] = { ...list[existingIdx], ...entry };
  } else {
    list.unshift(entry);
  }

  profile.friends = list.slice(0, 40); // Keep up to 40 friends
  saveUserProfile(profile);
  return profile;
}

export function removeFriend(friendId: string, friendCode?: string, name?: string): UserProfile {
  const profile = getUserProfile();
  const cleanId = friendId?.trim().toLowerCase();
  const cleanCode = friendCode?.replace(/[^0-9A-Za-z]/g, '').toLowerCase();
  const cleanName = name?.trim().toLowerCase();

  profile.friends = (profile.friends || []).filter(f => {
    if (cleanId && f.id?.toLowerCase() === cleanId) return false;
    if (cleanCode && f.friendCode?.replace(/[^0-9A-Za-z]/g, '').toLowerCase() === cleanCode) return false;
    if (cleanName && f.name?.toLowerCase() === cleanName) return false;
    return true;
  });
  saveUserProfile(profile);
  return profile;
}

export const remoteProfilesCache = new Map<string, Partial<UserProfile>>();

/**
 * Helper to crop image squarely from center (object-fit: cover) and scale to 96x96 JPEG
 */
export function cropAndResizeTo96(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      // Calculate center square crop
      const size = Math.min(img.width, img.height);
      const startX = (img.width - size) / 2;
      const startY = (img.height - size) / 2;

      ctx.drawImage(img, startX, startY, size, size, 0, 0, 96, 96);
      const thumb = canvas.toDataURL('image/jpeg', 0.85);
      resolve(thumb);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function claimUniqueFriendCode(profile: UserProfile): Promise<string> {
  if (!profile.friendCode) {
    profile.friendCode = generateFriendCode();
  }
  if (isGuestProfile(profile)) return profile.friendCode;
  const user = await ensureFirebaseAuth().catch(() => null);
  if (!user) return profile.friendCode;

  // Verify whether the existing code in localStorage is already assigned to this profile
  try {
    const existingRef = ref(rtdb, `profiles/${profile.friendCode}`);
    const snap = await get(existingRef);
    if (!snap.exists()) {
      // Free slot! Claim it with syncProfileToFirebase
      await syncProfileToFirebase(profile);
      return profile.friendCode;
    }
    const val = snap.val();
    if (val && (val.id === profile.id || val.ownerUid === user.uid)) {
      // Exactly this user's profile! Keep existing friendCode permanently without re-rolling.
      await syncProfileToFirebase(profile);
      return profile.friendCode;
    }
    // If it exists but belongs to a different profile ID, then search for an unassigned code
  } catch (err) {
    logger.warn('Friend code pre-check warning:', err);
    return profile.friendCode;
  }

  // True collision with another player: pick a guaranteed unique 6-digit code
  let code = generateFriendCode();
  let attempts = 0;
  while (attempts < 10) {
    attempts++;
    try {
      const candidateRef = ref(rtdb, `profiles/${code}`);
      const snap = await get(candidateRef);
      if (!snap.exists()) {
        profile.friendCode = code;
        saveUserProfile(profile);
        await syncProfileToFirebase(profile);
        return code;
      }
    } catch (e) {
      logger.warn('Friend code claim loop warning:', e);
    }
    code = generateFriendCode();
  }
  return profile.friendCode;
}

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  return Math.max(min, Math.min(max, value || fallback));
}

export async function syncProfileToFirebase(profile: UserProfile): Promise<void> {
  if (!profile.friendCode || isGuestProfile(profile)) return;
  try {
    const user = await ensureFirebaseAuth();
    const profileRef = ref(rtdb, `profiles/${profile.friendCode}`);
    const dataToSync = {
      id: profile.id,
      ownerUid: user?.uid || null,
      friendCode: profile.friendCode,
      name: profile.name,
      avatarId: profile.avatarId,
      avatarThumb: profile.customAvatarDataUrl || null,
      customTitle: profile.customTitle || null,
      isOwner: profile.isOwner || false,
      // Clamped to the ranges database.rules.json accepts; one bad value would reject the whole write.
      level: clamp(profile.level, 1, 500, 1),
      xp: clamp(profile.xp, 0, 10_000_000, 0),
      elo: clamp(profile.elo, 0, 10_000, 0),
      seasonId: profile.seasonId || getCurrentSeasonId(),
      seasonBadges: (profile.seasonBadges || []).slice(0, 12),
      unlockedAchievements: profile.unlockedAchievements || [],
      matchHistory: (profile.matchHistory || []).slice(0, 15),
      stats: profile.stats || {},
      lastOnline: Date.now()
    };
    await set(profileRef, cleanForRtdb(dataToSync));
    remoteProfilesCache.set(profile.friendCode, dataToSync as Partial<UserProfile>);
  } catch (err) {
    // Non-blocking offline fallback
    logger.warn('Firebase profile sync warning:', err);
  }
}

export async function fetchRemoteProfile(friendCode: string): Promise<Partial<UserProfile> | null> {
  if (!friendCode) return null;
  const clean = friendCode.trim().replace(/[^0-9A-Za-z]/g, '');
  if (remoteProfilesCache.has(clean)) {
    return remoteProfilesCache.get(clean)!;
  }
  try {
    const snap = await get(ref(rtdb, `profiles/${clean}`));
    if (snap.exists()) {
      const raw = snap.val() as Partial<UserProfile> & { avatarThumb?: string };
      const data: Partial<UserProfile> = {
        ...raw,
        customAvatarDataUrl: raw.avatarThumb || raw.customAvatarDataUrl || undefined
      };
      remoteProfilesCache.set(clean, data);
      return data;
    }
  } catch (err) {
    logger.warn('Failed to fetch remote profile from Firebase:', err);
  }
  return null;
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    const normalized: UserProfile = {
      ...profile,
      isGuest: isGuestName(profile.name),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    // Asynchronously push to Firebase Realtime Database only for named non-guest accounts
    if (!normalized.isGuest) {
      syncProfileToFirebase(normalized);
    }
  } catch (e) {
    logger.warn('Profile save error:', e);
  }
}

export function calculateDpDelta(
  isWin: boolean,
  myScore: number,
  opponentScore: number | undefined,
  pistis: number,
  doublePistis: number,
  currentDp: number
): number {
  const diff = typeof opponentScore === 'number' ? Math.abs(myScore - opponentScore) : 12;
  // Diminishing-returns margin factor so close games feel tense and blowouts stay balanced
  const marginFactor = Math.min(14, Math.round(Math.sqrt(diff) * 1.4));
  const pistiBonus = Math.min(6, pistis * 2 + doublePistis * 4);
  // Subtle organic jitter (-1..+2) so identical score diffs don't yield robotic identical DP
  const jitter = Math.floor(Math.random() * 4) - 1;

  if (isWin) {
    const rankDrag = Math.min(5, Math.floor(currentDp / 250));
    const raw = 18 + marginFactor + pistiBonus - rankDrag + jitter;
    return Math.max(14, Math.min(38, raw));
  }

  // Losses are asymmetric (smaller penalty than winner's gain) and cushioned by Pişti performance
  const pistiCushion = Math.min(4, pistis + doublePistis * 2);
  const rankStakes = Math.min(4, Math.floor(currentDp / 300));
  const rawLoss = 10 + Math.round(marginFactor * 0.65) + rankStakes - pistiCushion + Math.min(1, jitter);
  return -Math.max(8, Math.min(26, rawLoss));
}

export function recordMatchStats(
  isWin: boolean,
  score: number,
  pistis: number,
  doublePistis: number,
  isUno = false,
  opponentName = 'Rakip',
  opponentScore?: number
): { xpEarned: number; dpDelta: number; newDp: number; newLevel: number; leveledUp: boolean } {
  const profile = getUserProfile();
  const existingHistory = profile.matchHistory || [];
  const now = Date.now();
  // Deduplicate rapid double-fires (e.g., gameOver + post-match MP_MATCH_ABORTED or double callbacks)
  if (existingHistory.length > 0 && now - existingHistory[0].date < 5000) {
    return {
      xpEarned: 0,
      dpDelta: 0,
      newDp: typeof profile.elo === 'number' ? profile.elo : 0,
      newLevel: profile.level || 1,
      leveledUp: false
    };
  }
  if (isUno) {
    profile.stats.unoMatchesPlayed += 1;
    if (isWin) profile.stats.unoWins += 1;
    if (score > (profile.stats.highestUnoScore || 0)) {
      profile.stats.highestUnoScore = score;
    }
  } else {
    profile.stats.matchesPlayed += 1;
    if (isWin) profile.stats.wins += 1;
    else profile.stats.losses += 1;
    profile.stats.pistiCount += pistis;
    profile.stats.doublePistiCount += doublePistis;
    if (score > profile.stats.highestScore) {
      profile.stats.highestScore = score;
    }
  }

  // Update Win Streaks & Record Piştis
  if (isWin) {
    profile.stats.currentStreak = (profile.stats.currentStreak || 0) + 1;
    if (profile.stats.currentStreak > (profile.stats.bestWinStreak || 0)) {
      profile.stats.bestWinStreak = profile.stats.currentStreak;
    }
  } else {
    profile.stats.currentStreak = 0;
  }

  const matchTotalPistis = pistis + doublePistis;
  if (matchTotalPistis > (profile.stats.recordPistiCount || 0)) {
    profile.stats.recordPistiCount = matchTotalPistis;
  }

  // Update DP (Deckly Points) starting from 0 with asymmetric score-diff scaling + daily first-win bonus
  const currentDp = typeof profile.elo === 'number' && profile.elo >= 0 ? profile.elo : 0;
  const firstWinBonus = isWin && canClaimFirstWinBonus(profile.lastFirstWinDate);
  let rawDelta = calculateDpDelta(isWin, score, opponentScore, pistis, doublePistis, currentDp);
  if (firstWinBonus) {
    rawDelta = Math.min(40, rawDelta + FIRST_WIN_BONUS_DP);
    profile.lastFirstWinDate = getTodayDateKey();
  }
  const nextDp = Math.max(0, Math.min(10_000, currentDp + rawDelta));
  const actualDpDelta = nextDp - currentDp;
  profile.elo = nextDp;

  // Calculate XP gained from match performance (tuned for parabolic level curve)
  let xp = isUno ? (isWin ? 105 : 40) : (isWin ? 115 : 45);
  xp += pistis * 20 + doublePistis * 45 + (firstWinBonus ? FIRST_WIN_BONUS_XP : 0);

  // Add Match History Record (keep up to 30)
  const historyRecord: MatchRecord = {
    id: `m_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    gameType: isUno ? 'uno' : 'pisti',
    result: isWin ? 'win' : 'loss',
    score,
    dpDelta: actualDpDelta,
    ...(firstWinBonus ? { firstWinBonus: true } : {}),
    opponentName,
    pistiCount: pistis,
    doublePistiCount: doublePistis,
    date: Date.now()
  };

  const history = profile.matchHistory || [];
  profile.matchHistory = [historyRecord, ...history].slice(0, 30);

  // Update Daily Tasks Progress
  if (!isUno && isWin) {
    updateDailyTaskProgress('pisti_win', 1, profile);
  }
  if (!isUno && (pistis > 0 || doublePistis > 0)) {
    updateDailyTaskProgress('pisti_count', pistis + doublePistis, profile);
  }
  if (isUno) {
    updateDailyTaskProgress('uno_play', 1, profile);
  }

  const xpResult = addXpToProfile(profile, xp);
  saveUserProfile(profile);

  return {
    xpEarned: xp,
    dpDelta: actualDpDelta,
    newDp: nextDp,
    newLevel: xpResult.newLevel,
    leveledUp: xpResult.leveledUp
  };
}

/**
 * Calculates current level and progress from total XP using a parabolic curve:
 * L1->2: 200 XP, L2->3: 380 XP, L3->4: 680 XP, L4->5: 1100 XP...
 */
export function calculateLevel(totalXp: number = 0): {
  level: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPercent: number;
} {
  let level = 1;
  let remainingXp = Math.max(0, totalXp);

  while (true) {
    const needed = Math.round(140 + 60 * level * level);
    if (remainingXp < needed) {
      return {
        level,
        currentLevelXp: remainingXp,
        xpForNextLevel: needed,
        progressPercent: Math.min(100, Math.round((remainingXp / needed) * 100))
      };
    }
    remainingXp -= needed;
    level++;
  }
}

export function addXpToProfile(
  profile: UserProfile,
  amount: number
): { newTotalXp: number; newLevel: number; leveledUp: boolean } {
  const currentTotal = profile.xp || 0;
  const oldLevelInfo = calculateLevel(currentTotal);

  const newTotal = currentTotal + amount;
  const newLevelInfo = calculateLevel(newTotal);

  profile.xp = newTotal;
  profile.level = newLevelInfo.level;

  return {
    newTotalXp: newTotal,
    newLevel: newLevelInfo.level,
    leveledUp: newLevelInfo.level > oldLevelInfo.level
  };
}

export function addXp(amount: number): {
  newTotalXp: number;
  newLevel: number;
  leveledUp: boolean;
} {
  const profile = getUserProfile();
  const res = addXpToProfile(profile, amount);
  saveUserProfile(profile);
  return res;
}

// Date-seeded Daily Challenges pool (rotates deterministically every calendar day)
const DAILY_CHALLENGE_POOL: Omit<DailyTask, 'current' | 'claimed'>[] = [
  {
    id: 'task_pisti_win',
    title: 'Zirveye Oyna',
    description: 'Günün en az 1 Pişti maçını kazan',
    icon: '🏆',
    target: 1,
    rewardXp: 120
  },
  {
    id: 'task_pisti_count',
    title: 'Pişti Avcısı',
    description: 'Toplam 3 adet Pişti yap',
    icon: '⚡',
    target: 3,
    rewardXp: 150
  },
  {
    id: 'task_uno_play',
    title: 'Renk Ustası',
    description: '1 adet KROMA (UNO) maçı tamamla',
    icon: '🔥',
    target: 1,
    rewardXp: 100
  },
  {
    id: 'task_pisti_win_2',
    title: 'Çifte Zafer',
    description: 'Bugün 2 Pişti maçı kazan',
    icon: '⚔️',
    target: 2,
    rewardXp: 200
  },
  {
    id: 'task_pisti_count_5',
    title: 'Keskin Nişancı',
    description: 'Masada toplam 5 Pişti veya Çift Pişti vur',
    icon: '🎯',
    target: 5,
    rewardXp: 220
  }
];

function localDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createInitialDailyTasks(dateSeedStr?: string): DailyTask[] {
  const seedStr = dateSeedStr || localDateKey();
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const winTask = hash % 2 === 0 ? DAILY_CHALLENGE_POOL[0] : DAILY_CHALLENGE_POOL[3];
  const pistiTask = (hash >> 1) % 2 === 0 ? DAILY_CHALLENGE_POOL[1] : DAILY_CHALLENGE_POOL[4];
  const unoTask = DAILY_CHALLENGE_POOL[2];

  return [winTask, pistiTask, unoTask].map(item => ({
    ...item,
    current: 0,
    claimed: false
  }));
}

export function getOrInitDailyTasks(forcedProfile?: UserProfile): DailyTask[] {
  const profile = forcedProfile || getUserProfile();
  const todayStr = localDateKey();

  if (!profile.dailyTasks || profile.dailyTasks.lastResetDate !== todayStr) {
    profile.dailyTasks = {
      lastResetDate: todayStr,
      tasks: createInitialDailyTasks(todayStr)
    };
    if (!forcedProfile) saveUserProfile(profile);
  }

  return profile.dailyTasks.tasks;
}

export function updateDailyTaskProgress(
  taskIdSuffix: 'pisti_win' | 'pisti_count' | 'uno_play',
  increment: number = 1,
  forcedProfile?: UserProfile
): { autoClaimedXp: number; leveledUp: boolean } {
  const profile = forcedProfile || getUserProfile();
  getOrInitDailyTasks(profile);

  let autoClaimedXp = 0;
  let leveledUp = false;

  if (profile.dailyTasks) {
    const fullPrefix = `task_${taskIdSuffix}`;
    profile.dailyTasks.tasks = profile.dailyTasks.tasks.map(t => {
      if ((t.id === fullPrefix || t.id.startsWith(`${fullPrefix}_`)) && !t.claimed) {
        const nextCurrent = Math.min(t.target, t.current + increment);
        const reached = nextCurrent >= t.target;
        if (reached) {
          autoClaimedXp += t.rewardXp;
          return {
            ...t,
            current: nextCurrent,
            claimed: true
          };
        }
        return {
          ...t,
          current: nextCurrent
        };
      }
      return t;
    });

    if (autoClaimedXp > 0) {
      const xpRes = addXpToProfile(profile, autoClaimedXp);
      leveledUp = xpRes.leveledUp;
    }
    if (!forcedProfile) saveUserProfile(profile);
  }

  return { autoClaimedXp, leveledUp };
}

export function checkAndAutoClaimDailyTasks(forcedProfile?: UserProfile): { claimedXp: number; leveledUp: boolean } {
  const profile = forcedProfile || getUserProfile();
  getOrInitDailyTasks(profile);
  if (!profile.dailyTasks) return { claimedXp: 0, leveledUp: false };

  let totalXp = 0;
  let hasClaimed = false;

  profile.dailyTasks.tasks = profile.dailyTasks.tasks.map(t => {
    if (t.current >= t.target && !t.claimed) {
      totalXp += t.rewardXp;
      hasClaimed = true;
      return { ...t, claimed: true };
    }
    return t;
  });

  if (hasClaimed && totalXp > 0) {
    const xpRes = addXpToProfile(profile, totalXp);
    if (!forcedProfile) saveUserProfile(profile);
    return { claimedXp: totalXp, leveledUp: xpRes.leveledUp };
  }
  return { claimedXp: 0, leveledUp: false };
}

export function claimDailyTaskReward(taskId: string): { rewardXp: number; leveledUp: boolean } | null {
  const profile = getUserProfile();
  getOrInitDailyTasks(profile);

  if (!profile.dailyTasks) return null;

  const task = profile.dailyTasks.tasks.find(t => t.id === taskId);
  if (!task || task.claimed || task.current < task.target) return null;

  task.claimed = true;
  const xpRes = addXpToProfile(profile, task.rewardXp);
  saveUserProfile(profile);

  return {
    rewardXp: task.rewardXp,
    leveledUp: xpRes.leveledUp
  };
}

// Friend Request management
export function addIncomingFriendRequest(request: FriendContact): UserProfile {
  const profile = getUserProfile();
  const list = profile.incomingFriendRequests || [];
  if (!list.some(r => r.friendCode === request.friendCode || r.id === request.id)) {
    profile.incomingFriendRequests = [request, ...list].slice(0, 20);
    saveUserProfile(profile);
  }
  return profile;
}

export function removeIncomingFriendRequest(friendCodeOrId: string): UserProfile {
  const profile = getUserProfile();
  profile.incomingFriendRequests = (profile.incomingFriendRequests || []).filter(
    r => r.friendCode !== friendCodeOrId && r.id !== friendCodeOrId
  );
  saveUserProfile(profile);
  return profile;
}

export function acceptIncomingFriendRequest(friend: FriendContact): UserProfile {
  removeIncomingFriendRequest(friend.friendCode || friend.id);
  return addOrUpdateFriend(friend);
}
