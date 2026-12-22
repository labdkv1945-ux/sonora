/**
 * Official TIDAL Player SDK adapter boundary.
 *
 * Per TIDAL Developer Platform rules:
 * - Protected audio playback MUST run through the official @tidal-music/player SDK
 *   paired with @tidal-music/auth credentials.
 * - Never extract raw protected stream URLs, decipher DRM, or claim FLAC/Hi-Res
 *   availability unless the official SDK actively verifies the active stream quality.
 */
export interface TidalPlaybackCapabilities {
  enabled: boolean;
  sdkInstalled: boolean;
  ready: boolean;
  verifiedQuality: 'FLAC' | 'AAC' | 'UNKNOWN' | null;
  reason: string;
}

export interface TidalPlaybackAdapter {
  getCapabilities(): TidalPlaybackCapabilities;
  loadTrack(trackId: string): Promise<{ started: boolean; message: string }>;
  dispose(): void;
}

export function createTidalSdkAdapter(): TidalPlaybackAdapter {
  return {
    getCapabilities(): TidalPlaybackCapabilities {
      return {
        enabled: false,
        sdkInstalled: false,
        ready: false,
        verifiedQuality: null,
        reason:
          'Integrasi TIDAL dinonaktifkan secara default (ketersediaan wilayah dibatasi di Indonesia). Gunakan pemutar file audio lokal (termasuk FLAC) atau provider resmi lain yang mendukung wilayah Anda.',
      };
    },
    async loadTrack(): Promise<{ started: boolean; message: string }> {
      return {
        started: false,
        message:
          'TIDAL dinonaktifkan secara default dan tidak diperlukan untuk menggunakan SONORA PRO.',
      };
    },
    dispose(): void {
      // No active SDK session attached
    },
  };
}
