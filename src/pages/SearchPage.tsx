import { useCallback, useEffect, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { BrowseItem, SearchFilter, Track } from '../types/music';
import { fetchSuggestions, searchInnerTube } from '../services/innertube/api';
import { useLibraryStore } from '../store/libraryStore';
import { POPULAR_SEARCHES } from '../utils/constants';
import { AlbumCard, ArtistCard, PlaylistCard, SongRow } from '../components/music/MusicCards';
import { EmptyState, ErrorState, ListSkeleton } from '../components/ui/States';

const FILTERS: Array<{ id: SearchFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'videos', label: 'Videos' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialFilter = (searchParams.get('filter') as SearchFilter) || 'all';

  const [input, setInput] = useState(initialQ);
  const [filter, setFilter] = useState<SearchFilter>(initialFilter);
  const [items, setItems] = useState<BrowseItem[]>([]);
  const [continuation, setContinuation] = useState<string | undefined>();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchHistory = useLibraryStore((s) => s.searchHistory);
  const addSearchQuery = useLibraryStore((s) => s.addSearchQuery);
  const removeSearchQuery = useLibraryStore((s) => s.removeSearchQuery);
  const clearSearchHistory = useLibraryStore((s) => s.clearSearchHistory);

  const executeSearch = useCallback(async (q: string, f: SearchFilter) => {
    const clean = q.trim();
    if (!clean) {
      setItems([]);
      setContinuation(undefined);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await searchInnerTube(clean, f);
      setItems(res.items);
      setContinuation(res.continuation);
      addSearchQuery(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search request failed.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [addSearchQuery]);

  // Sync URL query param -> search
  useEffect(() => {
    const q = searchParams.get('q') || '';
    const f = (searchParams.get('filter') as SearchFilter) || 'all';
    setInput(q);
    setFilter(f);
    if (q) {
      void executeSearch(q, f);
    } else {
      setItems([]);
      setContinuation(undefined);
    }
  }, [searchParams, executeSearch]);

  // Debounced live suggestions
  useEffect(() => {
    if (!input.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      void fetchSuggestions(input).then(setSuggestions);
    }, 260);
    return () => clearTimeout(timer);
  }, [input]);

  const submitQuery = (q: string, nextFilter: SearchFilter = filter) => {
    const clean = q.trim();
    if (!clean) {
      setSearchParams({});
      return;
    }
    setSearchParams({ q: clean, ...(nextFilter !== 'all' ? { filter: nextFilter } : {}) });
    setSuggestions([]);
  };

  const handleLoadMore = async () => {
    if (!continuation || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await searchInnerTube(searchParams.get('q') || input, filter, continuation);
      setItems((prev) => [...prev, ...res.items]);
      setContinuation(res.continuation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more results.');
    } finally {
      setLoadingMore(false);
    }
  };

  const activeQuery = searchParams.get('q') || '';
  const tracks = items.filter((i): i is { kind: 'track'; item: Track } => i.kind === 'track').map((i) => i.item);
  const albums = items.filter((i) => i.kind === 'album');
  const artists = items.filter((i) => i.kind === 'artist');
  const playlists = items.filter((i) => i.kind === 'playlist');

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-main)]">Search</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          className="relative max-w-2xl"
        >
          <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search songs, artists, albums, or playlists..."
            aria-label="Search music catalog"
            className="w-full pl-12 pr-24 py-3.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] transition-colors"
          />
          {input && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setSearchParams({});
              }}
              aria-label="Clear search"
              className="absolute right-16 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-3.5 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90"
          >
            Go
          </button>
        </form>

        {/* Suggestions strip */}
        {suggestions.length > 0 && input !== activeQuery && (
          <div className="flex flex-wrap gap-1.5">
            {suggestions.slice(0, 6).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submitQuery(s)}
                className="px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Filter segmented control */}
        <div role="tablist" aria-label="Search category filter" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                if (activeQuery) submitQuery(activeQuery, f.id);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === f.id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-main)] border border-[var(--border-subtle)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results / Empty / Error */}
      {!activeQuery ? (
        <div className="space-y-8 pt-2">
          {searchHistory.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text-main)]">Recent searches</h2>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1">
                {searchHistory.map((h) => (
                  <div key={h} className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--bg-surface)]">
                    <button
                      type="button"
                      onClick={() => submitQuery(h)}
                      className="flex items-center gap-3 text-sm text-[var(--text-main)] flex-1 text-left"
                    >
                      <Clock className="w-4 h-4 text-[var(--text-muted)]" />
                      <span>{h}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchQuery(h)}
                      aria-label={`Remove ${h} from search history`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--text-main)]">Popular searches</h2>
            <div className="flex flex-wrap gap-2">
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => submitQuery(term)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)] transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : loading ? (
        <ListSkeleton rows={8} />
      ) : error ? (
        <ErrorState
          title="Search failed"
          message={error}
          onRetry={() => void executeSearch(activeQuery, filter)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Search className="w-8 h-8" />}
          title={`No results for "${activeQuery}"`}
          description="Try a different keyword or switch the category filter above."
        />
      ) : (
        <div className="space-y-8">
          {tracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Tracks</h2>
              <div className="space-y-0.5">
                {tracks.map((track, idx) => (
                  <SongRow key={`${track.id}-${idx}`} track={track} index={idx} queue={tracks} />
                ))}
              </div>
            </section>
          )}

          {artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Artists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                {artists.map((entry, idx) =>
                  entry.kind === 'artist' ? <ArtistCard key={`${entry.item.id}-${idx}`} artist={entry.item} /> : null,
                )}
              </div>
            </section>
          )}

          {albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                {albums.map((entry, idx) =>
                  entry.kind === 'album' ? <AlbumCard key={`${entry.item.id}-${idx}`} album={entry.item} /> : null,
                )}
              </div>
            </section>
          )}

          {playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Playlists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                {playlists.map((entry, idx) =>
                  entry.kind === 'playlist' ? <PlaylistCard key={`${entry.item.id}-${idx}`} playlist={entry.item} /> : null,
                )}
              </div>
            </section>
          )}

          {continuation && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)] disabled:opacity-60"
              >
                {loadingMore ? 'Loading...' : 'Load more results'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
