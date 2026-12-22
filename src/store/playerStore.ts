import { create } from 'zustand';
import type { LyricsResult, StreamResolution, Track } from '../types/music';
import { fetchNextTracks, fetchTrackLyrics } from '../services/innertube/api';
import { audioEngine } from '../services/playback/audioEngine';
import { inspectLocalAudioFile } from '../services/playback/audioMetadata';
import { handlePlaybackError } from '../services/playback/playbackApi';
import {
  BackendResolverProvider,
  DirectSourceProvider,
} from '../services/playback/provider';
import { createDefaultProviderRegistry } from '../services/playback/providerRegistry';
import { useLibraryStore } from './libraryStore';
import { useQueueStore } from './queueStore';
import { useSettingsStore } from './settingsStore';
import { useUIStore } from './uiStore';

const directProvider = new DirectSourceProvider();
const backendProvider = new BackendResolverProvider();
const providerRegistry = createDefaultProviderRegistry(directProvider, backendProvider);

const POSITION_KEY = 'sonora-playback-position-v1';

function savePosition(trackId: string, seconds: number) {
  try {
    localStorage.setItem(POSITION_KEY, JSON.stringify({ trackId, seconds }));
  } catch {
    // ignore
  }
}

function loadPosition(trackId: string): number {
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { trackId?: string; seconds?: number };
    return parsed.trackId === trackId && typeof parsed.seconds === 'number' ? parsed.seconds : 0;
  } catch {
    return 0;
  }
}

interface PlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  graphConnected: boolean;
  graphReason: string;
  playbackError: string | null;
  playbackResolution: StreamResolution | null;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  activeProvider: string;

  initEngine: () => () => void;
  playTrack: (track: Track, newQueue?: Track[], startIndex?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  playNext: (manual?: boolean) => Promise<void>;
  playPrev: () => Promise<void>;
  seek: (seconds: number) => void;
  loadLocalFiles: (files: FileList | File[]) => Promise<void>;
  loadDirectUrlTrack: (opts: { title: string; artist: string; url: string; album?: string; customLyrics?: string }) => Promise<void>;
  attachCustomLyrics: (lrcText: string) => void;
  retryCurrentTrack: () => Promise<void>;
  dismissError: () => void;
}

let sessionStartTrackedFor: string | null = null;
let lastRecordedSeconds = 0;
let streamRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let refreshedTrackIds = new Set<string>();

function clearStreamRefreshTimer() {
  if (streamRefreshTimer) {
    clearTimeout(streamRefreshTimer);
    streamRefreshTimer = null;
  }
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  isPlaying: false,
  isLoading: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  buffered: 0,
  graphConnected: false,
  graphReason: 'No audio stream loaded.',
  playbackError: null,
  playbackResolution: null,
  lyrics: null,
  lyricsLoading: false,
  activeProvider: 'none',

  initEngine: () => {
    const unsubSnap = audioEngine.subscribe((snap) => {
      const current = get().currentTrack;
      set({
        currentTime: snap.currentTime,
        duration: snap.duration || current?.durationSeconds || 0,
        buffered: snap.buffered,
        isPlaying: snap.isPlaying,
        isBuffering: snap.isBuffering,
        graphConnected: snap.graphConnected,
        graphReason: snap.graphReason,
      });
      if (current && snap.currentTime > 1) {
        lastRecordedSeconds = snap.currentTime;
        if (useSettingsStore.getState().rememberPosition) {
          savePosition(current.id, snap.currentTime);
        }
      }
    });

    const unsubEnd = audioEngine.onEnded(() => {
      const current = get().currentTrack;
      if (current) {
        useLibraryStore.getState().recordHistory(current, get().duration || lastRecordedSeconds, true);
      }
      void get().playNext(false);
    });

    const unsubErr = audioEngine.onError((message) => {
      const current = get().currentTrack;
      const resolution = get().playbackResolution;
      if (
        current &&
        !current.localSourceUrl &&
        resolution?.available &&
        !refreshedTrackIds.has(current.id)
      ) {
        refreshedTrackIds.add(current.id);
        void backendProvider
          .refreshStream(current, useSettingsStore.getState().audioQuality)
          .then(async (fresh) => {
            if (get().currentTrack?.id !== current.id) return;
            if (fresh.available && fresh.streamUrl) {
              const s = useSettingsStore.getState();
              set({ playbackResolution: fresh, playbackError: null });
              await audioEngine.loadAndPlay(fresh.streamUrl, {
                corsEnabled: Boolean(fresh.corsEnabled),
                startAt: get().currentTime > 1 ? get().currentTime : 0,
                volume: s.muted ? 0 : s.volume,
                speed: s.playbackSpeed,
              });
              return;
            }
            const handled = handlePlaybackError({ code: 'REFRESH_FAILED', message: fresh.message || message });
            set({ playbackError: handled.message, isLoading: false, isPlaying: false });
          })
          .catch((err) => {
            const handled = handlePlaybackError(err);
            set({ playbackError: handled.message, isLoading: false, isPlaying: false });
          });
        return;
      }
      const handled = handlePlaybackError({ code: 'AUDIO_ELEMENT_ERROR', message });
      set({ playbackError: handled.message, isLoading: false, isPlaying: false });
    });

    audioEngine.bindMediaSession({
      onPlay: () => void get().togglePlayPause(),
      onPause: () => audioEngine.pause(),
      onNext: () => void get().playNext(true),
      onPrev: () => void get().playPrev(),
      onSeek: (t) => get().seek(t),
    });

    return () => {
      clearStreamRefreshTimer();
      unsubSnap();
      unsubEnd();
      unsubErr();
    };
  },

  playTrack: async (track, newQueue, startIndex) => {
    const prev = get().currentTrack;
    if (prev && sessionStartTrackedFor === prev.id && lastRecordedSeconds >= 5) {
      void useLibraryStore.getState().recordHistory(prev, lastRecordedSeconds, false);
    }

    if (newQueue && newQueue.length > 0) {
      const idx = typeof startIndex === 'number' ? startIndex : Math.max(0, newQueue.findIndex((t) => t.id === track.id));
      useQueueStore.getState().setQueue(newQueue, idx);
    } else {
      const q = useQueueStore.getState();
      const existingIdx = q.items.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        q.setCurrentIndex(existingIdx);
      } else {
        q.setQueue([track], 0);
      }
    }

    set({
      currentTrack: track,
      isLoading: true,
      playbackError: null,
      playbackResolution: null,
      lyrics: null,
      lyricsLoading: true,
      currentTime: 0,
      duration: track.durationSeconds || 0,
    });
    clearStreamRefreshTimer();
    refreshedTrackIds.delete(track.id);
    sessionStartTrackedFor = track.id;
    lastRecordedSeconds = 0;
    audioEngine.updateMediaMetadata(track);

    // Fetch real lyrics in parallel
    void fetchTrackLyrics(track).then((lyrics) => {
      if (get().currentTrack?.id === track.id) {
        set({ lyrics, lyricsLoading: false });
      }
    });

    // If autoplay and single track queue, fetch real up-next tracks from InnerTube
    if (!track.isLocalFile && !track.localSourceUrl && useSettingsStore.getState().autoplay) {
      const q = useQueueStore.getState();
      if (q.items.length <= 1) {
        void fetchNextTracks(track.id).then((related) => {
          const filtered = related.filter((r) => r.id !== track.id);
          if (filtered.length > 0 && useQueueStore.getState().items.length <= 1) {
            useQueueStore.getState().setQueue([track, ...filtered], 0);
          }
        });
      }
    }

    const settings = useSettingsStore.getState();
    const provider = providerRegistry.selectForTrack(track);
    if (!provider) {
      audioEngine.stop();
      set({
        isLoading: false,
        isPlaying: false,
        activeProvider: 'none',
        playbackResolution: {
          available: false,
          provider: 'none',
          reason: 'unavailable',
          message:
            'Belum ada sumber pemutaran aktif untuk lagu ini. Anda dapat memutar file audio lokal (termasuk FLAC 16/24-bit) kapan saja.',
        },
        playbackError:
          'Belum ada sumber pemutaran aktif untuk lagu ini. Anda dapat memutar file audio lokal (termasuk FLAC 16/24-bit) kapan saja.',
      });
      return;
    }
    const resolution = await provider.getStream(track, settings.audioQuality);

    if (get().currentTrack?.id !== track.id) return;

    set({ playbackResolution: resolution, activeProvider: resolution.provider || provider.name });

    if (!resolution.available || !resolution.streamUrl) {
      audioEngine.stop();
      set({
        isLoading: false,
        isPlaying: false,
        playbackError: resolution.message || 'Audio stream is unavailable for this track.',
      });
      return;
    }

    // Schedule proactive stream refresh shortly before expiry when supported
    if (!track.localSourceUrl && resolution.expiresAt) {
      const delayMs = resolution.expiresAt - Date.now() - 30_000;
      if (delayMs > 5_000) {
        streamRefreshTimer = setTimeout(() => {
          const active = get().currentTrack;
          if (!active || active.id !== track.id) return;
          void backendProvider
            .refreshStream(active, useSettingsStore.getState().audioQuality)
            .then(async (fresh) => {
              if (get().currentTrack?.id !== track.id || !fresh.available || !fresh.streamUrl) return;
              const currentSettings = useSettingsStore.getState();
              const resumeTime = get().currentTime;
              set({ playbackResolution: fresh });
              if (get().isPlaying) {
                await audioEngine.loadAndPlay(fresh.streamUrl, {
                  corsEnabled: Boolean(fresh.corsEnabled),
                  startAt: resumeTime > 0 ? resumeTime : 0,
                  volume: currentSettings.muted ? 0 : currentSettings.volume,
                  speed: currentSettings.playbackSpeed,
                });
              }
            })
            .catch(() => {
              // Playback error handler will notify the user if the stream eventually fails
            });
        }, delayMs);
      }
    }

    try {
      const resumeAt = settings.rememberPosition ? loadPosition(track.id) : 0;
      await audioEngine.loadAndPlay(resolution.streamUrl, {
        corsEnabled: Boolean(resolution.corsEnabled),
        startAt: resumeAt > 3 && resumeAt < (track.durationSeconds || 9999) - 5 ? resumeAt : 0,
        volume: settings.muted ? 0 : settings.volume,
        speed: settings.playbackSpeed,
      });
      set({ isLoading: false, playbackError: null });
      void useLibraryStore.getState().recordHistory(track, 0, false);
    } catch (err) {
      const handled = handlePlaybackError(err);
      set({
        isLoading: false,
        isPlaying: false,
        playbackError: handled.message,
      });
    }
  },

  togglePlayPause: async () => {
    const { currentTrack, isPlaying, playbackResolution } = get();
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
      return;
    }
    if (playbackResolution?.available && playbackResolution.streamUrl) {
      try {
        await audioEngine.play();
        set({ playbackError: null });
        return;
      } catch {
        // Fall through to retry resolving
      }
    }
    await get().retryCurrentTrack();
  },

  playNext: async (manual = true) => {
    const q = useQueueStore.getState();
    const nextIdx = q.getNextIndex(manual);
    if (nextIdx < 0 || !q.items[nextIdx]) return;
    q.setCurrentIndex(nextIdx);
    await get().playTrack(q.items[nextIdx]);
  },

  playPrev: async () => {
    if (get().currentTime > 4) {
      get().seek(0);
      return;
    }
    const q = useQueueStore.getState();
    const prevIdx = q.getPrevIndex();
    if (prevIdx < 0 || !q.items[prevIdx]) return;
    q.setCurrentIndex(prevIdx);
    await get().playTrack(q.items[prevIdx]);
  },

  seek: (seconds) => {
    audioEngine.seek(seconds);
  },

  loadLocalFiles: async (files) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a|aac|opus)$/i.test(f.name));
    if (list.length === 0) {
      useUIStore.getState().toast('Pilih file audio yang valid (FLAC, WAV, MP3, M4A, OGG, OPUS).', 'warning');
      return;
    }
    const created: Track[] = await Promise.all(
      list.map(async (file, idx) => {
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        const parts = cleanName.split(' - ');
        const artistName = parts.length >= 2 ? parts[0].trim() : 'Local Audio';
        const title = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : cleanName;
        const audioMeta = await inspectLocalAudioFile(file);
        return {
          id: `local-${Date.now()}-${idx}`,
          title,
          artists: [{ name: artistName }],
          album: { name: 'Local Files' },
          thumbnail: '/src/assets/images/sonora_vinyl_abstract_1797905027611.jpg',
          type: 'local' as const,
          isLocalFile: true,
          localSourceUrl: URL.createObjectURL(file),
          durationSeconds: audioMeta.durationSeconds,
          audioMeta,
          addedAt: Date.now(),
        };
      }),
    );

    const q = useQueueStore.getState();
    const merged = [...q.items, ...created];
    const startIdx = q.items.length;
    await get().playTrack(created[0], merged, startIdx);
    const firstMeta = created[0]?.audioMeta;
    const detail = firstMeta?.verified && firstMeta.bitDepth
      ? ` (${firstMeta.codec} ${firstMeta.bitDepth}-bit)`
      : '';
    useUIStore.getState().toast(`Memuat ${created.length} file audio lokal${detail}.`, 'success');
  },

  loadDirectUrlTrack: async ({ title, artist, url, album, customLyrics }) => {
    const track: Track = {
      id: `direct-${Date.now()}`,
      title: title.trim() || 'Direct Stream',
      artists: [{ name: artist.trim() || 'Custom Source' }],
      album: album?.trim() ? { name: album.trim() } : { name: 'Direct Stream' },
      thumbnail: '/src/assets/images/sonora_acoustic_waves_1797905026171.jpg',
      type: 'local',
      localSourceUrl: url.trim(),
      customLyrics: customLyrics?.trim() || undefined,
      addedAt: Date.now(),
    };
    const q = useQueueStore.getState();
    await get().playTrack(track, [...q.items, track], q.items.length);
  },

  attachCustomLyrics: (lrcText) => {
    const track = get().currentTrack;
    if (!track) return;
    const updated = { ...track, customLyrics: lrcText };
    set({ currentTrack: updated });
    void fetchTrackLyrics(updated).then((lyrics) => set({ lyrics }));
    useUIStore.getState().toast('Custom lyrics applied.', 'success');
  },

  retryCurrentTrack: async () => {
    const track = get().currentTrack;
    if (!track) return;
    await get().playTrack(track);
  },

  dismissError: () => set({ playbackError: null }),
}));
