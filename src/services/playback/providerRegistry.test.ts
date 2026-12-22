import assert from 'node:assert/strict';
import test from 'node:test';
import type { AudioQuality, StreamResolution, Track } from '../../types/music.ts';
import {
  BackendResolverProvider,
  DirectSourceProvider,
  type PlaybackInfo,
  type PlaybackProvider,
} from './provider.ts';
import {
  createDefaultProviderRegistry,
  PlaybackProviderRegistry,
} from './providerRegistry.ts';

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'track_01',
    title: 'Test Track',
    artists: [{ name: 'Test Artist' }],
    thumbnail: '',
    type: 'song',
    ...overrides,
  };
}

class MockLosslessProvider implements PlaybackProvider {
  readonly name: string;
  disposed = false;

  constructor(name: string) {
    this.name = name;
  }

  async getStream(track: Track, _quality: AudioQuality): Promise<StreamResolution> {
    return {
      available: true,
      streamUrl: `https://licensed.example.com/${track.id}.flac`,
      provider: this.name,
      corsEnabled: true,
    };
  }

  async refreshStream(track: Track, quality: AudioQuality): Promise<StreamResolution> {
    return this.getStream(track, quality);
  }

  getPlaybackInfo(_trackId: string): PlaybackInfo | null {
    return null;
  }

  validateStream(resolution: StreamResolution): boolean {
    return Boolean(resolution.available && resolution.streamUrl);
  }

  dispose(): void {
    this.disposed = true;
  }
}

test('default registry routes local tracks to direct-local and remote tracks to authorized', () => {
  const direct = new DirectSourceProvider();
  const backend = new BackendResolverProvider();
  const registry = createDefaultProviderRegistry(direct, backend);

  const localTrack = makeTrack({ localSourceUrl: 'blob:local-audio' });
  const remoteTrack = makeTrack({ id: 'remote_123' });

  assert.equal(registry.selectForTrack(localTrack)?.name, 'direct-local');
  assert.equal(registry.selectForTrack(remoteTrack)?.name, 'authorized');
});

test('custom future lossless provider overrides remote selection by priority and respects disabled flag', () => {
  const registry = createDefaultProviderRegistry(
    new DirectSourceProvider(),
    new BackendResolverProvider(),
  );

  const futureLossless = new MockLosslessProvider('future-official-lossless');
  registry.register(futureLossless, {
    label: 'Future Official Lossless Provider',
    enabled: false,
    priority: 80,
    supportsLossless: true,
    regionNote: 'Belum tersedia di wilayah ini.',
  });

  // Disabled provider is skipped
  assert.equal(registry.selectForTrack(makeTrack())?.name, 'authorized');

  // Once enabled, higher priority wins for remote tracks, while local still uses direct-local
  assert.equal(registry.setEnabled('future-official-lossless', true), true);
  assert.equal(registry.selectForTrack(makeTrack())?.name, 'future-official-lossless');
  assert.equal(
    registry.selectForTrack(makeTrack({ localSourceUrl: 'blob:flac-24bit' }))?.name,
    'direct-local',
  );

  // Unregistering disposes cleanly and falls back to authorized
  assert.equal(registry.unregister('future-official-lossless'), true);
  assert.equal(futureLossless.disposed, true);
  assert.equal(registry.selectForTrack(makeTrack())?.name, 'authorized');
});

test('empty registry safely returns null without throwing', () => {
  const registry = new PlaybackProviderRegistry();
  assert.equal(registry.selectForTrack(makeTrack()), null);
  assert.equal(registry.selectForTrack(makeTrack({ localSourceUrl: 'blob:x' })), null);
});
