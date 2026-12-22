import { Router } from 'express';
import type { PlaybackService } from '../services/playback.service.ts';

export function createHealthRouter(playbackService?: PlaybackService): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const providerInfo = playbackService?.getProviderInfo();
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'sonora-playback-resolver',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        providerConfigured: providerInfo ? providerInfo.configured : false,
      },
    });
  });

  return router;
}
