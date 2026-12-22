import type { AudioQuality, StreamResolution, Track } from '../../types/music';
import { safeExternalUrl } from '../../utils/format';
import {
  refreshStream as refreshStreamApi,
  resolveTrack as resolveTrackApi,
} from './playbackApi';

export interface PlaybackInfo {
  trackId: string;
  providerName: string;
  streamUrl?: string;
  expiresAt?: number;
  corsEnabled: boolean;
}

export interface PlaybackProvider {
  readonly name: string;
  getStream(track: Track, quality: AudioQuality): Promise<StreamResolution>;
  refreshStream(track: Track, quality: AudioQuality): Promise<StreamResolution>;
  getPlaybackInfo(trackId: string): PlaybackInfo | null;
  validateStream(resolution: StreamResolution): boolean;
  dispose(): void;
}

export class DirectSourceProvider implements PlaybackProvider {
  readonly name = 'direct-local';
  private infoMap = new Map<string, PlaybackInfo>();

  async getStream(track: Track): Promise<StreamResolution> {
    if (!track.localSourceUrl) {
      return {
        available: false,
        provider: this.name,
        reason: 'unavailable',
        message: 'No local or direct audio source attached to this track.',
      };
    }
    const safe = safeExternalUrl(track.localSourceUrl);
    if (!safe) {
      return {
        available: false,
        provider: this.name,
        reason: 'unavailable',
        message: 'The audio source URL is not valid.',
      };
    }
    const isBlob = safe.startsWith('blob:');
    this.infoMap.set(track.id, {
      trackId: track.id,
      providerName: this.name,
      streamUrl: safe,
      corsEnabled: isBlob,
    });
    return {
      available: true,
      streamUrl: safe,
      provider: this.name,
      durationSeconds: track.durationSeconds,
      corsEnabled: isBlob,
    };
  }

  async refreshStream(track: Track): Promise<StreamResolution> {
    return this.getStream(track);
  }

  getPlaybackInfo(trackId: string): PlaybackInfo | null {
    return this.infoMap.get(trackId) ?? null;
  }

  validateStream(resolution: StreamResolution): boolean {
    return Boolean(resolution.available && resolution.streamUrl && safeExternalUrl(resolution.streamUrl));
  }

  dispose(): void {
    this.infoMap.clear();
  }
}

export class BackendResolverProvider implements PlaybackProvider {
  readonly name = 'authorized';
  private infoMap = new Map<string, PlaybackInfo>();

  async getStream(track: Track, quality: AudioQuality): Promise<StreamResolution> {
    const resolution = await resolveTrackApi(track.id, quality);
    if (resolution.available && resolution.streamUrl) {
      this.infoMap.set(track.id, {
        trackId: track.id,
        providerName: resolution.provider || this.name,
        streamUrl: resolution.streamUrl,
        expiresAt: resolution.expiresAt,
        corsEnabled: Boolean(resolution.corsEnabled),
      });
    }
    return resolution;
  }

  async refreshStream(track: Track, quality: AudioQuality): Promise<StreamResolution> {
    this.infoMap.delete(track.id);
    const resolution = await refreshStreamApi(track.id, quality);
    if (resolution.available && resolution.streamUrl) {
      this.infoMap.set(track.id, {
        trackId: track.id,
        providerName: resolution.provider || this.name,
        streamUrl: resolution.streamUrl,
        expiresAt: resolution.expiresAt,
        corsEnabled: Boolean(resolution.corsEnabled),
      });
    }
    return resolution;
  }

  getPlaybackInfo(trackId: string): PlaybackInfo | null {
    return this.infoMap.get(trackId) ?? null;
  }

  validateStream(resolution: StreamResolution): boolean {
    if (!resolution.available || !resolution.streamUrl) return false;
    if (resolution.expiresAt && Date.now() >= resolution.expiresAt - 15_000) return false;
    return Boolean(safeExternalUrl(resolution.streamUrl));
  }

  dispose(): void {
    this.infoMap.clear();
  }
}

export function selectProviderForTrack(
  track: Track,
  direct: DirectSourceProvider,
  backend: BackendResolverProvider,
): PlaybackProvider {
  if (track.localSourceUrl) return direct;
  return backend;
}
