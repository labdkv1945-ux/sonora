import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AudioQuality,
  DensityMode,
  EqPreset,
  EqSettings,
  PlayerLayout,
  ThemeMode,
  VisualizerSettings,
} from '../types/music';
import { ACCENT_PRESETS, DEFAULT_EQ_PRESETS } from '../utils/constants';
import { audioEngine } from '../services/playback/audioEngine';

interface SettingsState {
  theme: ThemeMode;
  accentId: string;
  blurIntensity: number; // 0 - 32
  ambientBackground: boolean;
  density: DensityMode;
  reducedAnimations: boolean;
  playerLayout: PlayerLayout;
  lyricsFontSize: 'sm' | 'md' | 'lg' | 'xl';

  audioQuality: AudioQuality;
  playbackSpeed: number;
  autoplay: boolean;
  crossfadeSeconds: number;
  gapless: boolean;
  rememberPosition: boolean;
  volume: number;
  muted: boolean;

  eq: EqSettings;
  visualizer: VisualizerSettings;

  setTheme: (theme: ThemeMode) => void;
  setAccentId: (id: string) => void;
  setBlurIntensity: (px: number) => void;
  setAmbientBackground: (on: boolean) => void;
  setDensity: (density: DensityMode) => void;
  setReducedAnimations: (on: boolean) => void;
  setPlayerLayout: (layout: PlayerLayout) => void;
  setLyricsFontSize: (size: 'sm' | 'md' | 'lg' | 'xl') => void;
  setAudioQuality: (q: AudioQuality) => void;
  setPlaybackSpeed: (speed: number) => void;
  setAutoplay: (on: boolean) => void;
  setCrossfadeSeconds: (s: number) => void;
  setGapless: (on: boolean) => void;
  setRememberPosition: (on: boolean) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;

  setEqEnabled: (enabled: boolean) => void;
  setEqPreamp: (db: number) => void;
  setEqBandGain: (index: number, db: number) => void;
  applyEqPreset: (presetId: string) => void;
  saveCustomEqPreset: (name: string) => void;
  deleteCustomEqPreset: (id: string) => void;
  resetEq: () => void;

  updateVisualizer: (partial: Partial<VisualizerSettings>) => void;
  applyDomTheme: () => void;
  resetAllSettings: () => void;
}

const initialEq: EqSettings = {
  enabled: false,
  preampDb: 0,
  activePresetId: 'flat',
  gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  customPresets: [],
};

const initialVisualizer: VisualizerSettings = {
  enabled: true,
  mode: 'bars',
  sensitivity: 1.1,
  speed: 1.0,
  colorMode: 'accent',
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      accentId: 'violet',
      blurIntensity: 18,
      ambientBackground: true,
      density: 'comfortable',
      reducedAnimations: false,
      playerLayout: 'default',
      lyricsFontSize: 'lg',

      audioQuality: 'auto',
      playbackSpeed: 1,
      autoplay: true,
      crossfadeSeconds: 0,
      gapless: true,
      rememberPosition: true,
      volume: 0.85,
      muted: false,

      eq: initialEq,
      visualizer: initialVisualizer,

      setTheme: (theme) => {
        set({ theme });
        get().applyDomTheme();
      },
      setAccentId: (accentId) => {
        set({ accentId });
        get().applyDomTheme();
      },
      setBlurIntensity: (blurIntensity) => {
        set({ blurIntensity });
        get().applyDomTheme();
      },
      setAmbientBackground: (ambientBackground) => set({ ambientBackground }),
      setDensity: (density) => {
        set({ density });
        get().applyDomTheme();
      },
      setReducedAnimations: (reducedAnimations) => set({ reducedAnimations }),
      setPlayerLayout: (playerLayout) => set({ playerLayout }),
      setLyricsFontSize: (lyricsFontSize) => set({ lyricsFontSize }),
      setAudioQuality: (audioQuality) => set({ audioQuality }),
      setPlaybackSpeed: (playbackSpeed) => {
        const clamped = Math.max(0.5, Math.min(2, playbackSpeed));
        set({ playbackSpeed: clamped });
        audioEngine.setPlaybackRate(clamped);
      },
      setAutoplay: (autoplay) => set({ autoplay }),
      setCrossfadeSeconds: (crossfadeSeconds) => set({ crossfadeSeconds }),
      setGapless: (gapless) => set({ gapless }),
      setRememberPosition: (rememberPosition) => set({ rememberPosition }),
      setVolume: (v) => {
        const volume = Math.max(0, Math.min(1, v));
        set({ volume, muted: volume === 0 });
        audioEngine.setVolume(volume);
      },
      toggleMute: () => {
        const { muted, volume } = get();
        const nextMuted = !muted;
        set({ muted: nextMuted });
        audioEngine.setVolume(nextMuted ? 0 : volume || 0.7);
      },

      setEqEnabled: (enabled) => {
        const eq = { ...get().eq, enabled };
        set({ eq });
        audioEngine.applyEq(eq);
      },
      setEqPreamp: (preampDb) => {
        const eq = { ...get().eq, preampDb: Math.max(-12, Math.min(12, preampDb)), activePresetId: 'custom' };
        set({ eq });
        audioEngine.applyEq(eq);
      },
      setEqBandGain: (index, db) => {
        const gains = [...get().eq.gains];
        gains[index] = Math.max(-12, Math.min(12, db));
        const eq = { ...get().eq, gains, activePresetId: 'custom' };
        set({ eq });
        audioEngine.applyEq(eq);
      },
      applyEqPreset: (presetId) => {
        const all: EqPreset[] = [...DEFAULT_EQ_PRESETS, ...get().eq.customPresets];
        const preset = all.find((p) => p.id === presetId);
        if (!preset) return;
        const eq = { ...get().eq, activePresetId: preset.id, preampDb: preset.preampDb, gains: [...preset.gains] };
        set({ eq });
        audioEngine.applyEq(eq);
      },
      saveCustomEqPreset: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const preset: EqPreset = {
          id: `custom-${Date.now()}`,
          name: trimmed.slice(0, 32),
          preampDb: get().eq.preampDb,
          gains: [...get().eq.gains],
          isCustom: true,
        };
        const eq = {
          ...get().eq,
          activePresetId: preset.id,
          customPresets: [...get().eq.customPresets, preset],
        };
        set({ eq });
      },
      deleteCustomEqPreset: (id) => {
        const eq = {
          ...get().eq,
          customPresets: get().eq.customPresets.filter((p) => p.id !== id),
          activePresetId: get().eq.activePresetId === id ? 'custom' : get().eq.activePresetId,
        };
        set({ eq });
      },
      resetEq: () => {
        const eq = { ...get().eq, preampDb: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], activePresetId: 'flat' };
        set({ eq });
        audioEngine.applyEq(eq);
      },

      updateVisualizer: (partial) => set({ visualizer: { ...get().visualizer, ...partial } }),

      applyDomTheme: () => {
        if (typeof document === 'undefined') return;
        const { theme, accentId, blurIntensity, density } = get();
        const root = document.documentElement;
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const isDark = theme === 'dark' || theme === 'amoled' || (theme === 'system' && prefersDark);

        root.classList.toggle('dark', isDark);
        root.classList.toggle('theme-amoled', theme === 'amoled');
        root.setAttribute('data-density', density);

        const accent = ACCENT_PRESETS.find((a) => a.id === accentId) ?? ACCENT_PRESETS[0];
        if (isDark) {
          root.style.setProperty('--accent-primary', accent.darkPrimary);
          root.style.setProperty('--accent-secondary', accent.darkSecondary);
          root.style.setProperty('--accent-soft', accent.darkSoft);
          root.style.setProperty('--accent-contrast', '#09090D');
        } else {
          root.style.setProperty('--accent-primary', accent.lightPrimary);
          root.style.setProperty('--accent-secondary', accent.lightSecondary);
          root.style.setProperty('--accent-soft', accent.darkPrimary);
          root.style.setProperty('--accent-contrast', '#FFFFFF');
        }
        root.style.setProperty('--blur-intensity', `${Math.max(0, Math.min(32, blurIntensity))}px`);

        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
          metaTheme.setAttribute('content', theme === 'amoled' ? '#000000' : isDark ? '#09090D' : '#F6F6F9');
        }
      },

      resetAllSettings: () => {
        set({
          theme: 'dark',
          accentId: 'violet',
          blurIntensity: 18,
          ambientBackground: true,
          density: 'comfortable',
          reducedAnimations: false,
          playerLayout: 'default',
          lyricsFontSize: 'lg',
          audioQuality: 'auto',
          playbackSpeed: 1,
          autoplay: true,
          crossfadeSeconds: 0,
          gapless: true,
          rememberPosition: true,
          volume: 0.85,
          muted: false,
          eq: initialEq,
          visualizer: initialVisualizer,
        });
        audioEngine.applyEq(initialEq);
        audioEngine.setPlaybackRate(1);
        get().applyDomTheme();
      },
    }),
    {
      name: 'sonora-settings-v1',
      onRehydrateStorage: () => (state) => {
        state?.applyDomTheme();
        if (state?.eq) audioEngine.applyEq(state.eq);
      },
    },
  ),
);
