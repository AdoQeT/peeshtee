import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { sound } from '../../core/audio/soundEngine';
import {
  multiplayerManager,
  LobbyPlayerSlot,
} from '../../features/multiplayer/peerManager';
import { matchmaker, MatchState } from '../../features/multiplayer/matchmaker';
import { friendNetwork } from '../../features/friends/friendNetwork';
import { getUserProfile, getAvatarPreset } from '../../features/profile/profileManager';
import { GameSettings } from '../../types/game';
import { getLanguage, onLanguageChange, translations, Language } from '../../utils/i18n';
import { useLobbySync } from './useLobbySync';
import { OnlineHome } from './OnlineHome';
import { SearchingView } from './SearchingView';
import { LobbyView } from './LobbyView';

export interface MultiplayerModalProps {
  isOpen: boolean;
  initialSettings: GameSettings;
  userName: string;
  userAvatar: string;
  initialJoinCode?: string;
  initialSpectateMode?: boolean;
  pendingFriendInvite?: {
    friendCode?: string;
    name: string;
    gameType: 'pisti' | 'uno';
  } | null;
  onClearPendingInvite?: () => void;
  onOpenFriendsModal?: () => void;
  onClose: () => void;
  onHostLaunchMatch: (
    roomCode: string,
    lobbySettings: GameSettings,
    slots: LobbyPlayerSlot[],
    gameType?: 'pisti' | 'uno'
  ) => void;
}

type ModalView = 'home' | 'searching' | 'lobby';

export const OnlineModal: React.FC<MultiplayerModalProps> = ({
  isOpen,
  initialSettings,
  userName,
  userAvatar,
  initialJoinCode,
  initialSpectateMode = false,
  pendingFriendInvite,
  onClearPendingInvite,
  onOpenFriendsModal,
  onClose,
  onHostLaunchMatch,
}) => {
  const [profile, setProfile] = useState(getUserProfile);
  const [lang, setLang] = useState<Language>(getLanguage());
  const t = translations[lang];

  useEffect(() => onLanguageChange(setLang), []);

  useEffect(() => {
    if (isOpen) {
      setProfile(getUserProfile());
    }
  }, [isOpen, userName, userAvatar]);

  const localPlayer = useMemo(() => {
    const avatarId = profile.avatarId || 'wolf';
    const resolvedName =
      profile.name && profile.name !== 'Guest'
        ? profile.name
        : userName && userName !== 'Oyuncu (Sen)'
          ? userName
          : profile.name || 'Guest';
    return {
      name: resolvedName,
      avatar: userAvatar || '😎',
      avatarId,
      customAvatarUrl: profile.customAvatarDataUrl,
      customTitle: profile.customTitle || getAvatarPreset(avatarId).title,
      level: profile.level || 1,
    };
  }, [profile, userName, userAvatar]);

  const [view, setView] = useState<ModalView>('home');
  const [lobbyRole, setLobbyRole] = useState<'none' | 'host' | 'guest'>('none');
  const [roomCode, setRoomCode] = useState<string>('');
  const [gameType, setGameType] = useState<'pisti' | 'uno'>('pisti');
  const [playerCount, setPlayerCount] = useState<2 | 4>(
    initialSettings.playerCount === 4 ? 4 : 2
  );
  const [targetScore, setTargetScore] = useState<number>(initialSettings.targetScore || 1);
  const [fiveRuleEnabled, setFiveRuleEnabled] = useState<boolean>(
    initialSettings.fiveRuleEnabled || false
  );
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode || '');
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inviteBanner, setInviteBanner] = useState<string | null>(null);
  const [matchState, setMatchState] = useState<MatchState>({ phase: 'idle' });

  const viewRef = useRef(view);
  viewRef.current = view;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const gameTypeRef = useRef(gameType);
  gameTypeRef.current = gameType;

  const lobbySettings = useMemo<GameSettings>(
    () => ({
      ...initialSettings,
      targetScore,
      fiveRuleEnabled,
      playerCount,
    }),
    [initialSettings, targetScore, fiveRuleEnabled, playerCount]
  );
  const lobbySettingsRef = useRef(lobbySettings);
  lobbySettingsRef.current = lobbySettings;

  const handleSyncFromHost = useCallback(
    (data: { gameType?: 'pisti' | 'uno'; settings: GameSettings; playerCount: 2 | 4 }) => {
      if (data.gameType) setGameType(data.gameType);
      setPlayerCount(data.playerCount);
      if (typeof data.settings?.targetScore === 'number') {
        setTargetScore(data.settings.targetScore);
      }
      if (typeof data.settings?.fiveRuleEnabled === 'boolean') {
        setFiveRuleEnabled(data.settings.fiveRuleEnabled);
      }
    },
    []
  );

  const handleHostLeft = useCallback(
    (reason?: string) => {
      if (viewRef.current === 'searching') {
        matchmaker.cancel(false);
      } else {
        multiplayerManager.disconnect();
      }
      setLobbyRole('none');
      setRoomCode('');
      setView('home');
      setErrorMsg(reason === 'ROOM_FULL' ? t.mmRoomFull : reason || t.mpHostLeft);
    },
    [t.mmRoomFull, t.mpHostLeft]
  );

  const handleFilledChange = useCallback((filled: number) => {
    if (viewRef.current === 'searching') {
      matchmaker.updateFilled(filled);
    }
  }, []);

  const {
    slots,
    slotsRef,
    spectators,
    broadcastLobby,
    resetSlots,
    addBotToSeat,
    removeBotFromSeat,
    fillEmptySeatsWithBots,
    requestSeatChange,
    swapSeats,
  } = useLobbySync({
    isOpen,
    lobbyRole,
    gameType,
    playerCount,
    settings: lobbySettings,
    localPlayer,
    lang,
    onSyncFromHost: handleSyncFromHost,
    onHostLeft: handleHostLeft,
    onFilledChange: handleFilledChange,
  });

  // Subscribe to matchmaker state
  useEffect(() => {
    return matchmaker.onState((next) => {
      setMatchState(next);
      if (next.phase === 'failed' && viewRef.current === 'searching') {
        setView('home');
        setLobbyRole('none');
        setErrorMsg(next.reason);
      }
    });
  }, []);

  // Reset modal state when closed
  useEffect(() => {
    if (!isOpen) {
      matchmaker.cancel(true);
      setView('home');
      setLobbyRole('none');
      setRoomCode('');
      setErrorMsg(null);
      setInviteBanner(null);
      setIsConnecting(false);
    }
  }, [isOpen]);

  // Sync initialJoinCode & auto-join immediately when opened via friend invite or deep link
  const autoJoinedCodeRef = useRef<string>('');
  useEffect(() => {
    if (!isOpen) {
      autoJoinedCodeRef.current = '';
      return;
    }
    if (initialJoinCode) {
      const clean = initialJoinCode.trim().replace(/\D/g, '').slice(0, 6);
      setJoinCode(clean);
      if (clean.length === 6 && viewRef.current === 'home' && autoJoinedCodeRef.current !== clean) {
        autoJoinedCodeRef.current = clean;
        setErrorMsg(null);
        setIsConnecting(true);
        setLobbyRole('guest');
        multiplayerManager
          .joinRoom(
            clean,
            localPlayer.name,
            localPlayer.avatar,
            localPlayer.avatarId,
            localPlayer.customAvatarUrl,
            localPlayer.customTitle,
            localPlayer.level,
            initialSpectateMode
          )
          .then((res) => {
            setIsConnecting(false);
            if (!res.success) {
              setLobbyRole('none');
              setErrorMsg(res.error === 'ROOM_FULL' ? t.mmRoomFull : res.error || 'Bağlanılamadı.');
              return;
            }
            setRoomCode(clean);
            setView('lobby');
            friendNetwork.setStatus('lobby', clean, gameTypeRef.current);
          });
      }
    } else {
      setJoinCode('');
    }
  }, [isOpen, initialJoinCode, initialSpectateMode, localPlayer, t.mmRoomFull]);

  const handleLaunchMatch = useCallback(
    (overrideSlots?: LobbyPlayerSlot[]) => {
      const code = roomCodeRef.current;
      if (!code) return;
      matchmaker.cancel(true);
      sound.playClick();
      onHostLaunchMatch(
        code,
        lobbySettingsRef.current,
        overrideSlots ?? slotsRef.current,
        gameTypeRef.current
      );
    },
    [onHostLaunchMatch, slotsRef]
  );

  const handleClose = useCallback(() => {
    if (viewRef.current === 'searching') {
      matchmaker.cancel(false);
    } else if (viewRef.current === 'lobby') {
      multiplayerManager.disconnect();
    }
    friendNetwork.setStatus('menu');
    onClose();
  }, [onClose]);

  useEscapeKey(isOpen, handleClose);

  // Auto-host & invite when triggered from FriendsModal
  useEffect(() => {
    if (!isOpen || !pendingFriendInvite) return;
    const target = pendingFriendInvite;
    onClearPendingInvite?.();
    setGameType(target.gameType);

    const run = async () => {
      setErrorMsg(null);
      setIsConnecting(true);
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const res = await multiplayerManager.hostRoom(code, localPlayer.name, localPlayer.avatar);
      setIsConnecting(false);
      if (!res.success || !res.roomCode) {
        setErrorMsg(res.error || 'Oda kurulamadı.');
        return;
      }
      setRoomCode(res.roomCode);
      setLobbyRole('host');
      resetSlots(playerCount);
      setView('lobby');
      friendNetwork.setStatus('lobby', res.roomCode, target.gameType);
      friendNetwork.sendGameInvite(
        { friendCode: target.friendCode, name: target.name },
        res.roomCode,
        target.gameType
      );
      setInviteBanner(`${target.name} — ${t.mpInviteSent}`);
      window.setTimeout(() => setInviteBanner(null), 4500);
    };

    run();
  }, [isOpen, pendingFriendInvite, onClearPendingInvite, localPlayer, playerCount, resetSlots, t.mpInviteSent]);

  const handleChangeGameType = (nextGame: 'pisti' | 'uno') => {
    setGameType(nextGame);
    if (nextGame === 'uno') {
      setPlayerCount(4);
    }
  };

  // Actions
  const handleFindMatch = () => {
    sound.playClick();
    setErrorMsg(null);
    const effectiveSize: 2 | 4 = gameType === 'uno' ? 4 : playerCount;
    if (gameType === 'uno' && playerCount !== 4) {
      setPlayerCount(4);
    }
    if (gameType === 'pisti') {
      setTargetScore(1);
    }
    setView('searching');
    matchmaker.start({
      game: gameType,
      size: effectiveSize,
      playerName: localPlayer.name,
      playerAvatar: localPlayer.avatar,
      playerAvatarId: localPlayer.avatarId,
      playerCustomAvatarUrl: localPlayer.customAvatarUrl,
      playerCustomTitle: localPlayer.customTitle,
      playerLevel: localPlayer.level,
      elo: profile.elo,
      onMatchedRoomReady: ({ roomCode: matchedCode, isHost, size }) => {
        setRoomCode(matchedCode);
        setLobbyRole(isHost ? 'host' : 'guest');
        if (isHost) {
          resetSlots(size);
        }
        friendNetwork.setStatus('lobby', matchedCode, gameType);
      },
      onAutoStart: () => {
        if (gameTypeRef.current === 'pisti') {
          lobbySettingsRef.current = { ...lobbySettingsRef.current, targetScore: 1 };
        }
        handleLaunchMatch();
      },
    });
  };

  const handleCancelSearch = () => {
    sound.playClick();
    matchmaker.cancel(false);
    setLobbyRole('none');
    setRoomCode('');
    setView('home');
    friendNetwork.setStatus('menu');
  };

  const handleFillOrPlayWithBots = () => {
    sound.playClick();
    matchmaker.cancel(true);
    const filledSlots = fillEmptySeatsWithBots();
    handleLaunchMatch(filledSlots);
  };

  const handleCreatePrivateRoom = async () => {
    sound.playClick();
    setErrorMsg(null);
    setIsConnecting(true);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const res = await multiplayerManager.hostRoom(code, localPlayer.name, localPlayer.avatar);
    setIsConnecting(false);
    if (!res.success || !res.roomCode) {
      setErrorMsg(res.error || 'Oda kurulamadı.');
      return;
    }
    setRoomCode(res.roomCode);
    setLobbyRole('host');
    resetSlots(playerCount);
    setView('lobby');
    friendNetwork.setStatus('lobby', res.roomCode, gameType);
  };

  const handleJoinByCode = async (spectate: boolean) => {
    const clean = joinCode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) return;
    sound.playClick();
    setErrorMsg(null);
    setIsConnecting(true);
    setLobbyRole('guest');
    const res = await multiplayerManager.joinRoom(
      clean,
      localPlayer.name,
      localPlayer.avatar,
      localPlayer.avatarId,
      localPlayer.customAvatarUrl,
      localPlayer.customTitle,
      localPlayer.level,
      spectate || initialSpectateMode
    );
    setIsConnecting(false);
    if (!res.success) {
      setLobbyRole('none');
      setErrorMsg(res.error === 'ROOM_FULL' ? t.mmRoomFull : res.error || 'Bağlanılamadı.');
      return;
    }
    setRoomCode(clean);
    setView('lobby');
    friendNetwork.setStatus('lobby', clean, gameType);
  };

  const handleLeaveLobby = () => {
    sound.playClick();
    multiplayerManager.disconnect();
    setLobbyRole('none');
    setRoomCode('');
    setView('home');
    friendNetwork.setStatus('menu');
  };

  const handleChangeTargetScore = (score: number) => {
    setTargetScore(score);
    const nextSettings = { ...lobbySettings, targetScore: score };
    broadcastLobby(slotsRef.current, spectators, nextSettings);
  };

  const handleToggleFiveRule = () => {
    const next = !fiveRuleEnabled;
    setFiveRuleEnabled(next);
    const nextSettings = { ...lobbySettings, fiveRuleEnabled: next };
    broadcastLobby(slotsRef.current, spectators, nextSettings);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0c0f14] border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="text-base font-bold text-white tracking-tight">
            {t.mpTitle}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white/70 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[82vh] overflow-y-auto">
          {view === 'home' && (
            <OnlineHome
              t={t}
              gameType={gameType}
              playerCount={playerCount}
              joinCode={joinCode}
              isConnecting={isConnecting}
              errorMsg={errorMsg}
              onChangeGameType={handleChangeGameType}
              onChangePlayerCount={setPlayerCount}
              onChangeJoinCode={setJoinCode}
              onFindMatch={handleFindMatch}
              onCreatePrivateRoom={handleCreatePrivateRoom}
              onJoinByCode={handleJoinByCode}
            />
          )}

          {view === 'searching' && (
            <SearchingView
              t={t}
              state={matchState}
              gameType={gameType}
              playerCount={playerCount}
              onCancel={handleCancelSearch}
              onPlayWithBots={handleFillOrPlayWithBots}
              onKeepSearching={() => matchmaker.keepSearching()}
              onFillWithBots={handleFillOrPlayWithBots}
            />
          )}

          {view === 'lobby' && (
            <LobbyView
              t={t}
              roomCode={roomCode}
              isHost={lobbyRole === 'host'}
              gameType={gameType}
              playerCount={playerCount}
              targetScore={targetScore}
              fiveRuleEnabled={fiveRuleEnabled}
              slots={slots}
              spectators={spectators}
              inviteBanner={inviteBanner}
              onChangeTargetScore={handleChangeTargetScore}
              onToggleFiveRule={handleToggleFiveRule}
              onAddBot={addBotToSeat}
              onRemoveBot={removeBotFromSeat}
              onRequestSeat={requestSeatChange}
              onSwapSeats={swapSeats}
              onOpenFriendsModal={onOpenFriendsModal}
              onLaunch={() => handleLaunchMatch()}
              onLeave={handleLeaveLobby}
            />
          )}
        </div>
      </div>
    </div>
  );
};
