import { Download, Info, Trash2 } from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { useUIStore } from '../store/uiStore';
import { formatRelativeDate } from '../utils/format';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { EmptyState } from '../components/ui/States';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DownloadsPage() {
  const entries = useLibraryStore((s) => s.offlineCache);
  const removeOfflineEntry = useLibraryStore((s) => s.removeOfflineEntry);
  const clearOfflineCache = useLibraryStore((s) => s.clearOfflineCache);
  const toast = useUIStore((s) => s.toast);

  const totalBytes = entries.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-main)]">Downloads & Offline Cache</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {entries.length} cached items · {formatBytes(totalBytes)} stored in IndexedDB
          </p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              await clearOfflineCache();
              toast('Offline metadata cache cleared.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/25 bg-rose-500/10 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear cache
          </button>
        )}
      </div>

      <div className="flex items-start gap-3 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] leading-relaxed">
        <Info className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
        <p>
          SONORA PRO caches album artwork, playlists, and track metadata for offline browsing. Audio downloads are only supported from sources that explicitly permit downloading — DRM or protected platform streams are never bypassed.
        </p>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon={<Download className="w-8 h-8" />}
          title="No cached items yet"
          description="Open any album or playlist and choose Cache metadata to keep it available for offline browsing."
        />
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-center gap-3.5 p-3.5">
              <ArtworkImage src={entry.thumbnail} alt={entry.title} rounded="rounded-lg" className="w-12 h-12 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--text-main)] truncate">{entry.title}</p>
                <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {entry.kind} · {entry.subtitle} · {formatBytes(entry.sizeBytes)} · {formatRelativeDate(entry.savedAt)}
                </p>
              </div>
              <span className="text-xs font-medium capitalize text-[var(--text-secondary)] shrink-0">
                {entry.status}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await removeOfflineEntry(entry.id);
                  toast(`Removed "${entry.title}" from cache.`);
                }}
                aria-label={`Remove ${entry.title} from cache`}
                className="p-2 rounded-lg text-[var(--text-muted)] hover:text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
