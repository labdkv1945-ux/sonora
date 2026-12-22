import type {
  AudioQualityLevel,
  ProviderInfo,
  ResolvedStreamData,
  StreamValidationResult,
} from '../types/playback.types.ts';

export interface PlaybackProvider {
  resolveTrack(trackId: string, quality?: AudioQualityLevel): Promise<ResolvedStreamData>;
  refreshStream(trackId: string, quality?: AudioQualityLevel): Promise<ResolvedStreamData>;
  validateStream(streamUrl: string, mimeType?: string, expiresAt?: string | null): StreamValidationResult;
  getProviderInfo(): ProviderInfo;
}
