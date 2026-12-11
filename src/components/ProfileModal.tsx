import { auth } from '../core/firebase';
import { useEscapeKey } from '../hooks/useEscapeKey';
import React, { useState, useRef, useEffect } from 'react';
import {
  UserProfile,
  getAvatarPreset,
  saveUserProfile,
  grantOwnerAccess,
  calculateLevel,
  getUserProfile,
  getRankTierInfo,
  isGuestName,
  claimUniqueFriendCode,
  fetchRemoteProfile,
  remoteProfilesCache
} from '../features/profile/profileManager';
import { ACHIEVEMENTS } from '../features/progression/achievements';
import { AvatarBadge } from './AvatarBadge';
import { User, Trophy, Flame, Zap, Check, X, Sparkles, Upload, Trash2, Camera, KeyRound, History, Gamepad2, Clock, Lock, Crown } from 'lucide-react';
import { sound } from '../core/audio/soundEngine';
import { getLanguage, onLanguageChange, translations, Language } from '../utils/i18n';

interface ProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  inspectedProfile?: UserProfile | null;
  onUpdateProfile: (updated: UserProfile) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  profile,
  inspectedProfile,
  onUpdateProfile,
  onClose
}) => {
  const isInspectingOther = Boolean(inspectedProfile && inspectedProfile.id !== profile.id);
  const [remoteInspected, setRemoteInspected] = useState<Partial<UserProfile> | null>(null);

  useEffect(() => {
    if (!isOpen || !isInspectingOther || !inspectedProfile?.friendCode) {
      setRemoteInspected(null);
      return;
    }
    const cleanCode = inspectedProfile.friendCode.trim().replace(/[^0-9A-Za-z]/g, '');
    remoteProfilesCache.delete(cleanCode);
    let cancelled = false;
    fetchRemoteProfile(cleanCode).then((data) => {
      if (!cancelled && data) setRemoteInspected(data);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isInspectingOther, inspectedProfile?.friendCode]);

  const activeProfile: UserProfile = isInspectingOther
    ? {
        ...inspectedProfile!,
        ...remoteInspected,
        stats: {
          ...inspectedProfile!.stats,
          ...(remoteInspected?.stats || {}),
        },
        matchHistory:
          remoteInspected?.matchHistory ?? inspectedProfile!.matchHistory ?? [],
        unlockedAchievements:
          remoteInspected?.unlockedAchievements ?? inspectedProfile!.unlockedAchievements ?? [],
      }
    : profile;

  const [lang, setLang] = useState<Language>(getLanguage());
  useEffect(() => {
    return onLanguageChange(setLang);
  }, []);
  const t = translations[lang];

  const [activeTab, setActiveTab] = useState<'profile' | 'history' | 'achievements'>('profile');
  const [name, setName] = useState(profile.name);
  const [selectedAvatarId] = useState(profile.avatarId);
  const [customAvatarDataUrl, setCustomAvatarDataUrl] = useState<string | undefined>(
    profile.customAvatarDataUrl
  );
  const [customTitle, setCustomTitle] = useState(profile.customTitle || '');
  const [showOwnerPrompt, setShowOwnerPrompt] = useState(false);
  const [ownerFeedback, setOwnerFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const currentPreset = getAvatarPreset(
    isInspectingOther ? activeProfile.avatarId : selectedAvatarId
  );
  const lvlInfo = calculateLevel(activeProfile.xp || 0);
  const rankTier = getRankTierInfo(activeProfile.elo ?? 0);

  const winRate =
    activeProfile.stats.matchesPlayed > 0
      ? Math.round((activeProfile.stats.wins / activeProfile.stats.matchesPlayed) * 100)
      : 0;

  const handleVerifyOwner = async () => {
    sound.playClick();
    const ok = await grantOwnerAccess();
    if (ok) {
      const updated = getUserProfile();
      setOwnerFeedback(`Kurucu doğrulaması başarılı! Hoş geldin ${updated.name}.`);
      setName(updated.name);
      onUpdateProfile(updated);
      window.setTimeout(() => {
        setShowOwnerPrompt(false);
        setOwnerFeedback(null);
      }, 1600);
    } else {
      setOwnerFeedback(`Bu hesap yönetici listesinde değil. UID: ${auth.currentUser?.uid || 'bağlantı yok'}`);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Lütfen geçerli bir resim dosyası seçin (PNG, JPG, WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('Seçilen resim 10 MB boyutundan küçük olmalıdır.');
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        sound.playCardDeal();
        // Resize avatar to a crisp 96x96 JPEG thumbnail with center square crop (object-fit: cover)
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 96;
          canvas.height = 96;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const size = Math.min(img.width, img.height);
            const startX = (img.width - size) / 2;
            const startY = (img.height - size) / 2;
            ctx.drawImage(img, startX, startY, size, size, 0, 0, 96, 96);
            const thumbUrl = canvas.toDataURL('image/jpeg', 0.85);
            setCustomAvatarDataUrl(thumbUrl);
          } else {
            setCustomAvatarDataUrl(dataUrl);
          }
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearCustomAvatar = () => {
    sound.playClick();
    setCustomAvatarDataUrl(undefined);
  };

  const handleSave = () => {
    sound.playClick();
    const cleanName = name.trim() || 'Guest';
    const updated: UserProfile = {
      ...profile,
      name: cleanName,
      isGuest: isGuestName(cleanName),
      avatarId: selectedAvatarId,
      customAvatarDataUrl: customAvatarDataUrl,
      customTitle: customTitle.trim() || currentPreset.title
    };
    saveUserProfile(updated);
    if (!updated.isGuest) {
      claimUniqueFriendCode(updated).catch(() => {});
    }
    onUpdateProfile(getUserProfile());
    onClose();
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return isToday ? `Bugün ${timeStr}` : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${timeStr}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl bg-[#0c0f14] border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative px-6 py-4 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide">
                {isInspectingOther
                  ? t.profileInspectTitle.replace('{name}', activeProfile.name)
                  : t.profileModalTitle}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isInspectingOther
                  ? t.profileInspectSub
                  : t.profileModalSub}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center gap-2 px-6 pt-3 pb-2 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('profile');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'profile'
                ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>{t.tabOverview}</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('history');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{t.tabHistory}</span>
            {activeProfile.matchHistory && activeProfile.matchHistory.length > 0 && (
              <span className="text-[10px] bg-slate-800 text-amber-300 px-1.5 py-0.2 rounded-full ml-0.5">
                {activeProfile.matchHistory.length}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('achievements');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'achievements'
                ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{t.tabAchievements || 'Başarımlar'}</span>
            <span className="text-[10px] bg-slate-800 text-amber-300 px-1.5 py-0.2 rounded-full ml-0.5 font-mono">
              {activeProfile.unlockedAchievements?.length || 0}/{ACHIEVEMENTS.length}
            </span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {activeTab === 'profile' && (
            <>
              {/* Active Profile Card Preview */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-white/10 shadow-lg flex flex-col sm:flex-row items-center gap-4">
                <div className="relative group">
                  <AvatarBadge
                    avatarId={isInspectingOther ? activeProfile.avatarId : selectedAvatarId}
                    customAvatarUrl={
                      isInspectingOther ? activeProfile.customAvatarDataUrl : customAvatarDataUrl
                    }
                    size="xl"
                  />
                  {!isInspectingOther && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Fotoğraf Yükle"
                      className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-amber-300"
                    >
                      <Camera className="w-6 h-6 mb-1" />
                      <span className="text-[10px] font-bold">Değiştir</span>
                    </button>
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 justify-center sm:justify-start">
                    <h3 className="text-lg sm:text-xl font-black text-white font-cyber tracking-tight flex items-center gap-1.5 justify-center sm:justify-start">
                      <span>{isInspectingOther ? activeProfile.name : name || 'İsimsiz Oyuncu'}</span>
                      {activeProfile.isOwner ? (
                        <span
                          title="Doğrulanmış Kurucu"
                          className="text-amber-400 select-none text-base drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                        >
                          <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      ) : !isInspectingOther ? (
                        <button
                          type="button"
                          onClick={() => setShowOwnerPrompt(!showOwnerPrompt)}
                          className="text-slate-600 hover:text-amber-400 text-xs px-1 cursor-pointer transition-colors"
                          title="Kurucu Yetkilendirmesi"
                        >
                          <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </h3>
                    <span className="inline-block px-2 py-0.5 rounded-lg text-[11px] font-mono font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                      #{activeProfile.friendCode}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${rankTier.colorClass}`}>
                      <span>{rankTier.badge}</span>
                      <span>{lang === 'en' ? rankTier.nameEn : rankTier.nameTr} ({activeProfile.elo ?? 0} DP)</span>
                    </span>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                      {isInspectingOther
                        ? activeProfile.customTitle || currentPreset.title
                        : customTitle || currentPreset.title}
                    </span>
                    {activeProfile.seasonBadges && activeProfile.seasonBadges.length > 0 && (
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-1.5">
                        {activeProfile.seasonBadges.slice(0, 4).map((sb) => (
                          <span
                            key={sb.seasonId}
                            title={`Sezon ${sb.seasonId} • ${sb.tier} (${sb.peakDp} DP)`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-white/85 border border-white/15"
                          >
                            <span>{sb.badge}</span>
                            <span>{sb.seasonId}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Level & XP Bar */}
                  <div className="mt-3 p-2.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-amber-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t.levelLabel.toUpperCase()} {lvlInfo.level}</span>
                      </span>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {lvlInfo.currentLevelXp} / {lvlInfo.xpForNextLevel} XP
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-500"
                        style={{ width: `${lvlInfo.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Founder verification prompt (checks admins/{uid}) */}
                  {showOwnerPrompt && !isInspectingOther && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-black/60 border border-amber-500/40 flex flex-wrap items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <button
                        type="button"
                        onClick={handleVerifyOwner}
                        className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Doğrula
                      </button>
                      {ownerFeedback && (
                        <span className="text-[11px] font-bold text-amber-300 block w-full mt-1">
                          {ownerFeedback}
                        </span>
                      )}
                    </div>
                  )}

                  {!isInspectingOther && (
                    <div className="flex items-center justify-center sm:justify-start gap-2 mt-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{t.uploadPhotoBtn}</span>
                      </button>
                      {customAvatarDataUrl && (
                        <button
                          type="button"
                          onClick={handleClearCustomAvatar}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-colors flex items-center gap-1 cursor-pointer"
                          title="Yüklenen fotoğrafı kaldır, sabit karaktere dön"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.removePhotoBtn}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Quick stats ribbon */}
                  <div className="flex items-center justify-center sm:justify-start gap-4 mt-3 text-xs">
                    <span className="text-slate-300 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      <strong className="text-white">{activeProfile.stats.wins}</strong> {t.totalMatchesLabel}
                    </span>
                    <span className="text-slate-300 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <strong className="text-white">{activeProfile.stats.pistiCount}</strong> {t.totalPistisLabel}
                    </span>
                    <span className="text-slate-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                      <strong className="text-emerald-300">%{winRate}</strong> {t.winRateLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Name & Title Inputs (Editable for Own Profile) */}
              {!isInspectingOther && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {t.playerNameInputLabel}
                    </label>
                    <input
                      type="text"
                      value={name}
                      maxLength={18}
                      onChange={e => setName(e.target.value)}
                      placeholder="Adını yaz..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-white text-sm font-semibold transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {t.playerTitleInputLabel}
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      maxLength={24}
                      onChange={e => setCustomTitle(e.target.value)}
                      placeholder={currentPreset.title}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-amber-300 text-sm font-semibold transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* Detailed Stats */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Detaylı Kariyer İstatistikleri
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">Galibiyet / Mağlubiyet</span>
                    <span className="text-sm font-black text-emerald-400 font-cyber">
                      {activeProfile.stats.wins}{' '}
                      <span className="text-xs text-rose-400 font-normal">
                        / {activeProfile.stats.losses}
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">Pişti / Çift Pişti</span>
                    <span className="text-sm font-black text-orange-400 font-cyber">
                      {activeProfile.stats.pistiCount}{' '}
                      <span className="text-xs text-amber-300 font-normal">
                        ({activeProfile.stats.doublePistiCount}x2)
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">En Yüksek Skor (Pişti)</span>
                    <span className="text-sm font-black text-amber-300 font-cyber">
                      {activeProfile.stats.highestScore}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">KROMA Maçları</span>
                    <span className="text-sm font-black text-cyan-400 font-cyber">
                      {activeProfile.stats.unoMatchesPlayed || 0}{' '}
                      <span className="text-xs text-slate-400 font-normal">
                        ({activeProfile.stats.unoWins || 0} Galibiyet)
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">En Yüksek Skor (KROMA)</span>
                    <span className="text-sm font-black text-amber-400 font-cyber">
                      {activeProfile.stats.highestUnoScore || 0}P
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">Kazanma Serisi (Streak)</span>
                    <span className="text-sm font-black text-amber-400 font-cyber">
                      {activeProfile.stats.currentStreak || 0}{' '}
                      <span className="text-xs text-slate-400 font-normal">
                        (En İyi: {activeProfile.stats.bestWinStreak || 0})
                      </span>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">Tek Maç Rekor Pişti</span>
                    <span className="text-sm font-black text-rose-400 font-cyber">
                      {activeProfile.stats.recordPistiCount || 0} Pişti
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">Toplam XP</span>
                    <span className="text-sm font-black text-emerald-300 font-cyber">
                      {activeProfile.xp || 0} XP
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: MATCH HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-amber-400" />
                  <span>Son Tamamlanan Maçlar</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  Son 30 maç kaydedilir
                </span>
              </div>

              {!activeProfile.matchHistory || activeProfile.matchHistory.length === 0 ? (
                <div className="p-8 rounded-2xl bg-slate-950/60 border border-white/10 text-center space-y-2">
                  <Gamepad2 className="w-8 h-8 text-slate-600 mx-auto mb-1 animate-pulse" />
                  <p className="text-xs font-bold text-slate-300">Henüz Kayıtlı Maç Yok</p>
                  <p className="text-[11px] text-slate-500">
                    Maçları tamamladıkça sonuçlar, skorlar ve piştiler burada listelenecek!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Mini DP Trend Sparkline + Mode Split */}
                  {(() => {
                    const recent = activeProfile.matchHistory.slice(0, 15).reverse();
                    const deltas = recent.map((r) => (typeof r.dpDelta === 'number' ? r.dpDelta : r.result === 'win' ? 20 : -12));
                    let acc = 0;
                    const points = [0, ...deltas.map((d) => { acc = Math.max(0, acc + d); return acc; })];
                    const maxP = Math.max(20, ...points);
                    const minP = Math.min(0, ...points);
                    const span = Math.max(1, maxP - minP);
                    const poly = points
                      .map((v, i) => `${(i / Math.max(1, points.length - 1)) * 220},${42 - ((v - minP) / span) * 34}`)
                      .join(' ');
                    const pistiPlayed = activeProfile.stats.matchesPlayed || 0;
                    const pistiWr = pistiPlayed > 0 ? Math.round(((activeProfile.stats.wins || 0) / pistiPlayed) * 100) : 0;
                    const kromaPlayed = activeProfile.stats.unoMatchesPlayed || 0;
                    const kromaWr = kromaPlayed > 0 ? Math.round(((activeProfile.stats.unoWins || 0) / kromaPlayed) * 100) : 0;
                    return (
                      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-4 text-xs">
                          <div>
                            <span className="text-white/45 block text-[10px] uppercase">Pişti WR</span>
                            <span className="font-bold text-emerald-300 font-mono">%{pistiWr} ({pistiPlayed})</span>
                          </div>
                          <div>
                            <span className="text-white/45 block text-[10px] uppercase">KROMA WR</span>
                            <span className="font-bold text-sky-300 font-mono">%{kromaWr} ({kromaPlayed})</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-white/45 uppercase mb-1">Son 15 Maç DP Trendi</span>
                          <svg width="220" height="46" viewBox="0 0 220 46" className="overflow-visible">
                            <polyline
                              fill="none"
                              stroke="#34d399"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={poly}
                            />
                          </svg>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="space-y-2">
                  {activeProfile.matchHistory.map(record => {
                    const isWin = record.result === 'win';
                    return (
                      <div
                        key={record.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                          isWin
                            ? 'bg-emerald-950/30 border-emerald-500/30 shadow-sm'
                            : 'bg-rose-950/20 border-rose-500/20'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                              isWin
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                            }`}
                          >
                            {record.gameType === 'uno' ? '' : ''}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-black uppercase tracking-wider px-2 py-0.2 rounded-md ${
                                  isWin
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                                }`}
                              >
                                {isWin ? 'Galibiyet' : 'Mağlubiyet'}
                              </span>
                              <span className="text-xs font-bold text-slate-200">
                                vs {record.opponentName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500" />
                                {formatDate(record.date)}
                              </span>
                              {record.pistiCount !== undefined && record.pistiCount > 0 && (
                                <span className="text-amber-400 font-bold">
                                  {record.pistiCount} Pişti
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span
                            className={`text-base font-black font-cyber ${
                              isWin ? 'text-amber-300' : 'text-slate-400'
                            }`}
                          >
                            {record.score}P
                          </span>
                          {typeof record.dpDelta === 'number' && (
                            <span
                              className={`block text-[11px] font-bold font-mono ${
                                record.dpDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {record.dpDelta >= 0 ? `+${record.dpDelta}` : record.dpDelta} DP
                            </span>
                          )}
                          <span className="block text-[10px] text-slate-500 uppercase">
                            {record.gameType === 'uno' ? 'KROMA' : 'Pişti'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ACHIEVEMENTS */}
          {activeTab === 'achievements' && (
            <div className="space-y-4">
              {/* Progress Summary Header */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border border-amber-400/30 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-amber-300 uppercase tracking-wide">
                    {t.tabAchievements || 'Başarımlar'}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {lang === 'en'
                      ? 'Complete milestones to earn bonus XP and glory'
                      : 'Özel hedefleri tamamlayarak bonus XP ve ünvanlar kazan'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-base font-black font-cyber text-amber-400">
                    {activeProfile.unlockedAchievements?.length || 0} / {ACHIEVEMENTS.length}
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden border border-white/10 mt-1">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.round(
                          ((activeProfile.unlockedAchievements?.length || 0) / ACHIEVEMENTS.length) * 100
                        )}%`
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Achievements Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ACHIEVEMENTS.map(ach => {
                  const isUnlocked = Boolean(
                    activeProfile.unlockedAchievements?.includes(ach.id)
                  );
                  const tRecord = t as unknown as Record<string, unknown>;
                  const title = (typeof tRecord[ach.titleKey] === 'string' ? (tRecord[ach.titleKey] as string) : ach.id);
                  const desc = (typeof tRecord[ach.descKey] === 'string' ? (tRecord[ach.descKey] as string) : '');

                  return (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-2xl border transition-all duration-200 flex items-start gap-3 ${
                        isUnlocked
                          ? 'bg-amber-950/25 border-amber-500/40 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
                          : 'bg-slate-950/50 border-white/5 opacity-60'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                          isUnlocked
                            ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300 shadow-md'
                            : 'bg-slate-800/60 border border-white/10 text-slate-500'
                        }`}
                      >
                        {isUnlocked ? ach.icon : <Lock className="w-4 h-4 text-slate-500" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <h5 className={`text-xs font-bold truncate ${isUnlocked ? 'text-white' : 'text-slate-400'}`}>
                            {title}
                          </h5>
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded shrink-0 ${
                              isUnlocked
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                : 'bg-slate-800 text-slate-500'
                            }`}
                          >
                            +{ach.rewardXp} XP
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                          {desc}
                        </p>
                        {isUnlocked && (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 mt-1.5">
                            <Check className="w-3 h-3" />
                            <span>{lang === 'en' ? 'Unlocked' : 'Kazanıldı'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-3 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isInspectingOther ? t.close : 'Vazgeç'}
          </button>
          {!isInspectingOther && (
            <button
              onClick={handleSave}
              className="px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-transform active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.saveProfileBtn}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
