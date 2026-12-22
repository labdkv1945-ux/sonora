export type MediaType = 'song' | 'video' | 'album' | 'artist' | 'playlist' | 'local';

export interface ArtistRef {
  name: string;
  id?: string;
}

export interface AlbumRef {
  name: string;
  id?: string;
}

export interface AudioFileMetadata {
  codec?: string;
  sampleRate?: number;
  bitDepth?: number;
  channels?: number;
  bitrateKbps?: number;
  durationSeconds?: number;
  qualityLabel?: string;
  isHiRes: boolean;
  verified: boolean;
}

export interface Track {
  id: string;
  title: string;
  artists: ArtistRef[];
  album?: AlbumRef;
  durationSeconds?: number;
  durationText?: string;
  thumbnail: string;
  type: 'song' | 'video' | 'local';
  explicit?: boolean;
  year?: string;
  plays?: string;
  genre?: string;
  /** Only set for user-provided local audio files or explicitly authorized direct streams */
  localSourceUrl?: string;
  /** Set when track was loaded from an uploaded audio file */
  isLocalFile?: boolean;
  /** Verified codec, sample rate, bit depth, and bitrate extracted from actual file headers */
  audioMeta?: AudioFileMetadata;
  /** Optional user-provided LRC lyrics text */
  customLyrics?: string;
  addedAt?: number;
}

export interface AlbumSummary {
  id: string;
  title: string;
  artists: ArtistRef[];
  year?: string;
  type?: string;
  thumbnail: string;
  trackCount?: number;
}

export interface ArtistSummary {
  id: string;
  name: string;
  subscribers?: string;
  thumbnail: string;
}

export interface PlaylistSummary {
  id: string;
  title: string;
  author?: string;
  itemCount?: string;
  thumbnail: string;
  isLocal?: boolean;
}

export type BrowseItem =
  | { kind: 'track'; item: Track }
  | { kind: 'album'; item: AlbumSummary }
  | { kind: 'artist'; item: ArtistSummary }
  | { kind: 'playlist'; item: PlaylistSummary };

export interface HomeSection {
  id: string;
  title: string;
  subtitle?: string;
  layout: 'carousel' | 'grid' | 'quick-picks';
  items: BrowseItem[];
}

export interface MoodCategory {
  title: string;
  params?: string;
  browseId?: string;
  color?: string;
}

export interface SearchResponse {
  query: string;
  filter: SearchFilter;
  items: BrowseItem[];
  continuation?: string;
  source: 'innertube';
}

export type SearchFilter = 'all' | 'songs' | 'videos' | 'artists' | 'albums' | 'playlists';

export interface AlbumDetail {
  id: string;
  title: string;
  artists: ArtistRef[];
  year?: string;
  description?: string;
  thumbnail: string;
  durationText?: string;
  trackCount: number;
  tracks: Track[];
}

export interface ArtistDetail {
  id: string;
  name: string;
  description?: string;
  subscribers?: string;
  thumbnail: string;
  banner?: string;
  topSongs: Track[];
  albums: AlbumSummary[];
  singles: AlbumSummary[];
  relatedArtists: ArtistSummary[];
}

export interface PlaylistDetail {
  id: string;
  title: string;
  description?: string;
  author?: string;
  thumbnail: string;
  itemCount?: string;
  tracks: Track[];
  isLocal?: boolean;
}

export interface LocalPlaylist {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface HistoryEntry {
  id: string;
  track: Track;
  playedAt: number;
  listenedSeconds: number;
  completed: boolean;
}

export interface OfflineCacheEntry {
  id: string;
  kind: 'track' | 'album' | 'playlist';
  title: string;
  subtitle: string;
  thumbnail: string;
  savedAt: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed';
  sizeBytes?: number;
  payload: unknown;
}

export interface LyricsLine {
  timeMs: number;
  text: string;
}

export interface LyricsResult {
  found: boolean;
  source?: string;
  trackName?: string;
  artistName?: string;
  plainLyrics?: string;
  syncedLyrics?: string;
  lines: LyricsLine[];
  instrumental?: boolean;
  message?: string;
}

export interface StreamResolution {
  available: boolean;
  streamUrl?: string;
  mimeType?: string;
  expiresAt?: number;
  durationSeconds?: number;
  bitrate?: number;
  provider?: string;
  corsEnabled?: boolean;
  reason?: 'resolver_not_configured' | 'upstream_error' | 'unavailable' | 'invalid_id' | 'network_error';
  message?: string;
}

export interface ApiStatusResponse {
  innertubeConfigured: boolean;
  innertubeRegion: string;
  innertubeLanguage: string;
  playbackResolverConfigured: boolean;
  lyricsApiUrl: string;
  allowedAudioHostsCount: number;
}

export type ThemeMode = 'dark' | 'light' | 'amoled' | 'system';
export type PlayerLayout = 'default' | 'minimal' | 'immersive' | 'compact' | 'full-artwork';
export type VisualizerMode = 'bars' | 'waveform' | 'circular' | 'spectrum' | 'particles' | 'ambient';
export type DensityMode = 'comfortable' | 'compact';
export type RepeatMode = 'off' | 'all' | 'one';
export type AudioQuality = 'auto' | 'high' | 'medium' | 'low';

export interface EqPreset {
  id: string;
  name: string;
  preampDb: number;
  gains: number[]; // 10 bands
  isCustom?: boolean;
}

export interface EqSettings {
  enabled: boolean;
  preampDb: number;
  activePresetId: string;
  gains: number[];
  customPresets: EqPreset[];
}

export interface VisualizerSettings {
  enabled: boolean;
  mode: VisualizerMode;
  sensitivity: number; // 0.5 - 2.0
  speed: number; // 0.5 - 2.0
  colorMode: 'accent' | 'gradient' | 'mono';
}

export interface AccentPreset {
  id: string;
  name: string;
  darkPrimary: string;
  darkSecondary: string;
  darkSoft: string;
  lightPrimary: string;
  lightSecondary: string;
}
