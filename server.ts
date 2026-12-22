import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './server/routes/api.ts';
import { buildCorsOptions } from './server/src/app.ts';
import { environment } from './server/src/config/environment.ts';
import { errorHandler } from './server/src/middleware/error-handler.ts';
import { AuthorizedPlaybackProvider } from './server/src/providers/authorized-provider.ts';
import { createHealthRouter } from './server/src/routes/health.routes.ts';
import { createPlaybackRouter } from './server/src/routes/playback.routes.ts';
import { PlaybackService } from './server/src/services/playback.service.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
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

  const listenPort = Number(process.env.SONORA_PORT || 3000);
  const allowedOrigins = Array.from(
    new Set([
      ...environment.frontendUrls,
      `http://localhost:${listenPort}`,
      `http://127.0.0.1:${listenPort}`,
    ]),
  );
  app.use(cors(buildCorsOptions(allowedOrigins)));
  app.use(express.json({ limit: '64kb' }));

  const playbackProvider = new AuthorizedPlaybackProvider({
    providerName: environment.playbackProvider,
    baseUrl: environment.playbackProviderUrl,
    apiKey: environment.playbackProviderApiKey,
    allowedAudioHosts: environment.allowedAudioHosts,
    timeoutMs: environment.providerTimeoutMs,
  });
  const playbackService = new PlaybackService(playbackProvider);

  app.use('/api', createHealthRouter(playbackService));
  app.use(
    '/api/playback',
    createPlaybackRouter(playbackService, {
      windowMs: environment.rateLimitWindowMs,
      max: environment.playbackRateLimitMax,
    }),
  );
  app.use('/api', apiRouter);
  app.use('/api', errorHandler);

  const isProd = process.env.NODE_ENV === 'production';
  let closeVite: (() => Promise<void>) | null = null;
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    closeVite = () => vite.close();
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(listenPort, '0.0.0.0', () => {
    console.log(`SONORA PRO server listening on http://localhost:${listenPort}`);
  });

  server.on('error', (err) => {
    console.error('Server listen error:', err);
    process.exit(1);
  });

  const shutdown = async () => {
    server.close(() => {
      if (closeVite) {
        void closeVite().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.once('SIGTERM', () => void shutdown());
  process.once('SIGINT', () => void shutdown());
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
