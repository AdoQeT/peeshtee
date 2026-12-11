import React, { useState } from 'react';
import { BRAND_NAME } from '../config/brand';
import {
  UserProfile,
  PRESET_AVATARS,
  getAvatarPreset,
  saveUserProfile,
  getUserProfile,
  isGuestName,
  claimUniqueFriendCode
} from '../features/profile/profileManager';
import { AvatarBadge } from './AvatarBadge';
import { Sparkles, Play, Check } from 'lucide-react';
import { sound } from '../core/audio/soundEngine';
import { getLanguage, Language } from '../utils/i18n';

interface WelcomeModalProps {
  isOpen: boolean;
  profile: UserProfile;
  onComplete: (updatedProfile: UserProfile) => void;
}

const WELCOME_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    avatarLabel: string;
    startBtn: string;
    continueGuest: string;
    errShort: string;
    errReserved: string;
  }
> = {
  tr: {
    title: 'HOŞ GELDİN!',
    subtitle: 'Profilini oluştur ve sıralamada yerini al',
    nameLabel: 'Oyuncu Adın (Nickname):',
    namePlaceholder: 'Adını veya lakabını yaz...',
    avatarLabel: 'Avatarını Seç:',
    startBtn: 'PROFİLİ OLUŞTUR',
    continueGuest: 'Konuk olarak devam et',
    errShort: 'Lütfen en az 2 karakterden oluşan bir takma ad belirleyin!',
    errReserved: 'Bu isim konuk hesapları için ayrılmıştır. Farklı bir isim seçin.'
  },
  en: {
    title: 'WELCOME!',
    subtitle: 'Create your profile and join the leaderboard',
    nameLabel: 'Player Name (Nickname):',
    namePlaceholder: 'Enter your name or nickname...',
    avatarLabel: 'Choose Avatar:',
    startBtn: 'CREATE PROFILE',
    continueGuest: 'Continue as guest',
    errShort: 'Please enter a nickname with at least 2 characters!',
    errReserved: 'This name is reserved for guest accounts. Please pick another.'
  },
  de: {
    title: 'WILLKOMMEN!',
    subtitle: 'Erstelle dein Profil und tritt der Bestenliste bei',
    nameLabel: 'Spielername (Nickname):',
    namePlaceholder: 'Name oder Spitzname eingeben...',
    avatarLabel: 'Avatar wählen:',
    startBtn: 'PROFIL ERSTELLEN',
    continueGuest: 'Als Gast fortfahren',
    errShort: 'Bitte gib mindestens 2 Zeichen ein!',
    errReserved: 'Dieser Name ist für Gastkonten reserviert.'
  },
  es: {
    title: '¡BIENVENIDO!',
    subtitle: 'Crea tu perfil y únete a la clasificación',
    nameLabel: 'Nombre de jugador:',
    namePlaceholder: 'Escribe tu nombre o apodo...',
    avatarLabel: 'Elige tu avatar:',
    startBtn: 'CREAR PERFIL',
    continueGuest: 'Continuar como invitado',
    errShort: '¡Introduce al menos 2 caracteres!',
    errReserved: 'Este nombre está reservado para cuentas de invitado.'
  }
};

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  profile,
  onComplete
}) => {
  const [name, setName] = useState('');
  const [selectedAvatarId, setSelectedAvatarId] = useState(profile.avatarId || 'wolf');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const lang = getLanguage();
  const c = WELCOME_COPY[lang] || WELCOME_COPY.tr;
  const currentPreset = getAvatarPreset(selectedAvatarId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || cleanName.length < 2) {
      setErrorMsg(c.errShort);
      return;
    }
    if (isGuestName(cleanName)) {
      setErrorMsg(c.errReserved);
      return;
    }

    sound.playMatchSweep();
    const updated: UserProfile = {
      ...profile,
      name: cleanName,
      isGuest: false,
      avatarId: selectedAvatarId,
      customTitle: currentPreset.title
    };

    saveUserProfile(updated);
    claimUniqueFriendCode(updated).catch(() => {});
    try {
      localStorage.setItem('deckly_onboarding_completed', 'true');
    } catch {}

    onComplete(getUserProfile());
  };

  const handleContinueAsGuest = () => {
    sound.playClick();
    const guestProfile: UserProfile = {
      ...profile,
      name: 'Guest',
      isGuest: true,
      avatarId: selectedAvatarId,
      customTitle: currentPreset.title
    };

    saveUserProfile(guestProfile);
    try {
      localStorage.setItem('deckly_onboarding_completed', 'true');
    } catch {}

    onComplete(getUserProfile());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl bg-[#0c0f14] border border-white/15 shadow-2xl">
        {/* Banner */}
        <div className="px-6 py-5 border-b border-white/10 bg-white/[0.03] text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[11px] uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{BRAND_NAME} • v{__APP_VERSION__}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {c.title}
          </h2>
          <p className="text-xs text-white/55 mt-1">
            {c.subtitle}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* Avatar Preview */}
          <div className="flex flex-col items-center text-center">
            <AvatarBadge avatarId={selectedAvatarId} size="lg" />
            <span className="text-xs font-bold text-emerald-300 mt-2">
              {currentPreset.name}
            </span>
            <span className="text-[11px] text-white/45 italic">
              "{currentPreset.title}"
            </span>
          </div>

          {/* Name Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-white/80">
              {c.nameLabel}
            </label>
            <input
              type="text"
              maxLength={18}
              value={name}
              onChange={e => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={c.namePlaceholder}
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/15 text-white font-semibold text-sm focus:outline-none focus:border-emerald-500 transition-colors"
              autoFocus
            />
            {errorMsg && (
              <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>
            )}
          </div>

          {/* Quick Avatar Grid */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-white/70">
              {c.avatarLabel}
            </label>
            <div className="grid grid-cols-6 gap-2 max-h-36 overflow-y-auto p-1.5 rounded-2xl bg-white/[0.03] border border-white/10">
              {PRESET_AVATARS.slice(0, 12).map(av => {
                const isSelected = selectedAvatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSelectedAvatarId(av.id);
                    }}
                    className={`relative p-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/20 border-2 border-emerald-400 scale-105'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/10'
                    }`}
                  >
                    <AvatarBadge avatarId={av.id} size="xs" />
                    {isSelected && (
                      <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 text-neutral-950 flex items-center justify-center shadow">
                        <Check className="w-2 h-2 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit CTA */}
          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer min-h-[48px]"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{c.startBtn}</span>
          </button>

          {/* Subtle bottom-right Guest link */}
          <div className="flex justify-end pt-0.5">
            <button
              type="button"
              onClick={handleContinueAsGuest}
              className="text-xs text-white/45 hover:text-white/80 underline underline-offset-4 transition-colors cursor-pointer py-1 px-1"
            >
              {c.continueGuest}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
