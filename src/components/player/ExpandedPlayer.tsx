import { useState } from 'react';
import {
  Activity,
  AlignLeft,
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { PlayerLayout, VisualizerMode } from '../../types/music';
import { useLibraryStore } from '../../store/libraryStore';
import { usePlayerStore } from '../../store/playerStore';
import { useQueueStore } from '../../store/queueStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUIStore } from '../../store/uiStore';
import { formatArtists, formatDuration } from '../../utils/format';
import { AudioVisualizer } from '../audio/AudioVisualizer';
import { EqualizerPanel } from '../audio/Equalizer';
import { LyricsPanel } from '../lyrics/LyricsPanel';
import { ArtworkImage } from '../ui/ArtworkImage';
import { QueuePanel } from './QueuePanel';

const LAYOUTS: Array<{ id: PlayerLayout; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'immersive', label: 'Immersive' },
  { id: 'compact', label: 'Compact' },
  { id: 'full-artwork', label: 'Full artwork' },
];

const VIZ_MODES: Array<{ id: VisualizerMode; label: string }> = [
  { id: 'bars', label: 'Bars' },
  { id: 'waveform', label: 'Waveform' },
  { id: 'circular', label: 'Circular' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'particles', label: 'Particles' },
  { id: 'ambient', label: 'Ambient' },
];

export function ExpandedPlayer() {
  const open = useUIStore((s) => s.expandedPlayerOpen);
  const setOpen = useUIStore((s) => s.setExpandedPlayerOpen);
  const toast = useUIStore((s) => s.toast);

  const track = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const seek = usePlayerStore((s) => s.seek);

  const shuffle = useQueueStore((s) => s.shuffle);
  const repeat = useQueueStore((s) => s.repeat);
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle);
  const cycleRepeat = useQueueStore((s) => s.cycleRepeat);

  const volume = useSettingsStore((s) => s.volume);
  const muted = useSettingsStore((s) => s.muted);
  const setVolume = useSettingsStore((s) => s.setVolume);
  const toggleMute = useSettingsStore((s) => s.toggleMute);
  const layout = useSettingsStore((s) => s.playerLayout);
  const setLayout = useSettingsStore((s) => s.setPlayerLayout);
  const ambientBg = useSettingsStore((s) => s.ambientBackground);
  const visualizer = useSettingsStore((s) => s.visualizer);
  const updateVisualizer = useSettingsStore((s) => s.updateVisualizer);

  const isLiked = useLibraryStore((s) => (track ? s.isLiked(track.id) : false));
  const toggleLike = useLibraryStore((s) => s.toggleLike);

  const [tab, setTab] = useState<'lyrics' | 'queue' | 'visualizer' | 'eq'>('lyrics');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Now playing"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 28 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[60] bg-[var(--bg-app)] flex flex-col overflow-hidden"
        >
          {/* Ambient blurred artwork backdrop */}
          {ambientBg && track?.thumbnail && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <img
                src={track.thumbnail}
                alt=""
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover scale-125 blur-[90px] ${
                  layout === 'full-artwork' ? 'opacity-45' : 'opacity-22'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg-app)]/55 via-[var(--bg-app)]/75 to-[var(--bg-app)]" />
            </div>
          )}

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--border-subtle)]/70">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close expanded player"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]/60"
            >
              <ChevronDown className="w-4 h-4" />
              Collapse
            </button>

            <div className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)]">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    layout === l.id
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-main)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <div className="w-16" />
          </div>

          {/* Content */}
          <div className="relative z-10 flex-1 overflow-y-auto custom-scroll px-5 sm:px-8 lg:px-14 py-6 lg:py-10">
            <div
              className={`max-w-6xl mx-auto h-full ${
                layout === 'minimal' || layout === 'compact'
                  ? 'max-w-xl flex flex-col justify-center gap-6'
                  : 'grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center'
              }`}
            >
              {/* Artwork + Controls Column */}
              <div className={`flex flex-col ${layout === 'compact' ? 'gap-4' : 'gap-6'} items-center`}>
                <div
                  className={`w-full overflow-hidden rounded-2xl shadow-2xl transition-transform duration-500 ${
                    layout === 'compact'
                      ? 'max-w-[200px]'
                      : layout === 'minimal'
                        ? 'max-w-[300px]'
                        : layout === 'full-artwork'
                          ? 'max-w-[460px]'
                          : 'max-w-[380px]'
                  } aspect-square ${isPlaying ? 'scale-[1.015]' : 'scale-[0.985]'}`}
                >
                  <ArtworkImage
                    src={track?.thumbnail}
                    alt={track?.title || 'Now playing'}
                    rounded="rounded-2xl"
                    className="w-full h-full"
                  />
                </div>

                <div className="w-full max-w-md space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-main)] truncate">
                        {track?.title || 'No track selected'}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] truncate mt-0.5">
                        {track ? formatArtists(track.artists) : 'Pick a track to start listening'}
                        {track?.album?.name ? ` · ${track.album.name}` : ''}
                      </p>
                    </div>
                    {track && (
                      <button
                        type="button"
                        onClick={async () => {
                          const liked = await toggleLike(track);
                          toast(liked ? 'Added to favorites' : 'Removed from favorites');
                        }}
                        aria-label={isLiked ? 'Remove from favorites' : 'Add to favorites'}
                        className={`p-2 rounded-lg transition-colors shrink-0 ${
                          isLiked ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>

                  {/* Progress */}
                  <div className="space-y-1.5">
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={Math.min(currentTime, duration || 100)}
                      onChange={(e) => seek(Number(e.target.value))}
                      aria-label="Track seek bar"
                      className="sonora-range w-full"
                    />
                    <div className="flex items-center justify-between text-xs font-mono-num text-[var(--text-muted)]">
                      <span>{formatDuration(currentTime)}</span>
                      <span>{formatDuration(duration)}</span>
                    </div>
                  </div>

                  {/* Transport */}
                  <div className="flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      aria-label="Toggle shuffle"
                      className={`p-2.5 rounded-xl transition-colors ${
                        shuffle ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <Shuffle className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void playPrev()}
                      aria-label="Previous track"
                      className="p-2.5 rounded-xl text-[var(--text-main)] hover:bg-[var(--bg-surface)]/70"
                    >
                      <SkipBack className="w-6 h-6 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void togglePlayPause()}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="w-14 h-14 rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] flex items-center justify-center shadow-lg hover:opacity-90 active:scale-95 transition-all"
                    >
                      {isLoading ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-6 h-6 fill-current" />
                      ) : (
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void playNext(true)}
                      aria-label="Next track"
                      className="p-2.5 rounded-xl text-[var(--text-main)] hover:bg-[var(--bg-surface)]/70"
                    >
                      <SkipForward className="w-6 h-6 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={cycleRepeat}
                      aria-label={`Repeat mode: ${repeat}`}
                      className={`p-2.5 rounded-xl transition-colors ${
                        repeat !== 'off' ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
                    </button>
                  </div>

                  {/* Volume */}
                  <div className="flex items-center gap-3 max-w-xs mx-auto">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={muted ? 'Unmute' : 'Mute'}
                      className="text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                    >
                      {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={muted ? 0 : volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      aria-label="Volume"
                      className="sonora-range flex-1"
                    />
                  </div>
                </div>
              </div>

              {/* Right interactive panel (hidden in minimal/compact modes) */}
              {layout !== 'minimal' && layout !== 'compact' && (
                <div className="flex flex-col h-[520px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/65 backdrop-blur-md p-5 overflow-hidden">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-app)]/50 mb-4 shrink-0">
                    {[
                      { id: 'lyrics' as const, label: 'Lyrics', icon: AlignLeft },
                      { id: 'queue' as const, label: 'Queue', icon: ListMusic },
                      { id: 'visualizer' as const, label: 'Visualizer', icon: Activity },
                      { id: 'eq' as const, label: 'Equalizer', icon: SlidersHorizontal },
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          tab === id
                            ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-main)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto custom-scroll">
                    {tab === 'lyrics' && <LyricsPanel fullscreen={layout === 'immersive'} />}
                    {tab === 'queue' && <QueuePanel />}
                    {tab === 'visualizer' && (
                      <div className="space-y-4">
                        <AudioVisualizer height={260} />
                        <div className="flex flex-wrap gap-1.5">
                          {VIZ_MODES.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => updateVisualizer({ mode: m.id, enabled: true })}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                visualizer.mode === m.id
                                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                                  : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-xs text-[var(--text-secondary)] flex justify-between mb-1">
                              <span>Sensitivity</span>
                              <span className="font-mono-num">{visualizer.sensitivity.toFixed(1)}x</span>
                            </label>
                            <input
                              type="range"
                              min={0.5}
                              max={2}
                              step={0.1}
                              value={visualizer.sensitivity}
                              onChange={(e) => updateVisualizer({ sensitivity: Number(e.target.value) })}
                              className="sonora-range w-full"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-[var(--text-secondary)] flex justify-between mb-1">
                              <span>Speed</span>
                              <span className="font-mono-num">{visualizer.speed.toFixed(1)}x</span>
                            </label>
                            <input
                              type="range"
                              min={0.5}
                              max={2}
                              step={0.1}
                              value={visualizer.speed}
                              onChange={(e) => updateVisualizer({ speed: Number(e.target.value) })}
                              className="sonora-range w-full"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    {tab === 'eq' && <EqualizerPanel compact />}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
