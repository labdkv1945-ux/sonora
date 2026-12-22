export const serverConfig = {
  port: Number(process.env.PORT || 3000),
  innertubeRegion: (process.env.INNERTUBE_REGION || 'US').slice(0, 8),
  innertubeLanguage: (process.env.INNERTUBE_LANGUAGE || 'en').slice(0, 8),
  playbackResolverUrl: (process.env.PLAYBACK_RESOLVER_URL || '').trim(),
  playbackResolverToken: (process.env.PLAYBACK_RESOLVER_TOKEN || '').trim(),
  lyricsApiUrl: (process.env.LYRICS_API_URL || 'https://lrclib.net').replace(/\/+$/, ''),
  allowedAudioHosts: (process.env.ALLOWED_AUDIO_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
};
