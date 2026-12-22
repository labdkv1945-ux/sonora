import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Server, Trash2, Upload } from 'lucide-react';
import type { ApiStatusResponse, AudioQuality, PlayerLayout, ThemeMode, VisualizerMode } from '../types/music';
import { clearClientApiCache, fetchApiStatus, getInnerTubeApiUrl } from '../services/innertube/api';
import { detectBrowserAudioCapabilities } from '../services/playback/audioMetadata';
import { getProviderStatus, type PlaybackProviderStatus } from '../services/playback/playbackApi';
import { getDefaultProviderSummary } from '../services/playback/providerRegistry';
import { getTidalIntegrationStatus } from '../services/tidal';
import { useLibraryStore } from '../store/libraryStore';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';
import { ACCENT_PRESETS, KEYBOARD_SHORTCUTS } from '../utils/constants';
import { AudioVisualizer } from '../components/audio/AudioVisualizer';
import { EqualizerPanel } from '../components/audio/Equalizer';
import { PWAInstallButton } from '../components/ui/PWAInstallButton';

export function SettingsPage() {
  const s = useSettingsStore();
  const lib = useLibraryStore();
  const toast = useUIStore((st) => st.toast);
  const [status, setStatus] = useState<ApiStatusResponse | null>(null);
  const [providerStatus, setProviderStatus] = useState<PlaybackProviderStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchApiStatus()
      .then(setStatus)
      .catch(() => setStatusError(true));
    getProviderStatus()
      .then(setProviderStatus)
      .catch(() => setProviderStatus(null));
  }, []);

  const exportAll = () => {
    const blob = new Blob([lib.exportLibraryJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sonora_pro_library_backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Library backup exported.', 'success');
  };

  return (
    <div className="max-w-4xl space-y-10 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-main)]">Settings</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Customize appearance, audio processing, playback, and storage</p>
        </div>
        <PWAInstallButton compact />
      </div>

      {/* Appearance */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-6">
        <h2 className="text-lg font-semibold text-[var(--text-main)]">Appearance</h2>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--text-secondary)]">Theme</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([
              { id: 'dark', label: 'Dark' },
              { id: 'amoled', label: 'AMOLED Black' },
              { id: 'light', label: 'Light' },
              { id: 'system', label: 'System' },
            ] as Array<{ id: ThemeMode; label: string }>).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => s.setTheme(t.id)}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                  s.theme === t.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--text-secondary)]">Accent color</label>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => s.setAccentId(a.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  s.accentId === a.id
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-elevated)] text-[var(--text-main)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: a.darkPrimary }} />
                {a.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--text-secondary)]">Now Playing layout</label>
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'default', label: 'Default' },
              { id: 'minimal', label: 'Minimal' },
              { id: 'immersive', label: 'Immersive' },
              { id: 'compact', label: 'Compact' },
              { id: 'full-artwork', label: 'Full artwork' },
            ] as Array<{ id: PlayerLayout; label: string }>).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => s.setPlayerLayout(l.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-medium ${
                  s.playerLayout === l.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[var(--text-secondary)]">Glass blur intensity</span>
              <span className="font-mono-num text-[var(--text-main)]">{s.blurIntensity}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={s.blurIntensity}
              onChange={(e) => s.setBlurIntensity(Number(e.target.value))}
              className="sonora-range w-full"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--text-secondary)]">UI density</label>
            <div className="flex gap-2">
              {(['comfortable', 'compact'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => s.setDensity(d)}
                  className={`flex-1 py-2 rounded-xl border text-xs font-medium capitalize ${
                    s.density === d
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
          <span className="text-[var(--text-main)]">Dynamic album artwork background</span>
          <input
            type="checkbox"
            checked={s.ambientBackground}
            onChange={(e) => s.setAmbientBackground(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent-primary)]"
          />
        </label>
      </section>

      {/* Playback */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-5">
        <h2 className="text-lg font-semibold text-[var(--text-main)]">Playback</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="quality-select" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Preferred audio quality
            </label>
            <select
              id="quality-select"
              value={s.audioQuality}
              onChange={(e) => s.setAudioQuality(e.target.value as AudioQuality)}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)]"
            >
              <option value="auto">Auto</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low (data saver)</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[var(--text-secondary)]">Playback speed</span>
              <span className="font-mono-num text-[var(--text-main)]">{s.playbackSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={s.playbackSpeed}
              onChange={(e) => s.setPlaybackSpeed(Number(e.target.value))}
              className="sonora-range w-full"
            />
          </div>
        </div>

        <div className="space-y-3 pt-1">
          {[
            { label: 'Autoplay related tracks', checked: s.autoplay, toggle: s.setAutoplay },
            { label: 'Gapless playback preference', checked: s.gapless, toggle: s.setGapless },
            { label: 'Remember playback position', checked: s.rememberPosition, toggle: s.setRememberPosition },
          ].map((row) => (
            <label key={row.label} className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <span className="text-[var(--text-main)]">{row.label}</span>
              <input
                type="checkbox"
                checked={row.checked}
                onChange={(e) => row.toggle(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-primary)]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Audio Equalizer & Visualizer */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-6">
        <h2 className="text-lg font-semibold text-[var(--text-main)]">Audio Effects & Visualizer</h2>
        <EqualizerPanel />
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[var(--text-main)]">Visualizer</h3>
            <button
              type="button"
              onClick={() => s.updateVisualizer({ enabled: !s.visualizer.enabled })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                s.visualizer.enabled
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'border border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              {s.visualizer.enabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <AudioVisualizer height={150} />
          <div className="flex flex-wrap gap-1.5">
            {(['bars', 'waveform', 'circular', 'spectrum', 'particles', 'ambient'] as VisualizerMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => s.updateVisualizer({ mode })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                  s.visualizer.mode === mode
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Library Data */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-main)]">Library & Data</h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-main)]"
          >
            <Download className="w-3.5 h-3.5" /> Export library JSON
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const ok = await lib.importLibraryJson(await file.text());
              toast(ok ? 'Library backup imported.' : 'Invalid backup file.', ok ? 'success' : 'error');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-main)]"
          >
            <Upload className="w-3.5 h-3.5" /> Import library JSON
          </button>
          <button
            type="button"
            onClick={async () => {
              clearClientApiCache();
              await lib.clearOfflineCache();
              toast('Caches cleared.', 'success');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear cache
          </button>
          <button
            type="button"
            onClick={async () => {
              await lib.resetAllLibrary();
              s.resetAllSettings();
              toast('Application reset to defaults.');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-500/25 bg-rose-500/10 text-xs font-medium text-rose-400"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset app
          </button>
        </div>
      </section>

      {/* Keyboard shortcuts */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-main)]">Keyboard Shortcuts</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
          {KEYBOARD_SHORTCUTS.map((sc) => (
            <div key={sc.key} className="flex items-center justify-between gap-4 py-1 border-b border-[var(--border-subtle)]">
              <span className="text-[var(--text-secondary)] text-xs">{sc.action}</span>
              <kbd className="font-mono-num text-[11px] px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-main)] shrink-0">
                {sc.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Backend & Playback Provider Configuration */}
      <section className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-lg font-semibold text-[var(--text-main)]">Backend & Playback Provider</h2>
        </div>

        {statusError ? (
          <p className="text-xs text-[var(--text-secondary)]">Status server lokal tidak terbaca; pencarian InnerTube dan pemutaran file lokal tetap berjalan.</p>
        ) : !status ? (
          <p className="text-xs text-[var(--text-muted)]">Checking server configuration...</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">InnerTube discovery</span>
              <span className="text-[var(--text-main)] font-medium text-right truncate">
                {getInnerTubeApiUrl() || `Local (${status.innertubeRegion} · ${status.innertubeLanguage})`}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">Generic playback provider</span>
              <span
                className={
                  (providerStatus?.configured ?? status.playbackResolverConfigured)
                    ? 'text-emerald-400 font-medium'
                    : 'text-[var(--text-secondary)] font-medium'
                }
              >
                {providerStatus
                  ? `${providerStatus.name} · ${providerStatus.configured ? 'Aktif' : 'Opsional (belum dikonfigurasi)'}`
                  : status.playbackResolverConfigured
                    ? 'Aktif'
                    : 'Opsional (belum dikonfigurasi)'}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">TIDAL OAuth</span>
              <span className="text-[var(--text-secondary)] font-medium text-right">
                {(() => {
                  const tidal = getTidalIntegrationStatus();
                  if (!tidal.enabled) return 'Dinonaktifkan (wilayah Indonesia belum didukung)';
                  return tidal.configured
                    ? 'Aktif (menunggu SDK resmi)'
                    : 'Opsional (belum dikonfigurasi)';
                })()}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">Provider pemutaran modular</span>
              <span className="text-[var(--text-main)] font-medium text-right">
                {getDefaultProviderSummary()
                  .filter((p) => p.enabled)
                  .map((p) => (p.name === 'direct-local' ? 'Local Audio (FLAC 16/24-bit)' : `${p.name} (Opsional)`))
                  .join(' · ')}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">Decoder FLAC browser</span>
              <span className="text-[var(--text-main)] font-medium">
                {detectBrowserAudioCapabilities().flac ? 'Didukung (audio/flac)' : 'Tidak didukung browser ini'}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">Lyrics provider</span>
              <span className="text-[var(--text-main)] font-mono-num">{status.lyricsApiUrl}</span>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <span className="text-[var(--text-secondary)]">Allowlisted audio hosts</span>
              <span className="text-[var(--text-main)] font-mono-num">{status.allowedAudioHostsCount}</span>
            </div>
          </div>
        )}

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-1">
          <span className="font-mono-num">PLAYBACK_PROVIDER_URL</span>, <span className="font-mono-num">PLAYBACK_PROVIDER_API_KEY</span>, <span className="font-mono-num">ALLOWED_AUDIO_HOSTS</span>, <span className="font-mono-num">LYRICS_API_URL</span>, serta <span className="font-mono-num">VITE_TIDAL_ENABLED=false</span> bersifat opsional. File audio lokal (MP3, WAV, FLAC 16/24-bit jika didukung browser) dapat diputar kapan saja, dan label Hi-Res hanya ditampilkan jika metadata header file terverifikasi.
        </p>
      </section>
    </div>
  );
}
