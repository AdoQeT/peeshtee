export type Bucket = 'pisti_2' | 'pisti_4' | 'uno_2' | 'uno_4';

export interface PublicRoomRecord {
  code: string;
  hostUid: string;
  hostInstanceId?: string;
  hostName: string;
  size: 2 | 4;
  filled: number;
  elo?: number;
  createdAt: number;
  lastSeen: number;
}

export interface PickRoomOptions {
  now: number;
  excludeCodes: Set<string>;
  selfUid: string;
  selfInstanceId?: string;
  myElo?: number;
  elapsedMs: number;
}

export const FRESHNESS_MS = 25_000;

export function makeBucket(game: 'pisti' | 'uno', size: 2 | 4): Bucket {
  return `${game}_${size}` as Bucket;
}

export function isFresh(room: Pick<PublicRoomRecord, 'lastSeen'>, now: number): boolean {
  return typeof room.lastSeen === 'number' && now - room.lastSeen < FRESHNESS_MS;
}

export function eloWindow(elapsedMs: number): number {
  const safe = Math.max(0, elapsedMs);
  if (safe >= 20_000) return Infinity;
  const step = Math.floor(safe / 5_000);
  const windows = [80, 160, 280, 450];
  return windows[step] ?? Infinity;
}

export function pickRoom(
  rooms: PublicRoomRecord[],
  opts: PickRoomOptions
): PublicRoomRecord | null {
  const win = eloWindow(opts.elapsedMs);
  const candidates = rooms.filter((r) => {
    if (!isFresh(r, opts.now)) return false;
    if (opts.excludeCodes.has(r.code)) return false;
    const isSelf =
      r.hostInstanceId && opts.selfInstanceId
        ? r.hostInstanceId === opts.selfInstanceId
        : r.hostUid === opts.selfUid;
    if (isSelf) return false;
    if (r.filled >= r.size) return false;
    if (
      Number.isFinite(win) &&
      typeof opts.myElo === 'number' &&
      typeof r.elo === 'number' &&
      Math.abs(r.elo - opts.myElo) > win
    ) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
  });

  return candidates[0];
}

export function shouldMergeInto(
  mine: Pick<PublicRoomRecord, 'code' | 'createdAt' | 'filled'>,
  other: Pick<PublicRoomRecord, 'code' | 'createdAt' | 'filled' | 'size'>
): boolean {
  if (mine.filled !== 1) return false;
  if (other.filled >= other.size) return false;
  if (mine.code === other.code) return false;
  if (other.createdAt !== mine.createdAt) {
    return other.createdAt < mine.createdAt;
  }
  return other.code < mine.code;
}
