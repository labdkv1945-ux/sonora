import { z } from 'zod';

const REGION_CODE_RE = /^[a-zA-Z]{2}$/;
const LANGUAGE_CODE_RE = /^[a-zA-Z]{2}(?:-[a-zA-Z0-9]{2,4})?$/;

function normalizeRegion(raw?: string): string {
  const clean = (raw ?? '').trim().toUpperCase();
  return REGION_CODE_RE.test(clean) ? clean : 'ID';
}

function normalizeLanguage(raw?: string): string {
  const clean = (raw ?? '').trim().replace(/_/g, '-');
  if (LANGUAGE_CODE_RE.test(clean)) {
    const [lang, region] = clean.split('-');
    return region ? `${lang.toLowerCase()}-${region.toUpperCase()}` : lang.toLowerCase();
  }
  return 'id';
}

function normalizeProviderName(raw?: string): string {
  const clean = (raw ?? '').trim();
  if (/^[a-zA-Z0-9_-]{1,32}$/.test(clean)) return clean;
  return 'authorized';
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).catch(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).catch('development'),
  FRONTEND_URL: z.string().catch('http://localhost:5173'),
  INNERTUBE_REGION: z.string().optional().default('ID').transform(normalizeRegion),
  INNERTUBE_LANGUAGE: z.string().optional().default('id').transform(normalizeLanguage),
  PLAYBACK_PROVIDER: z.string().optional().default('authorized').transform(normalizeProviderName),
  PLAYBACK_PROVIDER_URL: z.string().trim().optional().default(''),
  PLAYBACK_PROVIDER_API_KEY: z.string().trim().optional().default(''),
  PLAYBACK_RESOLVER_URL: z.string().trim().optional().default(''),
  PLAYBACK_RESOLVER_TOKEN: z.string().trim().optional().default(''),
  ALLOWED_AUDIO_HOSTS: z.string().trim().optional().default(''),
  LYRICS_API_URL: z.string().trim().optional().default('https://lrclib.net'),
  PROVIDER_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).catch(8000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3600000).catch(60000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).catch(120),
  PLAYBACK_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(5000).catch(60),
});

export interface ServerEnvironment {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  frontendUrls: string[];
  innertubeRegion: string;
  innertubeLanguage: string;
  playbackProvider: string;
  playbackProviderUrl: string;
  playbackProviderApiKey: string;
  allowedAudioHosts: string[];
  lyricsApiUrl: string;
  providerTimeoutMs: number;
  rateLimitWindowMs: number;
  rateLimitMax: number;
  playbackRateLimitMax: number;
}

export function loadEnvironment(source: NodeJS.ProcessEnv = process.env): ServerEnvironment {
  const sanitized: Record<string, string | undefined> = {};
  for (const [key, val] of Object.entries(source)) {
    sanitized[key] = typeof val === 'string' && val.trim() === '' ? undefined : val;
  }

  const parsed = envSchema.parse(sanitized);
  const frontendUrls = parsed.FRONTEND_URL.split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  // Support legacy PLAYBACK_RESOLVER_URL / PLAYBACK_RESOLVER_TOKEN names cleanly
  const playbackProviderUrl = parsed.PLAYBACK_PROVIDER_URL || parsed.PLAYBACK_RESOLVER_URL || '';
  const playbackProviderApiKey = parsed.PLAYBACK_PROVIDER_API_KEY || parsed.PLAYBACK_RESOLVER_TOKEN || '';
  const allowedAudioHosts = parsed.ALLOWED_AUDIO_HOSTS.split(',')
    .map((h) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter(Boolean);
  const lyricsApiUrl = (parsed.LYRICS_API_URL || 'https://lrclib.net').replace(/\/+$/, '');

  return {
    port: parsed.PORT,
    nodeEnv: parsed.NODE_ENV,
    frontendUrls: frontendUrls.length > 0 ? frontendUrls : ['http://localhost:5173'],
    innertubeRegion: parsed.INNERTUBE_REGION,
    innertubeLanguage: parsed.INNERTUBE_LANGUAGE,
    playbackProvider: parsed.PLAYBACK_PROVIDER,
    playbackProviderUrl,
    playbackProviderApiKey,
    allowedAudioHosts,
    lyricsApiUrl,
    providerTimeoutMs: parsed.PROVIDER_TIMEOUT_MS,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
    playbackRateLimitMax: parsed.PLAYBACK_RATE_LIMIT_MAX,
  };
}

export const environment = loadEnvironment();
