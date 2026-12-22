import type { Track } from '../../types/music';
import {
  BackendResolverProvider,
  DirectSourceProvider,
  type PlaybackProvider,
} from './provider';

export interface PlaybackProviderDescriptor {
  name: string;
  label: string;
  enabled: boolean;
  priority: number;
  supportsLossless: boolean;
  supportsLocalFiles: boolean;
  supportsRefresh: boolean;
  regionNote?: string;
  provider: PlaybackProvider;
}

export interface RegisterProviderOptions {
  label: string;
  enabled?: boolean;
  priority?: number;
  supportsLossless?: boolean;
  supportsLocalFiles?: boolean;
  supportsRefresh?: boolean;
  regionNote?: string;
}

/**
 * Modular frontend playback provider registry.
 *
 * Allows registering future official, licensed lossless providers without changing
 * player UI, queue, playlist, equalizer, or discovery flows.
 *
 * Rules:
 * - Local/direct audio tracks always route to a local-capable provider.
 * - Remote tracks route to the highest-priority enabled non-local provider.
 * - Disabled or region-restricted providers (such as TIDAL in Indonesia) are never
 *   selected automatically and never block the application.
 */
export class PlaybackProviderRegistry {
  private entries = new Map<string, PlaybackProviderDescriptor>();

  register(provider: PlaybackProvider, options: RegisterProviderOptions): void {
    this.entries.set(provider.name, {
      name: provider.name,
      label: options.label,
      enabled: options.enabled ?? true,
      priority: options.priority ?? 50,
      supportsLossless: options.supportsLossless ?? false,
      supportsLocalFiles: options.supportsLocalFiles ?? false,
      supportsRefresh: options.supportsRefresh ?? false,
      regionNote: options.regionNote,
      provider,
    });
  }

  unregister(name: string): boolean {
    const existing = this.entries.get(name);
    if (!existing) return false;
    existing.provider.dispose();
    return this.entries.delete(name);
  }

  setEnabled(name: string, enabled: boolean): boolean {
    const existing = this.entries.get(name);
    if (!existing) return false;
    existing.enabled = enabled;
    return true;
  }

  get(name: string): PlaybackProviderDescriptor | null {
    return this.entries.get(name) ?? null;
  }

  list(): PlaybackProviderDescriptor[] {
    return Array.from(this.entries.values()).sort((a, b) => b.priority - a.priority);
  }

  listEnabled(): PlaybackProviderDescriptor[] {
    return this.list().filter((entry) => entry.enabled);
  }

  selectForTrack(track: Track): PlaybackProvider | null {
    const enabled = this.listEnabled();
    if (track.localSourceUrl) {
      const localProvider = enabled.find((entry) => entry.supportsLocalFiles);
      return localProvider?.provider ?? null;
    }
    const remoteProvider = enabled.find((entry) => !entry.supportsLocalFiles);
    return remoteProvider?.provider ?? null;
  }

  disposeAll(): void {
    for (const entry of this.entries.values()) {
      entry.provider.dispose();
    }
    this.entries.clear();
  }
}

export function createDefaultProviderRegistry(
  direct: DirectSourceProvider,
  backend: BackendResolverProvider,
): PlaybackProviderRegistry {
  const registry = new PlaybackProviderRegistry();

  registry.register(direct, {
    label: 'Local Audio (FLAC 16/24-bit, WAV, MP3, M4A, OGG)',
    enabled: true,
    priority: 100,
    supportsLossless: true,
    supportsLocalFiles: true,
    supportsRefresh: false,
  });

  registry.register(backend, {
    label: 'Authorized Playback Resolver (Opsional)',
    enabled: true,
    priority: 50,
    supportsLossless: false,
    supportsLocalFiles: false,
    supportsRefresh: true,
  });

  return registry;
}

export function getDefaultProviderSummary(): Array<{
  name: string;
  label: string;
  enabled: boolean;
  supportsLossless: boolean;
  supportsLocalFiles: boolean;
}> {
  return [
    {
      name: 'direct-local',
      label: 'Local Audio (FLAC 16/24-bit, WAV, MP3, M4A, OGG)',
      enabled: true,
      supportsLossless: true,
      supportsLocalFiles: true,
    },
    {
      name: 'authorized',
      label: 'Authorized Playback Resolver (Opsional)',
      enabled: true,
      supportsLossless: false,
      supportsLocalFiles: false,
    },
  ];
}
