import { useCallback, useEffect, useMemo, useState } from 'react';
import { Compass, Heart, Search, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { HomeSection, Track } from '../types/music';
import { fetchHomeFeed } from '../services/innertube/api';
import { buildLocalRecommendations } from '../services/recommendations/engine';
import { useLibraryStore } from '../store/libraryStore';
import { useUIStore } from '../store/uiStore';
import { APP_IMAGES } from '../utils/constants';
import { getGreeting } from '../utils/format';
import { AlbumCard, ArtistCard, PlaylistCard, SongCard, SongRow } from '../components/music/MusicCards';
import { ErrorState, GridSkeleton } from '../components/ui/States';

export function HomePage() {
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const likes = useLibraryStore((s) => s.likes);
  const history = useLibraryStore((s) => s.history);
  const playlists = useLibraryStore((s) => s.playlists);
  const followedArtists = useLibraryStore((s) => s.artists);
  const setSourceLoaderOpen = useUIStore((s) => s.setSourceLoaderOpen);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHomeFeed();
      setSections(res.sections || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach YouTube Music InnerTube.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const recentTracks = useMemo(() => {
    const seen = new Set<string>();
    const list: Track[] = [];
    for (const h of history) {
      if (!seen.has(h.track.id)) {
        seen.add(h.track.id);
        list.push(h.track);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [history]);

  const allFeedTracks = useMemo(() => {
    const list: Track[] = [];
    for (const sec of sections) {
      for (const entry of sec.items) {
        if (entry.kind === 'track') list.push(entry.item);
      }
    }
    return list;
  }, [sections]);

  const localMix = useMemo(() => {
    if (history.length === 0 && likes.length === 0 && followedArtists.length === 0) return [];
    const pool = [...allFeedTracks, ...likes];
    return buildLocalRecommendations(
      pool,
      likes,
      history,
      followedArtists.map((a) => a.name),
      6,
    );
  }, [allFeedTracks, likes, history, followedArtists]);

  return (
    <div className="space-y-10">
      {/* Editorial Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] min-h-[260px] lg:min-h-[300px] flex items-end">
        <img
          src={APP_IMAGES.heroStudio}
          alt="SONORA PRO studio console"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/65 to-[#09090D]/20" />
        <div className="relative z-10 p-6 sm:p-8 lg:p-10 max-w-2xl space-y-3">
          <p className="text-xs font-medium text-[#C4B5FD]">{getGreeting()}</p>
          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-white leading-[1.08]">
            Your music, uncompromised.
          </h1>
          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
            Discover releases through InnerTube, shape your sound with a 10-band Web Audio equalizer, and keep your playlists and listening history local.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#09090D] text-xs font-semibold hover:bg-[#C4B5FD] transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              Explore music
            </Link>
            <button
              type="button"
              onClick={() => setSourceLoaderOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 backdrop-blur-md text-white border border-white/15 text-xs font-medium hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Play local audio
            </button>
            <Link
              to="/search"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-transparent text-zinc-200 hover:text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Search catalog
            </Link>
          </div>
        </div>
      </section>

      {/* Recently Played (real recorded history) */}
      {recentTracks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-main)]">Recently played</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Picked up from your recorded listening history</p>
            </div>
            <Link to="/history" className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap">
              View history
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {recentTracks.map((track) => (
              <SongCard key={track.id} track={track} queue={recentTracks} />
            ))}
          </div>
        </section>
      )}

      {/* Local Similarity Mix (transparent local engine) */}
      {localMix.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-main)]">Picked from your taste</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Generated locally from your likes, followed artists, and listening history
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {localMix.map(({ track }) => (
              <SongCard key={track.id} track={track} queue={localMix.map((m) => m.track)} />
            ))}
          </div>
        </section>
      )}

      {/* Live InnerTube Sections */}
      {loading ? (
        <div className="space-y-6">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Discover from YouTube Music</h2>
          <GridSkeleton count={6} />
        </div>
      ) : error ? (
        <ErrorState
          title="Live discovery feed unavailable"
          message={error}
          onRetry={() => void loadFeed()}
          action={
            <button
              type="button"
              onClick={() => setSourceLoaderOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Play local files
            </button>
          }
        />
      ) : (
        sections.map((section) => {
          const trackList = section.items.filter((i): i is { kind: 'track'; item: Track } => i.kind === 'track').map((i) => i.item);
          return (
            <section key={section.id} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-main)]">{section.title}</h2>
                {section.subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{section.subtitle}</p>}
              </div>

              {section.layout === 'quick-picks' && trackList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-1">
                  {trackList.slice(0, 12).map((track, idx) => (
                    <SongRow key={`${track.id}-${idx}`} track={track} queue={trackList} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                  {section.items.slice(0, 12).map((entry, idx) => {
                    if (entry.kind === 'track') {
                      return <SongCard key={`${entry.item.id}-${idx}`} track={entry.item} queue={trackList} />;
                    }
                    if (entry.kind === 'album') {
                      return <AlbumCard key={`${entry.item.id}-${idx}`} album={entry.item} />;
                    }
                    if (entry.kind === 'artist') {
                      return <ArtistCard key={`${entry.item.id}-${idx}`} artist={entry.item} />;
                    }
                    return <PlaylistCard key={`${entry.item.id}-${idx}`} playlist={entry.item} />;
                  })}
                </div>
              )}
            </section>
          );
        })
      )}

      {/* Personal Library Shortcuts */}
      <section className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Your library</h2>
          <Link to="/library" className="text-xs font-medium text-[var(--accent-primary)] hover:underline whitespace-nowrap">
            Open library
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/library/favorites"
            className="flex items-center gap-4 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            <div className="w-12 h-12 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--text-main)]">Favorites</p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">{likes.length} saved tracks</p>
            </div>
          </Link>
          <Link
            to="/library/playlists"
            className="flex items-center gap-4 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            <img src={APP_IMAGES.vinylAbstract} alt="Playlists" className="w-12 h-12 rounded-xl object-cover shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--text-main)]">Local playlists</p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">{playlists.length} playlists</p>
            </div>
          </Link>
          <Link
            to="/history"
            className="flex items-center gap-4 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            <img src={APP_IMAGES.acousticWaves} alt="Listening statistics" className="w-12 h-12 rounded-xl object-cover shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--text-main)]">Listening insights</p>
              <p className="text-xs text-[var(--text-secondary)] tabular-nums">{history.length} plays recorded</p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
