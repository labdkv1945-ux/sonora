import type { AudioQuality, StreamResolution } from '../../src/types/music.ts';
import { serverConfig } from '../config/env.ts';
import { fetchWithTimeout, isSafeExternalUrl } from '../middleware/security.ts';

export interface ServerPlaybackResolver {
  readonly name: string;
  isConfigured(): boolean;
  resolve(videoId: string, quality: AudioQuality): Promise<StreamResolution>;
}

/**
 * Default resolver when no external authorized playback resolver is configured.
 * Explicitly reports unavailability instead of fabricating playable stream URLs.
 */
class UnconfiguredResolver implements ServerPlaybackResolver {
  readonly name = 'unconfigured';

  isConfigured(): boolean {
    return false;
  }

  async resolve(): Promise<StreamResolution> {
    return {
      available: false,
      provider: this.name,
      reason: 'resolver_not_configured',
      message:
        'No playback resolver is configured on the server. Set PLAYBACK_RESOLVER_URL in your environment variables, or load local audio files / authorized direct stream URLs from the player.',
    };
  }
}

/**
 * Configurable HTTP playback resolver connector.
 * Keeps resolver credentials strictly server-side.
 */
class ExternalHttpResolver implements ServerPlaybackResolver {
  readonly name = 'external-http';

  isConfigured(): boolean {
    return Boolean(serverConfig.playbackResolverUrl);
  }

  async resolve(videoId: string, quality: AudioQuality): Promise<StreamResolution> {
    const baseUrl = serverConfig.playbackResolverUrl;
    const safeBase = isSafeExternalUrl(baseUrl);
    if (!safeBase) {
      return {
        available: false,
        provider: this.name,
        reason: 'upstream_error',
        message: 'Configured PLAYBACK_RESOLVER_URL is invalid or points to a restricted address.',
      };
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };
      if (serverConfig.playbackResolverToken) {
        headers['Authorization'] = `Bearer ${serverConfig.playbackResolverToken}`;
      }

      const res = await fetchWithTimeout(
        safeBase.toString(),
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ videoId, quality }),
        },
        10_000,
      );

      if (!res.ok) {
        return {
          available: false,
          provider: this.name,
          reason: 'upstream_error',
          message: `Playback resolver returned HTTP ${res.status}.`,
        };
      }

      const json = (await res.json()) as Record<string, unknown>;
      const streamUrl = typeof json.streamUrl === 'string' ? json.streamUrl : undefined;
      if (!streamUrl || !isSafeExternalUrl(streamUrl)) {
        return {
          available: false,
          provider: this.name,
          reason: 'unavailable',
          message: 'Playback resolver did not return a valid playable stream URL.',
        };
      }

      return {
        available: true,
        streamUrl,
        mimeType: typeof json.mimeType === 'string' ? json.mimeType : 'audio/mpeg',
        expiresAt: typeof json.expiresAt === 'number' ? json.expiresAt : undefined,
        durationSeconds: typeof json.durationSeconds === 'number' ? json.durationSeconds : undefined,
        bitrate: typeof json.bitrate === 'number' ? json.bitrate : undefined,
        provider: this.name,
        corsEnabled: Boolean(json.corsEnabled),
      };
    } catch (err) {
      return {
        available: false,
        provider: this.name,
        reason: 'network_error',
        message: err instanceof Error ? err.message : 'Failed to contact playback resolver.',
      };
    }
  }
}

export function getPlaybackResolver(): ServerPlaybackResolver {
  return serverConfig.playbackResolverUrl ? new ExternalHttpResolver() : new UnconfiguredResolver();
}
