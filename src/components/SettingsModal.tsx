import { leaveGuild } from '../features/guild/guildManager';
import { BRAND_NAME } from '../config/brand';
import { useEscapeKey } from '../hooks/useEscapeKey';
import React, { useState } from 'react';
import { X, Volume2, VolumeX, Sliders, Palette, Activity, Sparkles, Trophy, Bot, Flame, Globe, ShieldCheck, Download, Trash2, Cpu, Layers } from 'lucide-react';
import { GameSettings, TableTheme, AIDifficulty, AmbienceType, GraphicsQuality, getCardBackForTheme } from '../types/game';
import { sound } from '../core/audio/soundEngine';
import { getLanguage, setLanguage, Language, translations } from '../utils/i18n';
import { getUserProfile, calculateLevel, exportUserDataAsJson, deleteAccountAndRemoteData, UserProfile } from '../features/profile/profileManager';
import { isItemLockedByLevel } from '../features/progression/levelRewards';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onProfileReset?: (freshProfile: UserProfile) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onUpdateSettings,
  onProfileReset,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'themes' | 'audio' | 'rules' | 'privacy'>('themes');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [lang, setLang] = useState<Language>(getLanguage());
  const t = translations[lang];
  const userProfile = getUserProfile();
  const userLevel = calculateLevel(userProfile.xp || 0).level;

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleClose = () => {
    sound.playClick();
    onClose();
  };

  const themes: { id: TableTheme; name: string; subtitle: string; preview: string; badge: string; cardDesc: string }[] = [
    {
      id: 'estoril_blue',
      name: 'Estoril Blue',
      subtitle: 'Safir Metalik & Dinamik Neon Efektleri',
      preview: 'from-[#0284c7] via-[#034d82] to-[#021226] border-sky-300 shadow-[0_0_15px_rgba(56,189,248,0.5)]',
      badge: 'M-POWER',
      cardDesc: 'Estoril Sport Kart & Çift Yarış Deseni'
    },
    {
      id: 'alpine_white',
      name: 'Alpine White',
      subtitle: 'Beyaz Mermer Çuha & Platin İşleme',
      preview: 'from-[#e2e8f0] via-[#94a3b8] to-[#334155] border-slate-300 text-slate-900',
      badge: 'PLATINUM',
      cardDesc: 'Alpine Platinum Kart & Fildişi Doku'
    },
    {
      id: 'melbourne_red',
      name: 'Melbourne Red',
      subtitle: 'Derin Metalik Kırmızı & Altın Dikiş',
      preview: 'from-[#8a0e1b] via-[#57050e] to-[#1c0205] border-red-400/80',
      badge: 'SPEED',
      cardDesc: 'Melbourne Speed Kart & Yakut Bordür'
    },
    {
      id: 'monaco_velvet',
      name: 'Monaco Velvet',
      subtitle: 'Monte Carlo Royale & Gece Moru & Kraliyet Altını',
      preview: 'from-[#3b0764] via-[#240440] to-[#0f011a] border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.4)]',
      badge: 'ROYALE',
      cardDesc: 'Monaco Royal Kart & Altın Kraliyet Tacı'
    },
    {
      id: 'traditional',
      name: 'Zümrüt Kıraathane',
      subtitle: 'Klasik Yeşil Çuha & Maun Ağacı',
      preview: 'from-[#0d422e] via-[#082a1d] to-[#04170f] border-emerald-500/60',
      badge: 'KLASİK',
      cardDesc: 'Klasik Bicycle Mavi Kart Arkası'
    },
    {
      id: 'sakura',
      name: 'Sakura Spirit',
      subtitle: 'Gece Kiraz Çiçeği & Mürdüm Kadife',
      preview: 'from-[#3b0a28] via-[#220625] to-[#120317] border-pink-400/60',
      badge: 'ZARİF',
      cardDesc: 'Sakura Çiçek Monogramı Pembe Kart'
    },
    {
      id: 'luxury_gold',
      name: 'Lüks Varak',
      subtitle: 'Casino Royale & 24k Altın İşleme',
      preview: 'from-[#381408] via-[#21090d] to-[#0d0407] border-amber-500/60',
      badge: 'VIP',
      cardDesc: '24k Altın Folyo & Varak Ejderha'
    },
    {
      id: 'neon_cyber',
      name: 'Neon Cyberpunk',
      subtitle: 'Siber Izgara & Elektrik Lazer Raylar',
      preview: 'from-[#0e3a5c] via-[#1e0b36] to-[#040714] border-cyan-400/70 shadow-[0_0_15px_rgba(34,211,238,0.4)]',
      badge: 'CYBER',
      cardDesc: 'Siber Neon Kart & Hareketli Tarayıcı'
    },
    {
      id: 'ottoman_palace',
      name: 'Saray İhtişamı',
      subtitle: 'Hünkar Bordosu & İznik Çini Altın Varak',
      preview: 'from-[#5c1127] via-[#2e0714] to-[#120206] border-amber-400/70',
      badge: 'PAYİTAHT',
      cardDesc: 'Payitaht Tuğra & Selçuklu Yıldızı Kart'
    },
    {
      id: 'arctic_aurora',
      name: 'Kuzey Işıkları',
      subtitle: 'Buzul Turkuazı & Kutup Aurorası Parıltısı',
      preview: 'from-[#0d4f4f] via-[#07283b] to-[#021019] border-emerald-300/70',
      badge: 'AURORA',
      cardDesc: 'Aurora Kristal & Kutup Yıldızı Kart'
    }
  ];

  const cardBacks: { id: string; name: string; badge: string }[] = [
    { id: 'classic_blue', name: 'Klasik Mavi', badge: 'KLASİK' },
    { id: 'estoril_sport', name: 'Estoril Sport', badge: 'M-POWER' },
    { id: 'alpine_platinum', name: 'Alpine Platinum', badge: 'PLATINUM' },
    { id: 'melbourne_speed', name: 'Melbourne Speed', badge: 'SPEED' },
    { id: 'cyber_neon', name: 'Siber Neon', badge: 'LVL 2' },
    { id: 'gold_dragon', name: 'Altın Ejder', badge: 'LVL 3' },
    { id: 'monaco_royal', name: 'Monaco Royal', badge: 'ROYALE' },
    { id: 'sakura_blossom', name: 'Sakura Çiçeği', badge: 'ZARİF' },
    { id: 'ottoman_tughra', name: 'Payitaht Tuğra', badge: 'LVL 6' },
    { id: 'aurora_crystal', name: 'Kuzey Kristali', badge: 'LVL 7' },
    { id: 'obsidian_flame', name: 'Obsidyen Alev', badge: 'LVL 8' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col glass-panel-glow rounded-3xl p-6 sm:p-7 text-slate-100 shadow-2xl border border-white/15 overflow-hidden">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center text-purple-300">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">{t.settingsTitle}</h2>
            <p className="text-[11px] text-slate-400">{t.settingsSubtitle}</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950/80 rounded-2xl border border-white/10 mb-5 shrink-0">
          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('themes');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'themes' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{t.tabThemes}</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('audio');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'audio' ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{t.tabAudio}</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('rules');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'rules' ? 'bg-purple-500 text-white shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{t.tabRules}</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setActiveTab('privacy');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'privacy' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Privacy' : 'Gizlilik'}</span>
          </button>
        </div>

        {/* Tab Contents (Scrollable Area) */}
        <div className="overflow-y-auto space-y-5 text-sm pr-1 flex-1">
          {/* TAB 1: MASA TEMASI */}
          {activeTab === 'themes' && (
            <div className="space-y-5">
              {/* Masa Teması Seçici */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label className="font-bold text-white flex items-center gap-2 text-xs sm:text-sm">
                    <Palette className="w-4 h-4 text-amber-400" />
                    {t.themeLabel}
                  </label>
                  <span className="text-[11px] text-amber-300 font-mono font-bold">
                    {themes.find(th => th.id === settings.theme)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {themes.map(th => {
                    const lock = isItemLockedByLevel('theme', th.id, userLevel);
                    const isSelected = settings.theme === th.id;
                    return (
                      <button
                        key={th.id}
                        disabled={lock.isLocked}
                        onClick={() => {
                          if (lock.isLocked) return;
                          sound.playClick();
                          const matchingCardBack = getCardBackForTheme(th.id);
                          onUpdateSettings({ theme: th.id, cardBack: matchingCardBack });
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden bg-gradient-to-br ${
                          lock.isLocked
                            ? 'opacity-40 grayscale cursor-not-allowed border-white/5'
                            : 'cursor-pointer hover:opacity-100 hover:border-white/40'
                        } ${th.preview} ${
                          isSelected
                            ? 'ring-2 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)] scale-[1.01]'
                            : !lock.isLocked ? 'opacity-70' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-black text-xs sm:text-sm text-white font-cyber tracking-wide flex items-center gap-1.5">
                            {th.name}
                            {lock.isLocked && <span className="text-[10px] text-amber-300">LVL {lock.requiredLevel}</span>}
                          </span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-white/10 text-slate-200 border border-white/20">
                            {lock.isLocked ? `KİLİTLİ (LVL ${lock.requiredLevel})` : th.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300/80 font-sans">{th.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Temaya Özel Kart Deseni Bilgisi & Özel Kart Arkası Seçici */}
              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400/20 to-orange-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 text-sm shadow-sm">
                      <Layers className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="font-bold text-xs text-white block">
                        {t.autoCardSetTitle}
                      </span>
                      <span className="text-[11px] text-slate-400 block mt-0.5">
                        {themes.find(th => th.id === settings.theme)?.cardDesc || 'Temaya özel el yapımı kart deseni'}
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 text-[10px] font-mono font-bold shrink-0">
                    {t.autoCardSetActive}
                  </span>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <span className="text-[11px] font-bold text-slate-300 block mb-2">
                    {lang === 'en' ? 'Custom Card Back Override:' : 'Özel Kart Arkası Seçimi:'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {cardBacks.map(cb => {
                      const cbLock = isItemLockedByLevel('card_back', cb.id, userLevel);
                      const isSelected = settings.cardBack === cb.id;
                      return (
                        <button
                          key={cb.id}
                          disabled={cbLock.isLocked}
                          onClick={() => {
                            if (cbLock.isLocked) return;
                            sound.playClick();
                            onUpdateSettings({ cardBack: cb.id });
                          }}
                          className={`px-2.5 py-2 rounded-xl border text-left text-xs font-bold transition-all flex items-center justify-between gap-1.5 ${
                            cbLock.isLocked
                              ? 'opacity-40 cursor-not-allowed border-white/5 bg-slate-950/50 text-slate-500'
                              : isSelected
                              ? 'border-amber-400 bg-amber-400/15 text-amber-300 shadow-sm cursor-pointer'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:text-white cursor-pointer'
                          }`}
                        >
                          <span className="truncate">{cb.name}</span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-amber-300/90 shrink-0">
                            {cbLock.isLocked ? `L${cbLock.requiredLevel}` : cb.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SES & DİL */}
          {activeTab === 'audio' && (
            <div className="space-y-4">
              {/* Dil Tercihi (4 Dil: TR, EN, DE, ES) */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-sky-400" />
                  <div>
                    <span className="font-bold text-xs sm:text-sm block text-white">{t.langSelectTitle}</span>
                    <span className="text-[11px] text-slate-400">{t.langSelectSub}</span>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-xl border border-white/10">
                  {(
                    [
                      { id: 'tr', flag: '', label: 'TR' },
                      { id: 'en', flag: '', label: 'EN' },
                      { id: 'de', flag: '', label: 'DE' },
                      { id: 'es', flag: '', label: 'ES' }
                    ] as const
                  ).map(l => (
                    <button
                      key={l.id}
                      onClick={() => {
                        sound.playClick();
                        setLanguage(l.id);
                        setLang(l.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        lang === l.id ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{l.flag}</span>
                      <span>{l.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Master Ses Efektleri */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {settings.soundEnabled ? (
                      <Volume2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-rose-400" />
                    )}
                    <div>
                      <span className="font-bold text-xs sm:text-sm block text-white">{t.sfxTitle}</span>
                      <span className="text-[11px] text-slate-400">{t.sfxDesc}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const newVal = !settings.soundEnabled;
                      sound.setEnabled(newVal);
                      if (newVal) sound.playClick();
                      onUpdateSettings({ soundEnabled: newVal });
                    }}
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      settings.soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Volume Slider */}
                {settings.soundEnabled && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span className="font-medium">{t.sfxVolume}</span>
                      <span className="font-mono font-bold text-emerald-300">{Math.round(settings.sfxVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.sfxVolume}
                      onChange={e => {
                        const vol = parseFloat(e.target.value);
                        sound.setVolume(vol);
                        onUpdateSettings({ sfxVolume: vol });
                      }}
                      className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Background Ambience Selector */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm text-white block">{t.ambienceTitle}</span>
                    <span className="text-[11px] text-slate-400">{t.ambienceDesc}</span>
                  </div>
                  <span className="text-xs text-purple-300 font-mono font-bold">
                    {settings.ambience === 'cafe'
                      ? `${t.ambCafe}`
                      : settings.ambience === 'rain'
                      ? `${t.ambRain}`
                      : settings.ambience === 'jazz'
                      ? `${t.ambJazz}`
                      : settings.ambience === 'lofi'
                      ? `${t.ambLofi || 'Lo-Fi Gece'}`
                      : `${t.ambNone}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'none', label: t.ambNone, icon: '🔇' },
                    { id: 'cafe', label: t.ambCafe, icon: '☕' },
                    { id: 'rain', label: t.ambRain, icon: '🌧️' },
                    { id: 'jazz', label: t.ambJazz, icon: '🎷' },
                    { id: 'lofi', label: t.ambLofi || 'Lo-Fi', icon: '🎧' }
                  ].map(amb => (
                    <button
                      key={amb.id}
                      onClick={() => {
                        sound.playClick();
                        const nextAmb = amb.id as AmbienceType;
                        sound.setAmbience(nextAmb);
                        onUpdateSettings({ ambience: nextAmb });
                      }}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        settings.ambience === amb.id
                          ? 'border-purple-400 bg-purple-500/25 text-white shadow-md'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{amb.icon}</span>
                      <span>{amb.label}</span>
                    </button>
                  ))}
                </div>

                {settings.ambience !== 'none' && (
                  <div className="space-y-1 pt-2 border-t border-white/10">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>{t.ambienceVolume}</span>
                      <span className="font-mono font-bold text-purple-300">
                        {Math.round((settings.ambienceVolume ?? 0.25) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={settings.ambienceVolume ?? 0.25}
                      onChange={e => {
                        const vol = parseFloat(e.target.value);
                        sound.setAmbienceVolume(vol);
                        onUpdateSettings({ ambienceVolume: vol });
                      }}
                      className="w-full accent-purple-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: OYUN KURALLARI & FX */}
          {activeTab === 'rules' && (
            <div className="space-y-4">
              {/* Hedef Puan */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    {t.targetScoreTitle}
                  </span>
                  <span className="text-xs font-mono text-amber-300 font-bold">
                    {settings.targetScore}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {[51, 101, 151, 201].map(pts => (
                    <button
                      key={pts}
                      onClick={() => {
                        sound.playClick();
                        onUpdateSettings({ targetScore: pts });
                      }}
                      className={`py-2 rounded-xl text-xs font-black font-cyber transition-all cursor-pointer ${
                        settings.targetScore === pts
                          ? 'bg-amber-400 text-slate-950 shadow-md scale-[1.02]'
                          : 'bg-white/5 border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {pts}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bot Zorluğu */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    {t.aiDifficultyTitle}
                  </span>
                  <span className="text-xs text-cyan-300 font-bold">
                    {settings.aiDifficulty === 'hard'
                      ? t.aiHard
                      : settings.aiDifficulty === 'medium'
                      ? t.aiMedium
                      : t.aiEasy}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {(
                    [
                      { id: 'easy', label: t.aiEasy },
                      { id: 'medium', label: t.aiMedium },
                      { id: 'hard', label: t.aiHard }
                    ] as const
                  ).map(b => (
                    <button
                      key={b.id}
                      onClick={() => {
                        sound.playClick();
                        onUpdateSettings({ aiDifficulty: b.id as AIDifficulty });
                      }}
                      className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        settings.aiDifficulty === b.id
                          ? 'bg-cyan-500 text-slate-950 font-black shadow-md scale-[1.02]'
                          : 'bg-white/5 border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5'e Basmalı & Görsel FX Toggles */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-3.5">
                {/* 5'e Basmalı Toggle */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Flame className="w-4 h-4 text-amber-400" />
                      {t.fiveRule}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t.fiveRuleDesc}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onUpdateSettings({ fiveRuleEnabled: !settings.fiveRuleEnabled });
                    }}
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      settings.fiveRuleEnabled ? 'bg-amber-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.fiveRuleEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-white/10 pt-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      {t.dealTempo}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t.dealTempoDesc}
                    </span>
                  </div>
                  <div className="flex bg-slate-950 border border-white/15 p-1 rounded-xl gap-1 shrink-0">
                    {[
                      { id: 'fast', label: t.dealFast },
                      { id: 'normal', label: t.dealNormal },
                      { id: 'cinematic', label: t.dealCinematic }
                    ].map(speed => (
                      <button
                        key={speed.id}
                        onClick={() => {
                          sound.playClick();
                          onUpdateSettings({ dealSpeed: speed.id as GameSettings['dealSpeed'] });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          (settings.dealSpeed || 'cinematic') === speed.id
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {speed.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Activity className="w-4 h-4 text-pink-400" />
                      {t.screenShake}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t.screenShakeDesc}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onUpdateSettings({ screenShake: !settings.screenShake });
                    }}
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      settings.screenShake ? 'bg-pink-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.screenShake ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-white/10 pt-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      {t.particleEffects}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {t.particleEffectsDesc}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onUpdateSettings({ particlesEnabled: !settings.particlesEnabled });
                    }}
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      settings.particlesEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.particlesEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                <div className="border-t border-white/10 pt-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Cpu className="w-4 h-4 text-cyan-400" />
                      {lang === 'en' ? 'Graphics Quality' : 'Grafik Kalitesi'}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {lang === 'en' ? '3D card physics & particle density' : '3B kart fiziği ve parçacık yoğunluğu'}
                    </span>
                  </div>
                  <div className="flex bg-slate-950 border border-white/15 p-1 rounded-xl gap-1 shrink-0">
                    {(
                      [
                        { id: 'auto', label: lang === 'en' ? 'Auto' : 'Oto' },
                        { id: 'low', label: lang === 'en' ? 'Low' : 'Düşük' },
                        { id: 'medium', label: lang === 'en' ? 'Med' : 'Orta' },
                        { id: 'high', label: lang === 'en' ? 'High' : 'Yüksek' }
                      ] as const
                    ).map(q => (
                      <button
                        key={q.id}
                        onClick={() => {
                          sound.playClick();
                          onUpdateSettings({ graphicsQuality: q.id as GraphicsQuality });
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          (settings.graphicsQuality || 'auto') === q.id
                            ? 'bg-cyan-400 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border-t border-white/10 pt-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-white">
                      <Sparkles className="w-4 h-4 text-violet-400" />
                      {lang === 'en' ? 'Reduce Motion' : 'Hareketi Azalt'}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {lang === 'en'
                        ? 'Skip long flights and shakes; cards snap into place'
                        : 'Uzun uçuşları ve sarsıntıları atla; kartlar yerine oturur'}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      sound.playClick();
                      onUpdateSettings({ reduceMotion: !settings.reduceMotion });
                    }}
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      settings.reduceMotion ? 'bg-violet-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.reduceMotion ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GİZLİLİK & VERİ YÖNETİMİ */}
          {activeTab === 'privacy' && (
            <div className="space-y-4">
              {/* Privacy Policy Info Card */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs sm:text-sm">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Privacy & Data Protection (KVKK / GDPR)' : 'Gizlilik & Veri Güvenliği (KVKK / GDPR)'}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {lang === 'en'
                    ? `${BRAND_NAME} uses anonymous Firebase authentication solely for live multiplayer synchronization and friend codes. No email, phone number, or personal identity is collected. Your match history and preferences are stored locally on your device, and your public profile card is synced under your 6-digit friend code.`
                    : `${BRAND_NAME} yalnızca canlı çok oyunculu oda senkronizasyonu ve arkadaş kodu eşleşmesi için anonim Firebase kimlik doğrulaması kullanır. E-posta, telefon veya kişisel kimlik bilgisi toplanmaz. Maç geçmişiniz ve tercihleriniz cihazınızda yerel olarak saklanır; genel profil kartınız ise 6 haneli arkadaş kodunuz altında senkronize edilir.`}
                </p>
              </div>

              {/* Export Data */}
              <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-xs sm:text-sm text-white block">
                    {lang === 'en' ? 'Download My Data (JSON)' : 'Verilerimi İndir (JSON)'}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    {lang === 'en'
                      ? 'Export your profile stats, match history, friends, and settings'
                      : 'Profil istatistiklerinizi, maç geçmişinizi ve ayarlarınızı dışa aktarın'}
                  </span>
                </div>
                <button
                  onClick={() => {
                    sound.playClick();
                    exportUserDataAsJson();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Export JSON' : 'JSON İndir'}</span>
                </button>
              </div>

              {/* Delete Account & Remote Data */}
              <div className="bg-rose-950/30 border border-rose-500/30 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-xs sm:text-sm text-rose-300 block">
                      {lang === 'en' ? 'Delete Account & All Data' : 'Hesabımı ve Verilerimi Sil'}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      {lang === 'en'
                        ? 'Permanently removes your Firebase profile, presence, and local storage'
                        : 'Firebase profilinizi, çevrimiçi kaydınızı ve yerel verilerinizi kalıcı olarak siler'}
                    </span>
                  </div>
                  {!confirmDeleteOpen && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        setConfirmDeleteOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-300 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Delete' : 'Hesabı Sil'}</span>
                    </button>
                  )}
                </div>

                {confirmDeleteOpen && (
                  <div className="p-3 rounded-xl bg-black/50 border border-rose-500/40 space-y-2.5">
                    <p className="text-xs text-rose-200 font-semibold">
                      {lang === 'en'
                        ? 'Are you sure? This action cannot be undone and all XP, achievements, and friends will be wiped.'
                        : 'Emin misiniz? Bu işlem geri alınamaz; tüm seviye, başarım ve arkadaş listeniz sıfırlanır.'}
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        disabled={isDeletingAccount}
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        {lang === 'en' ? 'Cancel' : 'Vazgeç'}
                      </button>
                      <button
                        disabled={isDeletingAccount}
                        onClick={async () => {
                          setIsDeletingAccount(true);
                          sound.playClick();
                          // Leave the guild first: the rules need the profile record to authorise it.
                          await leaveGuild(getUserProfile());
                          const fresh = await deleteAccountAndRemoteData();
                          setIsDeletingAccount(false);
                          setConfirmDeleteOpen(false);
                          if (onProfileReset) onProfileReset(fresh);
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                      >
                        {isDeletingAccount
                          ? lang === 'en'
                            ? 'Deleting...'
                            : 'Siliniyor...'
                          : lang === 'en'
                          ? 'Yes, Delete Everything'
                          : 'Evet, Tümünü Sil'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Save & Return Button */}
        <div className="mt-5 pt-3 border-t border-white/10 shrink-0">
          <button
            onClick={handleClose}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white font-bold text-xs transition-colors cursor-pointer"
          >
            {t.saveSettings}
          </button>
        </div>
      </div>
    </div>
  );
};
