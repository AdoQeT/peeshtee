import {
  auth,
  rtdb,
  ref,
  set,
  get,
  remove,
  onDisconnect,
  ensureFirebaseAuth,
  cleanForRtdb,
} from '../../core/firebase';
import type { DatabaseReference } from 'firebase/database';
import { multiplayerManager } from './peerManager';
import {
  Bucket,
  PublicRoomRecord,
  isFresh,
  makeBucket,
  pickRoom,
  shouldMergeInto,
} from './matchmakerLogic';

export type MatchState =
  | { phase: 'idle' }
  | {
      phase: 'searching';
      bucket: Bucket;
      elapsed: number;
      filled: number;
      size: 2 | 4;
      roomCode?: string;
      isHost?: boolean;
    }
  | {
      phase: 'countdown';
      bucket: Bucket;
      roomCode: string;
      secondsLeft: number;
      filled: number;
      size: 2 | 4;
      isHost: boolean;
    }
  | {
      phase: 'nobody_here';
      bucket: Bucket;
      elapsed: number;
      roomCode?: string;
    }
  | { phase: 'failed'; reason: string };

export interface MatchmakerStartOptions {
  game: 'pisti' | 'uno';
  size: 2 | 4;
  playerName: string;
  playerAvatar: string;
  playerAvatarId?: string;
  playerCustomAvatarUrl?: string;
  playerCustomTitle?: string;
  playerLevel?: number;
  elo?: number;
  onMatchedRoomReady?: (info: {
    roomCode: string;
    isHost: boolean;
    game: 'pisti' | 'uno';
    size: 2 | 4;
  }) => void;
  onAutoStart?: () => void;
}

type Listener = (state: MatchState) => void;

class MatchmakerService {
  private state: MatchState = { phase: 'idle' };
  private listeners = new Set<Listener>();
  private runId = 0;
  private opts: MatchmakerStartOptions | null = null;
  private bucket: Bucket = 'pisti_2';
  private startedAt = 0;
  private roomCode = '';
  private createdAt = 0;
  private isHost = false;
  private currentFilled = 1;
  private nobodyHereDismissed = false;
  private excludeCodes = new Set<string>();
  private pubRef: DatabaseReference | null = null;

  private elapsedTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private mergeTimer: number | null = null;
  private countdownTimer: number | null = null;
  private unloadHandler: (() => void) | null = null;

  public getState(): MatchState {
    return this.state;
  }

  public onState(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: MatchState) {
    this.state = next;
    this.listeners.forEach((fn) => {
      try {
        fn(next);
      } catch {}
    });
  }

  public async start(opts: MatchmakerStartOptions): Promise<void> {
    this.cancel(false);
    const myRun = ++this.runId;
    this.opts = opts;
    this.bucket = makeBucket(opts.game, opts.size);
    this.startedAt = Date.now();
    this.roomCode = '';
    this.createdAt = 0;
    this.isHost = false;
    this.currentFilled = 1;
    this.nobodyHereDismissed = false;
    this.excludeCodes = new Set<string>();

    this.emit({
      phase: 'searching',
      bucket: this.bucket,
      elapsed: 0,
      filled: 1,
      size: opts.size,
    });

    this.attachUnloadCleanup();
    this.startElapsedTicker(myRun);

    const user = await ensureFirebaseAuth().catch(() => null);
    if (myRun !== this.runId) return;
    const selfUid = user?.uid || auth.currentUser?.uid || '';

    // Step 1: Try to find and join an existing public room (up to 5 retries)
    for (let attempt = 0; attempt < 5; attempt++) {
      if (myRun !== this.runId) return;
      const rooms = await this.fetchBucketRooms(this.bucket);
      if (myRun !== this.runId) return;

      const picked = pickRoom(rooms, {
        now: Date.now(),
        excludeCodes: this.excludeCodes,
        selfUid,
        selfInstanceId: multiplayerManager.instanceId,
        myElo: opts.elo,
        elapsedMs: Date.now() - this.startedAt,
      });

      if (!picked) break;

      const joined = await this.tryJoinPublicRoom(picked, opts, myRun);
      if (myRun !== this.runId) return;
      if (joined) return;
      this.excludeCodes.add(picked.code);
    }

    // Step 2: No suitable room found -> host a new public room
    await this.hostPublicRoom(opts, selfUid, myRun);
  }

  private async fetchBucketRooms(bucket: Bucket): Promise<PublicRoomRecord[]> {
    try {
      const snap = await get(ref(rtdb, `publicRooms/${bucket}`));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, Omit<PublicRoomRecord, 'code'>> | null;
      if (!val || typeof val !== 'object') return [];
      return Object.entries(val).map(([code, rec]) => ({
        code,
        hostUid: rec.hostUid,
        hostInstanceId: rec.hostInstanceId,
        hostName: rec.hostName,
        size: rec.size,
        filled: rec.filled,
        elo: rec.elo,
        createdAt: rec.createdAt,
        lastSeen: rec.lastSeen,
      }));
    } catch {
      return [];
    }
  }

  private async tryJoinPublicRoom(
    picked: PublicRoomRecord,
    opts: MatchmakerStartOptions,
    myRun: number
  ): Promise<boolean> {
    const res = await multiplayerManager.joinRoom(
      picked.code,
      opts.playerName,
      opts.playerAvatar,
      opts.playerAvatarId,
      opts.playerCustomAvatarUrl,
      opts.playerCustomTitle,
      opts.playerLevel,
      false,
      true
    );
    if (myRun !== this.runId) return false;
    if (!res.success) return false;

    this.roomCode = picked.code;
    this.isHost = false;
    this.currentFilled = Math.min(opts.size, picked.filled + 1);
    opts.onMatchedRoomReady?.({
      roomCode: this.roomCode,
      isHost: false,
      game: opts.game,
      size: opts.size,
    });
    if (this.currentFilled >= opts.size) {
      this.startCountdown();
    } else {
      this.emit({
        phase: 'searching',
        bucket: this.bucket,
        elapsed: Math.floor((Date.now() - this.startedAt) / 1000),
        filled: this.currentFilled,
        size: opts.size,
        roomCode: this.roomCode,
        isHost: false,
      });
    }
    return true;
  }

  private async hostPublicRoom(
    opts: MatchmakerStartOptions,
    selfUid: string,
    myRun: number
  ): Promise<void> {
    const randomCode = Math.floor(100000 + Math.random() * 900000).toString();
    const res = await multiplayerManager.hostRoom(
      randomCode,
      opts.playerName,
      opts.playerAvatar
    );
    if (myRun !== this.runId) return;
    if (!res.success || !res.roomCode) {
      this.emit({ phase: 'failed', reason: res.error || 'HOST_FAILED' });
      return;
    }

    this.roomCode = res.roomCode;
    this.isHost = true;
    this.createdAt = Date.now();
    this.currentFilled = 1;

    await this.writePublicRecord(selfUid);
    if (myRun !== this.runId) return;

    opts.onMatchedRoomReady?.({
      roomCode: this.roomCode,
      isHost: true,
      game: opts.game,
      size: opts.size,
    });

    this.emit({
      phase: 'searching',
      bucket: this.bucket,
      elapsed: Math.floor((Date.now() - this.startedAt) / 1000),
      filled: 1,
      size: opts.size,
      roomCode: this.roomCode,
      isHost: true,
    });

    this.startHeartbeat(myRun, selfUid);
    this.scheduleMergeCheck(myRun, selfUid);
  }

  private async writePublicRecord(selfUid: string): Promise<void> {
    if (!this.opts || !this.roomCode) return;
    const nodeRef = ref(rtdb, `publicRooms/${this.bucket}/${this.roomCode}`);
    this.pubRef = nodeRef;
    try {
      await set(
        nodeRef,
        cleanForRtdb({
          hostUid: selfUid || auth.currentUser?.uid || '',
          hostInstanceId: multiplayerManager.instanceId,
          hostName: (this.opts.playerName || 'Player').slice(0, 40),
          size: this.opts.size,
          filled: this.currentFilled,
          elo: this.opts.elo,
          createdAt: this.createdAt || Date.now(),
          lastSeen: Date.now(),
        })
      );
      try {
        onDisconnect(nodeRef).remove();
      } catch {}
    } catch {}
  }

  private removePublicRecord() {
    if (this.pubRef) {
      const target = this.pubRef;
      this.pubRef = null;
      remove(target).catch(() => {});
    }
  }

  private startElapsedTicker(myRun: number) {
    if (this.elapsedTimer) window.clearInterval(this.elapsedTimer);
    this.elapsedTimer = window.setInterval(() => {
      if (myRun !== this.runId || !this.opts) return;
      const elapsed = Math.floor((Date.now() - this.startedAt) / 1000);
      if (this.state.phase === 'countdown') return;

      if (
        this.opts.size === 2 &&
        this.currentFilled === 1 &&
        elapsed >= 45 &&
        !this.nobodyHereDismissed
      ) {
        this.emit({
          phase: 'nobody_here',
          bucket: this.bucket,
          elapsed,
          roomCode: this.roomCode || undefined,
        });
        return;
      }

      if (this.state.phase === 'searching') {
        this.emit({
          ...this.state,
          elapsed,
          filled: this.currentFilled,
        });
      }
    }, 1000);
  }

  private startHeartbeat(myRun: number, selfUid: string) {
    if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = window.setInterval(() => {
      if (myRun !== this.runId || !this.isHost || !this.pubRef) return;
      this.writePublicRecord(selfUid).catch(() => {});
    }, 8_000);
  }

  private scheduleMergeCheck(myRun: number, selfUid: string) {
    if (this.mergeTimer) window.clearTimeout(this.mergeTimer);
    const delay = 3_000 + Math.floor(Math.random() * 1_000);
    this.mergeTimer = window.setTimeout(async () => {
      if (myRun !== this.runId || !this.isHost || !this.opts) return;
      if (this.currentFilled !== 1) return;

      const rooms = await this.fetchBucketRooms(this.bucket);
      if (myRun !== this.runId || !this.isHost || this.currentFilled !== 1) return;

      const now = Date.now();
      const mine = {
        code: this.roomCode,
        createdAt: this.createdAt,
        filled: this.currentFilled,
      };
      const target = rooms.find(
        (r) =>
          isFresh(r, now) &&
          (r.hostInstanceId
            ? r.hostInstanceId !== multiplayerManager.instanceId
            : r.hostUid !== selfUid) &&
          !this.excludeCodes.has(r.code) &&
          shouldMergeInto(mine, r)
      );

      if (target) {
        // Merge into the older room
        this.removePublicRecord();
        if (this.heartbeatTimer) {
          window.clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        const joined = await this.tryJoinPublicRoom(target, this.opts, myRun);
        if (myRun !== this.runId) return;
        if (joined) return;

        // Failed to merge -> blacklist and re-host
        this.excludeCodes.add(target.code);
        await this.hostPublicRoom(this.opts, selfUid, myRun);
        return;
      }

      this.scheduleMergeCheck(myRun, selfUid);
    }, delay);
  }

  public updateFilled(filled: number) {
    if (!this.opts || this.state.phase === 'idle' || this.state.phase === 'failed') return;
    this.currentFilled = filled;
    const size = this.opts.size;

    if (filled >= size) {
      if (this.isHost) {
        this.removePublicRecord();
      }
      if (this.state.phase !== 'countdown') {
        this.startCountdown();
      }
    } else {
      if (this.state.phase === 'countdown') {
        if (this.countdownTimer) {
          window.clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        if (this.isHost) {
          this.writePublicRecord(auth.currentUser?.uid || '').catch(() => {});
        }
      }
      this.emit({
        phase: 'searching',
        bucket: this.bucket,
        elapsed: Math.floor((Date.now() - this.startedAt) / 1000),
        filled,
        size,
        roomCode: this.roomCode || undefined,
        isHost: this.isHost,
      });
    }
  }

  private startCountdown() {
    if (!this.opts) return;
    if (this.countdownTimer) window.clearInterval(this.countdownTimer);
    let secondsLeft = 3;
    const myRun = this.runId;
    const size = this.opts.size;

    this.emit({
      phase: 'countdown',
      bucket: this.bucket,
      roomCode: this.roomCode,
      secondsLeft,
      filled: this.currentFilled,
      size,
      isHost: this.isHost,
    });

    this.countdownTimer = window.setInterval(() => {
      if (myRun !== this.runId || !this.opts) return;
      secondsLeft -= 1;
      if (secondsLeft <= 0) {
        if (this.countdownTimer) {
          window.clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        const onAutoStart = this.opts.onAutoStart;
        const isHost = this.isHost;
        this.cleanupTimersOnly();
        if (isHost) {
          onAutoStart?.();
        }
        return;
      }
      this.emit({
        phase: 'countdown',
        bucket: this.bucket,
        roomCode: this.roomCode,
        secondsLeft,
        filled: this.currentFilled,
        size,
        isHost: this.isHost,
      });
    }, 1000);
  }

  public keepSearching() {
    if (!this.opts || this.state.phase !== 'nobody_here') return;
    this.nobodyHereDismissed = true;
    this.emit({
      phase: 'searching',
      bucket: this.bucket,
      elapsed: Math.floor((Date.now() - this.startedAt) / 1000),
      filled: this.currentFilled,
      size: this.opts.size,
      roomCode: this.roomCode || undefined,
      isHost: this.isHost,
    });
  }

  private attachUnloadCleanup() {
    if (typeof window === 'undefined') return;
    if (this.unloadHandler) {
      window.removeEventListener('beforeunload', this.unloadHandler);
    }
    this.unloadHandler = () => {
      this.removePublicRecord();
    };
    window.addEventListener('beforeunload', this.unloadHandler);
  }

  private cleanupTimersOnly() {
    if (this.elapsedTimer) {
      window.clearInterval(this.elapsedTimer);
      this.elapsedTimer = null;
    }
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.mergeTimer) {
      window.clearTimeout(this.mergeTimer);
      this.mergeTimer = null;
    }
    if (this.countdownTimer) {
      window.clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.unloadHandler && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = null;
    }
  }

  public cancel(keepConnection: boolean = false) {
    this.runId += 1;
    this.cleanupTimersOnly();
    this.removePublicRecord();
    if (!keepConnection) {
      multiplayerManager.disconnect();
    }
    this.opts = null;
    this.roomCode = '';
    this.isHost = false;
    this.emit({ phase: 'idle' });
  }
}

export const matchmaker = new MatchmakerService();
