import {
  AlignLeft,
  AlertCircle,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLibraryStore } from '../../store/libraryStore';
import { usePlayerStore } from '../../store/playerStore';
import { useQueueStore } from '../../store/queueStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUIStore } from '../../store/uiStore';
import { formatAudioMetaSummary } from '../../services/playback/audioMetadata';
import { formatArtists, formatDuration } from '../../utils/format';
import { ArtworkImage } from '../ui/ArtworkImage';

export function MusicPlayer() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoading = usePlayerStore((s) => s.isLoading);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const buffered = usePlayerStore((s) => s.buffered);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const playbackResolution = usePlayerStore((s) => s.playbackResolution);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrev = usePlayerStore((s) => s.playPrev);
  const seek = usePlayerStore((s) => s.seek);
  const retryCurrentTrack = usePlayerStore((s) => s.retryCurrentTrack);
  const dismissError = usePlayerStore((s) => s.dismissError);

  const shuffle = useQueueStore((s) => s.shuffle);
  const repeat = useQueueStore((s) => s.repeat);
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle);
  const cycleRepeat = useQueueStore((s) => s.cycleRepeat);

  const volume = useSettingsStore((s) => s.volume);
  const muted = useSettingsStore((s) => s.muted);
  const setVolume = useSettingsStore((s) => s.setVolume);
  const toggleMute = useSettingsStore((s) => s.toggleMute);

  const isLiked = useLibraryStore((s) => (currentTrack ? s.isLiked(currentTrack.id) : false));
  const toggleLike = useLibraryStore((s) => s.toggleLike);

  const rightPanelTab = useUIStore((s) => s.rightPanelTab);
  const toggleRightPanelTab = useUIStore((s) => s.toggleRightPanelTab);
  const setExpandedPlayerOpen = useUIStore((s) => s.setExpandedPlayerOpen);
  const setSourceLoaderOpen = useUIStore((s) => s.setSourceLoaderOpen);
  const toast = useUIStore((s) => s.toast);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;

  const isProviderMissing = playbackResolution?.reason === 'resolver_not_configured';
  const audioMetaSummary = formatAudioMetaSummary(currentTrack?.audioMeta);

  return (
    <div className="fixed bottom-[var(--mobile-nav-height)] lg:bottom-0 left-0 right-0 z-40">
      {/* Friendly notice when catalog streaming source isn't connected, or error strip for real playback failures */}
      {playbackError && (
        <div
          role={isProviderMissing ? 'status' : 'alert'}
          className={`mx-3 mb-2 lg:mx-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)] shadow-lg ${
            isProviderMissing ? 'border-[var(--border-strong)]' : 'border-amber-500/30'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!isProviderMissing && <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />}
            <span className="truncate sm:whitespace-normal">{playbackError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {currentTrack && !isProviderMissing && (
              <button
                type="button"
                onClick={() => void retryCurrentTrack()}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] font-medium hover:bg-[var(--bg-surface-elevated)] disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => setSourceLoaderOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Upload className="w-3 h-3" />
              {isProviderMissing ? 'Putar file lokal' : 'Load audio source'}
            </button>
            <button
              type="button"
              onClick={dismissError}
              aria-label="Dismiss playback notice"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <footer className="surface-glass border-t border-[var(--border-subtle)] h-[64px] lg:h-[var(--player-height)] px-3 lg:px-5 flex flex-col justify-center">
        {/* Mobile top hairline progress */}
        <div className="lg:hidden absolute top-0 left-0 right-0 h-[2px] bg-[var(--border-subtle)]">
          <div className="h-full bg-[var(--accent-primary)]" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_1.4fr_1fr] items-center gap-3">
          {/* Left: Track info */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => currentTrack && setExpandedPlayerOpen(true)}
              disabled={!currentTrack}
              aria-label={currentTrack ? `Expand now playing for ${currentTrack.title}` : 'No track loaded'}
              className="w-10 h-10 lg:w-12 lg:h-12 rounded-lg overflow-hidden shrink-0 disabled:opacity-50"
            >
              <ArtworkImage
                src={currentTrack?.thumbnail}
                alt={currentTrack?.title || 'No track selected'}
                rounded="rounded-lg"
                className="w-full h-full"
              />
            </button>
            <div className="min-w-0 flex-1">
              {currentTrack ? (
                <>
                  <button
                    type="button"
                    onClick={() => setExpandedPlayerOpen(true)}
                    className="text-left text-sm font-semibold text-[var(--text-main)] truncate block max-w-full hover:underline"
                  >
                    {currentTrack.title}
                  </button>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {formatArtists(currentTrack.artists)}
                    {audioMetaSummary ? ` · ${audioMetaSummary}` : ''}
                    {currentTrack.audioMeta?.isHiRes ? ' · Hi-Res' : ''}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-[var(--text-main)] truncate">Ready to play</p>
                  <button
                    type="button"
                    onClick={() => setSourceLoaderOpen(true)}
                    className="text-xs text-[var(--accent-primary)] hover:underline truncate"
                  >
                    Load local audio or stream URL
                  </button>
                </>
              )}
            </div>
            {currentTrack && (
              <button
                type="button"
                onClick={async () => {
                  const liked = await toggleLike(currentTrack);
                  toast(liked ? 'Added to favorites' : 'Removed from favorites');
                }}
                aria-label={isLiked ? 'Remove from favorites' : 'Add to favorites'}
                className={`hidden sm:flex p-2 rounded-lg transition-colors shrink-0 ${
                  isLiked ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          {/* Center: Controls & Seek */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={shuffle}
                className={`hidden lg:flex p-2 rounded-lg transition-colors ${
                  shuffle ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void playPrev()}
                aria-label="Previous track"
                className="hidden sm:flex p-2 rounded-lg text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => (currentTrack ? void togglePlayPause() : setSourceLoaderOpen(true))}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-10 h-10 rounded-full bg-[var(--text-main)] text-[var(--bg-app)] flex items-center justify-center hover:opacity-90 active:scale-95 transition-all"
              >
                {isLoading || isBuffering ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void playNext(true)}
                aria-label="Next track"
                className="p-2 rounded-lg text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={`Repeat mode: ${repeat}`}
                className={`hidden lg:flex p-2 rounded-lg transition-colors ${
                  repeat !== 'off' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-2.5 w-full max-w-lg">
              <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-10 text-right">
                {formatDuration(currentTime)}
              </span>
              <div className="relative flex-1 flex items-center">
                <div className="absolute left-0 right-0 h-[4px] rounded-full bg-[var(--border-subtle)] overflow-hidden pointer-events-none">
                  <div className="h-full bg-[var(--text-muted)]/35" style={{ width: `${bufferedPct}%` }} />
                </div>
                <div
                  className="absolute left-0 h-[4px] rounded-full bg-[var(--accent-primary)] pointer-events-none"
                  style={{ width: `${progressPct}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => seek(Number(e.target.value))}
                  aria-label="Playback progress"
                  className="sonora-range relative w-full z-10"
                />
              </div>
              <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-10">
                {formatDuration(duration)}
              </span>
            </div>
          </div>

          {/* Right: Utilities */}
          <div className="hidden lg:flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => toggleRightPanelTab('lyrics')}
              aria-label="Toggle lyrics panel"
              aria-pressed={rightPanelTab === 'lyrics'}
              className={`p-2 rounded-lg transition-colors ${
                rightPanelTab === 'lyrics'
                  ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
              }`}
            >
              <AlignLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleRightPanelTab('audio')}
              aria-label="Toggle equalizer and visualizer"
              aria-pressed={rightPanelTab === 'audio'}
              className={`p-2 rounded-lg transition-colors ${
                rightPanelTab === 'audio'
                  ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleRightPanelTab('queue')}
              aria-label="Toggle queue panel"
              aria-pressed={rightPanelTab === 'queue'}
              className={`p-2 rounded-lg transition-colors ${
                rightPanelTab === 'queue'
                  ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
              }`}
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 pl-1 pr-1 w-32 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="p-1.5 shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <div className="relative flex-1 min-w-0 flex items-center">
                <div
                  className="absolute left-0 h-[4px] rounded-full bg-[var(--accent-primary)] pointer-events-none"
                  style={{ width: `${(muted ? 0 : volume) * 100}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="sonora-range relative z-10 w-full min-w-0"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpandedPlayerOpen(true)}
              aria-label="Open full-screen player"
              className="p-2 shrink-0 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
