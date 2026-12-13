import { useState, useEffect, useRef, useCallback } from 'react';
import { sound } from '../../core/audio/soundEngine';
import {
  multiplayerManager,
  LobbyPlayerSlot,
  LobbySpectator,
} from '../../features/multiplayer/peerManager';
import {
  getAvatarPreset,
} from '../../features/profile/profileManager';
import { GameSettings } from '../../types/game';
import { getRandomBotNames, Language, translations } from '../../utils/i18n';

export interface LocalPlayerInfo {
  name: string;
  avatar: string;
  avatarId: string;
  customAvatarUrl?: string;
  customTitle?: string;
  level: number;
}

export function buildInitialSlots(
  count: 2 | 4,
  host: LocalPlayerInfo,
  lang: Language
): LobbyPlayerSlot[] {
  const t = translations[lang];
  const list: LobbyPlayerSlot[] = [
    {
      seatIndex: 0,
      peerId: multiplayerManager.instanceId,
      name: host.name || t.mpHostRole,
      avatar: host.avatar || '😎',
      avatarId: host.avatarId || 'wolf',
      customAvatarUrl: host.customAvatarUrl,
      customTitle: host.customTitle || getAvatarPreset(host.avatarId || 'wolf').title,
      level: host.level || 1,
      isHost: true,
    },
    {
      seatIndex: 1,
      peerId: '',
      name: t.mpWaitOpponent,
      avatar: '⏳',
      avatarId: 'lion',
      isHost: false,
    },
  ];

  if (count === 4) {
    list.push(
      {
        seatIndex: 2,
        peerId: '',
        name: t.mpWaitPartner,
        avatar: '⏳',
        avatarId: 'dayi',
        isHost: false,
      },
      {
        seatIndex: 3,
        peerId: '',
        name: t.mpWaitOpponent,
        avatar: '⏳',
        avatarId: 'muhtar',
        isHost: false,
      }
    );
  }
  return list;
}

interface UseLobbySyncParams {
  isOpen: boolean;
  lobbyRole: 'none' | 'host' | 'guest';
  gameType: 'pisti' | 'uno';
  playerCount: 2 | 4;
  settings: GameSettings;
  localPlayer: LocalPlayerInfo;
  lang: Language;
  onSyncFromHost: (data: {
    gameType?: 'pisti' | 'uno';
    settings: GameSettings;
    playerCount: 2 | 4;
  }) => void;
  onHostLeft: (reason?: string) => void;
  onFilledChange?: (filled: number) => void;
}

const BOT_AVATAR_IDS = ['lion', 'fox', 'panda', 'dayi', 'muhtar', 'robot'];

export function useLobbySync({
  isOpen,
  lobbyRole,
  gameType,
  playerCount,
  settings,
  localPlayer,
  lang,
  onSyncFromHost,
  onHostLeft,
  onFilledChange,
}: UseLobbySyncParams) {
  const [slots, setSlots] = useState<LobbyPlayerSlot[]>(() =>
    buildInitialSlots(playerCount, localPlayer, lang)
  );
  const [spectators, setSpectators] = useState<LobbySpectator[]>([]);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const spectatorsRef = useRef(spectators);
  spectatorsRef.current = spectators;
  const lobbyRoleRef = useRef(lobbyRole);
  lobbyRoleRef.current = lobbyRole;
  const gameTypeRef = useRef(gameType);
  gameTypeRef.current = gameType;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const localPlayerRef = useRef(localPlayer);
  localPlayerRef.current = localPlayer;
  const langRef = useRef(lang);
  langRef.current = lang;

  const broadcastLobby = useCallback(
    (
      nextSlots: LobbyPlayerSlot[],
      nextSpectators: LobbySpectator[] = spectatorsRef.current,
      overrideSettings?: GameSettings,
      overrideGameType?: 'pisti' | 'uno'
    ) => {
      if (lobbyRoleRef.current !== 'host') return;
      const lp = localPlayerRef.current;
      multiplayerManager.send({
        type: 'HOST_LOBBY_SYNC',
        hostName: lp.name,
        hostAvatar: lp.avatar,
        hostAvatarId: lp.avatarId,
        hostCustomAvatarUrl: lp.customAvatarUrl,
        hostCustomTitle: lp.customTitle,
        hostLevel: lp.level,
        gameType: overrideGameType ?? gameTypeRef.current,
        settings: overrideSettings ?? settingsRef.current,
        slots: nextSlots,
        spectators: nextSpectators,
      });
    },
    []
  );

  // Notify filled count changes (for matchmaker)
  useEffect(() => {
    const filled = slots.filter((s) => Boolean(s.peerId) || Boolean(s.isAI)).length;
    onFilledChange?.(filled);
  }, [slots, onFilledChange]);

  // Listen to multiplayer events
  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = multiplayerManager.onEvent((ev) => {
      if (ev.type === 'GUEST_JOINED' && lobbyRoleRef.current === 'host') {
        if (ev.isSpectator) {
          const exists = spectatorsRef.current.some((sp) => sp.peerId === ev.guestPeerId);
          const nextSpecs = exists
            ? spectatorsRef.current
            : [
                ...spectatorsRef.current,
                {
                  peerId: ev.guestPeerId,
                  name: ev.guestName || 'Spectator',
                  avatarId: ev.guestAvatarId || 'wolf',
                },
              ];
          setSpectators(nextSpecs);
          broadcastLobby(slotsRef.current, nextSpecs);
          return;
        }

        const current = [...slotsRef.current];
        const existingIdx = current.findIndex((s) => s.peerId === ev.guestPeerId);
        if (existingIdx !== -1) {
          current[existingIdx] = {
            ...current[existingIdx],
            name: ev.guestName,
            avatar: ev.guestAvatar,
            avatarId: ev.guestAvatarId,
            customAvatarUrl: ev.guestCustomAvatarUrl,
            customTitle: ev.guestCustomTitle,
            level: ev.guestLevel,
          };
          slotsRef.current = current;
          setSlots(current);
          broadcastLobby(current);
          return;
        }

        const emptyIdx = current.findIndex((s) => !s.peerId && !s.isAI);
        if (emptyIdx === -1) {
          if (ev.matchmaking) {
            multiplayerManager.sendPrivate(ev.guestPeerId, {
              type: 'MP_MATCH_ABORTED',
              reason: 'ROOM_FULL',
            });
            return;
          }
          // Private room full -> fallback to spectator
          const exists = spectatorsRef.current.some((sp) => sp.peerId === ev.guestPeerId);
          const nextSpecs = exists
            ? spectatorsRef.current
            : [
                ...spectatorsRef.current,
                {
                  peerId: ev.guestPeerId,
                  name: ev.guestName || 'Spectator',
                  avatarId: ev.guestAvatarId || 'wolf',
                },
              ];
          spectatorsRef.current = nextSpecs;
          setSpectators(nextSpecs);
          broadcastLobby(current, nextSpecs);
          return;
        }

        current[emptyIdx] = {
          seatIndex: current[emptyIdx].seatIndex,
          peerId: ev.guestPeerId,
          name: ev.guestName,
          avatar: ev.guestAvatar,
          avatarId: ev.guestAvatarId,
          customAvatarUrl: ev.guestCustomAvatarUrl,
          customTitle: ev.guestCustomTitle,
          level: ev.guestLevel,
          isHost: false,
          isAI: false,
        };
        sound.playClick();
        slotsRef.current = current;
        setSlots(current);
        broadcastLobby(current);
        return;
      }

      if (ev.type === 'REQUEST_SEAT_CHANGE' && lobbyRoleRef.current === 'host') {
        const current = [...slotsRef.current];
        const fromIdx = current.findIndex((s) => s.peerId === ev.senderPeerId);
        const toIdx = current.findIndex((s) => s.seatIndex === ev.targetSeatIndex);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
        const targetSlot = current[toIdx];
        // Guests may move into an empty seat OR swap places with an AI bot seat
        if (targetSlot.peerId && !targetSlot.isAI) return;

        const moving = current[fromIdx];
        const t = translations[langRef.current];
        current[toIdx] = {
          ...moving,
          seatIndex: targetSlot.seatIndex,
        };
        current[fromIdx] = targetSlot.isAI
          ? {
              ...targetSlot,
              seatIndex: moving.seatIndex,
            }
          : {
              seatIndex: moving.seatIndex,
              peerId: '',
              name: moving.seatIndex === 2 ? t.mpWaitPartner : t.mpWaitOpponent,
              avatar: '⏳',
              avatarId: 'lion',
              isHost: false,
              isAI: false,
            };
        sound.playClick();
        slotsRef.current = current;
        setSlots(current);
        broadcastLobby(current);
        return;
      }

      if (ev.type === 'GUEST_LEFT' && lobbyRoleRef.current === 'host') {
        const t = translations[langRef.current];
        const nextSlots = slotsRef.current.map((s) =>
          s.peerId === ev.guestPeerId
            ? {
                seatIndex: s.seatIndex,
                peerId: '',
                name: s.seatIndex === 2 ? t.mpWaitPartner : t.mpWaitOpponent,
                avatar: '⏳',
                avatarId: 'lion',
                isHost: false,
                isAI: false,
              }
            : s
        );
        const nextSpecs = spectatorsRef.current.filter((sp) => sp.peerId !== ev.guestPeerId);
        slotsRef.current = nextSlots;
        spectatorsRef.current = nextSpecs;
        setSlots(nextSlots);
        setSpectators(nextSpecs);
        broadcastLobby(nextSlots, nextSpecs);
        return;
      }

      if (ev.type === 'PEER_DISCONNECTED') {
        if (lobbyRoleRef.current === 'host' && ev.peerId) {
          const t = translations[langRef.current];
          const nextSlots = slotsRef.current.map((s) =>
            s.peerId === ev.peerId
              ? {
                  seatIndex: s.seatIndex,
                  peerId: '',
                  name: s.seatIndex === 2 ? t.mpWaitPartner : t.mpWaitOpponent,
                  avatar: '⏳',
                  avatarId: 'lion',
                  isHost: false,
                  isAI: false,
                }
              : s
          );
          const nextSpecs = spectatorsRef.current.filter((sp) => sp.peerId !== ev.peerId);
          slotsRef.current = nextSlots;
          spectatorsRef.current = nextSpecs;
          setSlots(nextSlots);
          setSpectators(nextSpecs);
          broadcastLobby(nextSlots, nextSpecs);
        } else if (lobbyRoleRef.current === 'guest') {
          const hostSlot = slotsRef.current.find((s) => s.isHost || s.seatIndex === 0);
          if (!ev.peerId || (hostSlot && ev.peerId === hostSlot.peerId)) {
            onHostLeft();
          }
        }
        return;
      }

      if (ev.type === 'HOST_LOBBY_SYNC' && !multiplayerManager.isHost) {
        if (Array.isArray(ev.slots)) {
          setSlots(ev.slots);
        }
        if (Array.isArray(ev.spectators)) {
          setSpectators(ev.spectators);
        }
        onSyncFromHost({
          gameType: ev.gameType,
          settings: ev.settings,
          playerCount: ev.settings?.playerCount === 4 ? 4 : 2,
        });
        return;
      }

      if (ev.type === 'MP_MATCH_ABORTED' && lobbyRoleRef.current === 'guest') {
        onHostLeft(ev.reason);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isOpen, broadcastLobby, onSyncFromHost, onHostLeft]);

  const resetSlots = useCallback(
    (count: 2 | 4) => {
      const fresh = buildInitialSlots(count, localPlayerRef.current, langRef.current);
      setSlots(fresh);
      setSpectators([]);
      return fresh;
    },
    []
  );

  const addBotToSeat = useCallback(
    (seatIndex: number) => {
      if (lobbyRoleRef.current !== 'host') return;
      const botNames = getRandomBotNames(4);
      const current = slotsRef.current.map((s) => {
        if (s.seatIndex !== seatIndex || s.peerId || s.isAI) return s;
        const avatarId = BOT_AVATAR_IDS[seatIndex % BOT_AVATAR_IDS.length];
        return {
          ...s,
          peerId: `bot_${seatIndex}_${Date.now()}`,
          name: botNames[seatIndex % botNames.length] || `Bot ${seatIndex + 1}`,
          avatar: '🤖',
          avatarId,
          isHost: false,
          isAI: true,
        };
      });
      sound.playClick();
      setSlots(current);
      broadcastLobby(current);
    },
    [broadcastLobby]
  );

  const removeBotFromSeat = useCallback(
    (seatIndex: number) => {
      if (lobbyRoleRef.current !== 'host') return;
      const t = translations[langRef.current];
      const current = slotsRef.current.map((s) => {
        if (s.seatIndex !== seatIndex || !s.isAI) return s;
        return {
          seatIndex: s.seatIndex,
          peerId: '',
          name: s.seatIndex === 2 ? t.mpWaitPartner : t.mpWaitOpponent,
          avatar: '⏳',
          avatarId: 'lion',
          isHost: false,
          isAI: false,
        };
      });
      sound.playClick();
      setSlots(current);
      broadcastLobby(current);
    },
    [broadcastLobby]
  );

  const fillEmptySeatsWithBots = useCallback(() => {
    if (lobbyRoleRef.current !== 'host') return slotsRef.current;
    const botNames = getRandomBotNames(4);
    const current = slotsRef.current.map((s) => {
      if (s.peerId || s.isAI) return s;
      const avatarId = BOT_AVATAR_IDS[s.seatIndex % BOT_AVATAR_IDS.length];
      return {
        ...s,
        peerId: `bot_${s.seatIndex}_${Date.now()}`,
        name: botNames[s.seatIndex % botNames.length] || `Bot ${s.seatIndex + 1}`,
        avatar: '🤖',
        avatarId,
        isHost: false,
        isAI: true,
      };
    });
    setSlots(current);
    broadcastLobby(current);
    return current;
  }, [broadcastLobby]);

  const swapSeats = useCallback(
    (fromSeatIndex: number, toSeatIndex: number) => {
      if (lobbyRoleRef.current !== 'host' || fromSeatIndex === toSeatIndex) return;
      const current = [...slotsRef.current];
      const fromIdx = current.findIndex((s) => s.seatIndex === fromSeatIndex);
      const toIdx = current.findIndex((s) => s.seatIndex === toSeatIndex);
      if (fromIdx === -1 || toIdx === -1) return;
      const a = current[fromIdx];
      const b = current[toIdx];
      current[fromIdx] = { ...b, seatIndex: a.seatIndex };
      current[toIdx] = { ...a, seatIndex: b.seatIndex };
      sound.playClick();
      slotsRef.current = current;
      setSlots(current);
      broadcastLobby(current);
    },
    [broadcastLobby]
  );

  const requestSeatChange = useCallback(
    (targetSeatIndex: number) => {
      if (lobbyRoleRef.current === 'host') {
        const mySlot = slotsRef.current.find((s) => s.peerId === multiplayerManager.instanceId);
        if (mySlot && mySlot.seatIndex !== targetSeatIndex) {
          swapSeats(mySlot.seatIndex, targetSeatIndex);
        }
        return;
      }
      if (lobbyRoleRef.current !== 'guest') return;
      multiplayerManager.send({
        type: 'REQUEST_SEAT_CHANGE',
        targetSeatIndex,
        senderPeerId: multiplayerManager.instanceId,
      });
    },
    [swapSeats]
  );

  return {
    slots,
    setSlots,
    slotsRef,
    spectators,
    setSpectators,
    broadcastLobby,
    resetSlots,
    addBotToSeat,
    removeBotFromSeat,
    fillEmptySeatsWithBots,
    requestSeatChange,
    swapSeats,
  };
}
