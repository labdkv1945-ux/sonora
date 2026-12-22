import { Router } from 'express';
import { createPlaybackController } from '../controllers/playback.controller.ts';
import { createPlaybackRateLimiter } from '../middleware/rate-limiter.ts';
import type { RateLimiterOptions } from '../middleware/rate-limiter.ts';
import type { PlaybackService } from '../services/playback.service.ts';

export function createPlaybackRouter(
  playbackService: PlaybackService,
  rateLimitOptions?: RateLimiterOptions,
): Router {
  const router = Router();
  const controller = createPlaybackController(playbackService);

  router.use(createPlaybackRateLimiter(rateLimitOptions));

  router.get('/provider', controller.getProviderInfoHandler);
  router.get('/resolve/:trackId', controller.resolveTrackHandler);
  router.post('/refresh', controller.refreshStreamHandler);
  router.post('/resolve', controller.resolveTrackPostHandler);

  return router;
}
