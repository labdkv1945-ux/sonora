import type { ProviderInfo } from '../types/playback.types.ts';
import type { PlaybackProvider } from './playback-provider.interface.ts';

/**
 * Modular server-side playback provider registry.
 *
 * Future official, licensed lossless providers (e.g. a regionally supported Hi-Res SDK
 * or an authorized B2B audio API) can be registered here without modifying controllers,
 * routes, middleware, or frontend player contracts.
 *
 * Region-restricted or unconfigured providers remain cleanly inactive and never emit
 * blocking errors or fabricated stream URLs.
 */
export class ServerPlaybackProviderRegistry {
  private readonly providers = new Map<string, PlaybackProvider>();

  register(name: string, provider: PlaybackProvider): void {
    const key = name.trim().toLowerCase();
    if (!key) {
      throw new Error('Playback provider name must not be empty.');
    }
    this.providers.set(key, provider);
  }

  unregister(name: string): boolean {
    return this.providers.delete(name.trim().toLowerCase());
  }

  get(name: string): PlaybackProvider | null {
    return this.providers.get(name.trim().toLowerCase()) ?? null;
  }

  listNames(): string[] {
    return Array.from(this.providers.keys());
  }

  listInfo(): ProviderInfo[] {
    return Array.from(this.providers.values()).map((provider) => provider.getProviderInfo());
  }

  /**
   * Resolves the preferred provider if registered, otherwise falls back to the first
   * configured provider, and finally to the first registered provider so callers receive
   * an honest PROVIDER_NOT_CONFIGURED response instead of crashing.
   */
  resolveActive(preferredName?: string): PlaybackProvider | null {
    if (preferredName) {
      const preferred = this.get(preferredName);
      if (preferred) return preferred;
    }
    for (const provider of this.providers.values()) {
      if (provider.getProviderInfo().configured) return provider;
    }
    const first = this.providers.values().next();
    return first.done ? null : first.value;
  }
}
