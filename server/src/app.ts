import cors, { type CorsOptions } from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { environment } from './config/environment.ts';
import type { ServerEnvironment } from './config/environment.ts';
import { errorHandler, notFoundHandler } from './middleware/error-handler.ts';
import { createApiRateLimiter } from './middleware/rate-limiter.ts';
import { AuthorizedPlaybackProvider } from './providers/authorized-provider.ts';
import type { PlaybackProvider } from './providers/playback-provider.interface.ts';
import { createHealthRouter } from './routes/health.routes.ts';
import { createPlaybackRouter } from './routes/playback.routes.ts';
import { PlaybackService } from './services/playback.service.ts';

export interface CreateAppOptions {
  env?: ServerEnvironment;
  provider?: PlaybackProvider;
  rateLimitMax?: number;
  playbackRateLimitMax?: number;
  rateLimitWindowMs?: number;
}

export function buildCorsOptions(allowedOrigins: string[]): CorsOptions {
  const normalized = new Set(allowedOrigins.map((o) => o.replace(/\/+$/, '')));
  return {
    origin(origin, callback) {
      // Allow same-origin / server-to-server / curl requests without an Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const clean = origin.replace(/\/+$/, '');
      if (normalized.has('*') || normalized.has(clean)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  };
}

export function createApp(options: CreateAppOptions = {}): Express {
  const env = options.env ?? environment;
  const provider =
    options.provider ??
    new AuthorizedPlaybackProvider({
      providerName: env.playbackProvider,
      baseUrl: env.playbackProviderUrl,
      apiKey: env.playbackProviderApiKey,
      allowedAudioHosts: env.allowedAudioHosts,
      timeoutMs: env.providerTimeoutMs,
    });

  const playbackService = new PlaybackService(provider);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(cors(buildCorsOptions(env.frontendUrls)));
  app.use(express.json({ limit: '32kb' }));

  app.use(
    '/api',
    createApiRateLimiter({
      windowMs: options.rateLimitWindowMs ?? env.rateLimitWindowMs,
      max: options.rateLimitMax ?? env.rateLimitMax,
    }),
  );

  app.use('/api', createHealthRouter(playbackService));
  app.use(
    '/api/playback',
    createPlaybackRouter(playbackService, {
      windowMs: options.rateLimitWindowMs ?? env.rateLimitWindowMs,
      max: options.playbackRateLimitMax ?? env.playbackRateLimitMax,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
