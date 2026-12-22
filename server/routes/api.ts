import { Router } from 'express';
import type { AudioQuality, SearchFilter } from '../../src/types/music';
import { serverConfig } from '../config/env';
import { createRateLimiter, fetchWithTimeout, isSafeExternalUrl } from '../middleware/security';
import { getPlaybackResolver } from '../providers/playbackResolver';
import {
  getAlbum,
  getArtist,
  getExploreFeed,
  getHomeFeed,
  getNextTracks,
  getPlaylist,
  getSuggestions,
  searchMusic,
} from '../services/innertubeClient';
import { fetchLyrics } from '../services/lyricsService';

export const apiRouter = Router();

const VALID_FILTERS = new Set<SearchFilter>(['all', 'songs', 'videos', 'artists', 'albums', 'playlists']);
const VALID_QUALITIES = new Set<AudioQuality>(['auto', 'high', 'medium', 'low']);
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const BROWSE_ID_RE = /^[a-zA-Z0-9_-]{4,120}$/;

apiRouter.use(createRateLimiter(90, 60_000));

apiRouter.get('/status', (_req, res) => {
  const resolver = getPlaybackResolver();
  res.json({
    innertubeConfigured: true,
    innertubeRegion: serverConfig.innertubeRegion,
    innertubeLanguage: serverConfig.innertubeLanguage,
    playbackResolverConfigured: resolver.isConfigured(),
    lyricsApiUrl: serverConfig.lyricsApiUrl,
    allowedAudioHostsCount: serverConfig.allowedAudioHosts.length,
  });
});

apiRouter.get('/innertube/home', async (_req, res) => {
  try {
    const data = await getHomeFeed();
    res.json(data);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach YouTube Music InnerTube.',
      sections: [],
    });
  }
});

apiRouter.get('/innertube/explore', async (_req, res) => {
  try {
    const data = await getExploreFeed();
    res.json(data);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to load Explore catalog.',
      sections: [],
      moods: [],
    });
  }
});

apiRouter.get('/innertube/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const filterRaw = typeof req.query.filter === 'string' ? req.query.filter.toLowerCase() : 'all';
  const continuation = typeof req.query.continuation === 'string' ? req.query.continuation.trim() : undefined;

  if (!continuation && (!q || q.length > 160)) {
    res.status(400).json({ error: 'Search query must be between 1 and 160 characters.' });
    return;
  }

  const filter: SearchFilter = VALID_FILTERS.has(filterRaw as SearchFilter) ? (filterRaw as SearchFilter) : 'all';

  try {
    const result = await searchMusic(q, filter, continuation);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Search request failed.',
      items: [],
    });
  }
});

apiRouter.get('/innertube/suggestions', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 100) {
    res.json({ suggestions: [] });
    return;
  }
  try {
    const suggestions = await getSuggestions(q);
    res.json({ suggestions });
  } catch {
    res.json({ suggestions: [] });
  }
});

apiRouter.get('/innertube/artist/:id', async (req, res) => {
  const id = req.params.id;
  if (!BROWSE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid artist identifier.' });
    return;
  }
  try {
    const artist = await getArtist(id);
    res.json(artist);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not load artist.' });
  }
});

apiRouter.get('/innertube/album/:id', async (req, res) => {
  const id = req.params.id;
  if (!BROWSE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid album identifier.' });
    return;
  }
  try {
    const album = await getAlbum(id);
    res.json(album);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not load album.' });
  }
});

apiRouter.get('/innertube/playlist/:id', async (req, res) => {
  const id = req.params.id;
  if (!BROWSE_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid playlist identifier.' });
    return;
  }
  try {
    const playlist = await getPlaylist(id);
    res.json(playlist);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not load playlist.' });
  }
});

apiRouter.get('/innertube/next/:videoId', async (req, res) => {
  const videoId = req.params.videoId;
  if (!VIDEO_ID_RE.test(videoId)) {
    res.status(400).json({ error: 'Invalid video identifier.' });
    return;
  }
  try {
    const tracks = await getNextTracks(videoId);
    res.json({ tracks });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not load related tracks.', tracks: [] });
  }
});

apiRouter.get('/lyrics', async (req, res) => {
  const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
  const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
  const album = typeof req.query.album === 'string' ? req.query.album.trim() : undefined;
  const durationRaw = typeof req.query.duration === 'string' ? Number(req.query.duration) : undefined;

  if (!title || !artist || title.length > 200 || artist.length > 200) {
    res.status(400).json({ found: false, lines: [], message: 'Track title and artist are required.' });
    return;
  }

  const result = await fetchLyrics({
    title,
    artist,
    album,
    durationSeconds: Number.isFinite(durationRaw) ? durationRaw : undefined,
  });
  res.json(result);
});

apiRouter.post('/playback/resolve', async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const videoId = typeof body?.videoId === 'string' ? body.videoId.trim() : '';
  const qualityRaw = typeof body?.quality === 'string' ? body.quality : 'auto';
  const quality: AudioQuality = VALID_QUALITIES.has(qualityRaw as AudioQuality) ? (qualityRaw as AudioQuality) : 'auto';

  if (!VIDEO_ID_RE.test(videoId)) {
    res.status(400).json({
      available: false,
      reason: 'invalid_id',
      message: 'A valid track identifier is required.',
    });
    return;
  }

  const resolver = getPlaybackResolver();
  const resolution = await resolver.resolve(videoId, quality);
  res.status(resolution.available ? 200 : 503).json(resolution);
});

/**
 * Strictly allowlisted audio proxy for CORS-clean Web Audio API equalization & visualization
 * when using an explicitly configured resolver or ALLOWED_AUDIO_HOSTS.
 */
apiRouter.get('/audio-proxy', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  if (!rawUrl || serverConfig.allowedAudioHosts.length === 0) {
    res.status(403).json({ error: 'Audio proxy is disabled unless ALLOWED_AUDIO_HOSTS is configured.' });
    return;
  }
  const safe = isSafeExternalUrl(rawUrl, serverConfig.allowedAudioHosts);
  if (!safe) {
    res.status(403).json({ error: 'Requested audio host is not in ALLOWED_AUDIO_HOSTS.' });
    return;
  }

  try {
    const headers: Record<string, string> = {};
    if (typeof req.headers.range === 'string') headers['Range'] = req.headers.range;
    const upstream = await fetchWithTimeout(safe.toString(), { headers }, 15_000);
    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).end();
      return;
    }

    res.status(upstream.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }
    res.setHeader('Cache-Control', 'no-store');

    if (!upstream.body) {
      res.end();
      return;
    }
    const reader = upstream.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    };
    await pump();
  } catch {
    res.status(502).end();
  }
});
