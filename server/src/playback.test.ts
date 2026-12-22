import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from './app.ts';
import { loadEnvironment } from './config/environment.ts';
import { AuthorizedPlaybackProvider } from './providers/authorized-provider.ts';
import { ServerPlaybackProviderRegistry } from './providers/provider-registry.ts';
import { getTidalIntegrationStatus } from './providers/tidal-sdk-reference.ts';
import { isAllowedAudioHost, validateSafeHttpUrl } from './services/stream-validator.service.ts';

async function withServer(
  app: ReturnType<typeof createApp>,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

function testEnv(overrides: Partial<NodeJS.ProcessEnv> = {}) {
  return loadEnvironment({
    PORT: '3001',
    NODE_ENV: 'test',
    FRONTEND_URL: 'http://localhost:5173',
    INNERTUBE_REGION: 'ID',
    INNERTUBE_LANGUAGE: 'id',
    PLAYBACK_PROVIDER: 'authorized',
    PLAYBACK_PROVIDER_URL: '',
    PLAYBACK_PROVIDER_API_KEY: '',
    ...overrides,
  });
}

test('1. Backend health endpoint returns ok status', async () => {
  const app = createApp({ env: testEnv() });
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      success: boolean;
      data: { status: string; providerConfigured: boolean };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.providerConfigured, false);
  });
});

test('2. Missing provider returns PROVIDER_NOT_CONFIGURED and honest provider info', async () => {
  const app = createApp({ env: testEnv() });
  await withServer(app, async (baseUrl) => {
    const infoRes = await fetch(`${baseUrl}/api/playback/provider`);
    assert.equal(infoRes.status, 200);
    const info = (await infoRes.json()) as {
      success: boolean;
      data: { configured: boolean; name: string; requiresApiKey: boolean; hasApiKey: boolean };
    };
    assert.equal(info.success, true);
    assert.equal(info.data.configured, false);
    assert.equal(info.data.name, 'authorized');
    assert.equal(info.data.requiresApiKey, false);
    assert.equal(info.data.hasApiKey, false);

    const resolveRes = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ`);
    assert.equal(resolveRes.status, 503);
    const err = (await resolveRes.json()) as {
      success: boolean;
      error: { code: string; message: string };
    };
    assert.equal(err.success, false);
    assert.equal(err.error.code, 'PROVIDER_NOT_CONFIGURED');
  });
});

test('3. Invalid track ID returns 400 INVALID_TRACK_ID on resolve and refresh', async () => {
  const app = createApp({ env: testEnv() });
  await withServer(app, async (baseUrl) => {
    const res1 = await fetch(`${baseUrl}/api/playback/resolve/bad!`);
    assert.equal(res1.status, 400);
    const body1 = (await res1.json()) as { success: boolean; error: { code: string } };
    assert.equal(body1.success, false);
    assert.equal(body1.error.code, 'INVALID_TRACK_ID');

    const res2 = await fetch(`${baseUrl}/api/playback/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackId: 'x' }),
    });
    assert.equal(res2.status, 400);
    const body2 = (await res2.json()) as { success: boolean; error: { code: string } };
    assert.equal(body2.success, false);
    assert.equal(body2.error.code, 'INVALID_TRACK_ID');
  });
});

test('4. Provider timeout returns 504 PROVIDER_TIMEOUT', async () => {
  const slowFetch: typeof fetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      const signal = init?.signal;
      if (signal) {
        signal.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted.');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      }
    });

  const provider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 500,
    fetchImpl: slowFetch,
  });
  const app = createApp({ env: testEnv(), provider });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ`);
    assert.equal(res.status, 504);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'PROVIDER_TIMEOUT');
  });
});

test('5. Invalid stream response and unsupported MIME type return 502', async () => {
  const badPayloadProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 2000,
    fetchImpl: async () =>
      new Response(JSON.stringify({ wrong: 'shape' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  await withServer(createApp({ env: testEnv(), provider: badPayloadProvider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ`);
    assert.equal(res.status, 502);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    assert.equal(body.error.code, 'INVALID_STREAM_RESPONSE');
  });

  const badMimeProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 2000,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          streamUrl: 'https://cdn.example.com/file.html',
          mimeType: 'text/html',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });
  await withServer(createApp({ env: testEnv(), provider: badMimeProvider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ`);
    assert.equal(res.status, 502);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    assert.equal(body.error.code, 'UNSUPPORTED_MIME_TYPE');
  });

  // SSRF check must block loopback, metadata, private IPs, and non-HTTP schemes
  assert.equal(validateSafeHttpUrl('http://127.0.0.1/audio.mp3'), null);
  assert.equal(validateSafeHttpUrl('http://localhost:3000/audio.mp3'), null);
  assert.equal(validateSafeHttpUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(validateSafeHttpUrl('http://10.0.0.5/audio.mp3'), null);
  assert.equal(validateSafeHttpUrl('file:///etc/passwd'), null);
});

test('6. Valid authorized stream response returns normalized payload without leaking API key', async () => {
  let seenAuthHeader: string | null = null;
  const futureExpiry = new Date(Date.now() + 3_600_000).toISOString();

  const validProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com/v1',
    apiKey: 'super-secret-key-should-never-leak',
    timeoutMs: 2000,
    fetchImpl: async (input, init) => {
      const headers = new Headers(init?.headers);
      seenAuthHeader = headers.get('Authorization');
      assert.match(String(input), /\/v1\/resolve\/dQw4w9WgXcQ\?quality=high$/);
      return new Response(
        JSON.stringify({
          streamUrl: 'https://cdn.example.com/streams/track-1.mp3',
          mimeType: 'audio/mpeg',
          expiresAt: futureExpiry,
          durationSeconds: 212,
          corsEnabled: true,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  await withServer(createApp({ env: testEnv(), provider: validProvider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ?quality=high`);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.equal(text.includes('super-secret-key'), false);

    const body = JSON.parse(text) as {
      success: boolean;
      data: {
        trackId: string;
        streamUrl: string;
        mimeType: string;
        expiresAt: string;
        provider: string;
      };
    };
    assert.equal(seenAuthHeader, 'Bearer super-secret-key-should-never-leak');
    assert.equal(body.success, true);
    assert.equal(body.data.trackId, 'dQw4w9WgXcQ');
    assert.equal(body.data.streamUrl, 'https://cdn.example.com/streams/track-1.mp3');
    assert.equal(body.data.mimeType, 'audio/mpeg');
    assert.equal(body.data.expiresAt, futureExpiry);
    assert.equal(body.data.provider, 'authorized');

    // Also verify provider info does not leak the secret key
    const infoRes = await fetch(`${baseUrl}/api/playback/provider`);
    const infoText = await infoRes.text();
    assert.equal(infoText.includes('super-secret-key'), false);
    const info = JSON.parse(infoText) as { data: { hasApiKey: boolean; configured: boolean } };
    assert.equal(info.data.configured, true);
    assert.equal(info.data.hasApiKey, true);
  });
});

test('7. Expired stream triggers automatic refresh, and returns 410 if refresh stays expired', async () => {
  const pastExpiry = new Date(Date.now() - 60_000).toISOString();
  const futureExpiry = new Date(Date.now() + 3_600_000).toISOString();
  let calls: string[] = [];

  const autoRefreshProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 2000,
    fetchImpl: async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/refresh')) {
        return new Response(
          JSON.stringify({
            streamUrl: 'https://cdn.example.com/streams/refreshed.m4a',
            mimeType: 'audio/mp4',
            expiresAt: futureExpiry,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          streamUrl: 'https://cdn.example.com/streams/old.m4a',
          mimeType: 'audio/mp4',
          expiresAt: pastExpiry,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  await withServer(createApp({ env: testEnv(), provider: autoRefreshProvider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/track_12345`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { success: boolean; data: { streamUrl: string } };
    assert.equal(body.success, true);
    assert.equal(body.data.streamUrl, 'https://cdn.example.com/streams/refreshed.m4a');
    assert.equal(calls.length, 2);
  });

  const permanentlyExpiredProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 2000,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          streamUrl: 'https://cdn.example.com/streams/expired.mp3',
          mimeType: 'audio/mpeg',
          expiresAt: pastExpiry,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });

  await withServer(
    createApp({ env: testEnv(), provider: permanentlyExpiredProvider }),
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/playback/resolve/track_12345`);
      assert.equal(res.status, 410);
      const body = (await res.json()) as { success: boolean; error: { code: string } };
      assert.equal(body.error.code, 'STREAM_EXPIRED');
    },
  );
});

test('8. POST /api/playback/refresh returns refreshed stream payload', async () => {
  const futureExpiry = new Date(Date.now() + 1_800_000).toISOString();
  const provider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    timeoutMs: 2000,
    fetchImpl: async (input, init) => {
      assert.equal(init?.method, 'POST');
      assert.match(String(input), /\/refresh$/);
      const parsed = JSON.parse(String(init?.body)) as { trackId: string; quality: string };
      assert.equal(parsed.trackId, 'track_refresh_01');
      assert.equal(parsed.quality, 'medium');
      return new Response(
        JSON.stringify({
          streamUrl: 'https://cdn.example.com/streams/fresh-audio.ogg',
          mimeType: 'audio/ogg',
          expiresAt: futureExpiry,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });

  await withServer(createApp({ env: testEnv(), provider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackId: 'track_refresh_01', quality: 'medium' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      success: boolean;
      data: { streamUrl: string; mimeType: string };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.streamUrl, 'https://cdn.example.com/streams/fresh-audio.ogg');
    assert.equal(body.data.mimeType, 'audio/ogg');
  });
});

test('9. CORS allows configured FRONTEND_URL and omits header for unknown origin', async () => {
  const app = createApp({ env: testEnv({ FRONTEND_URL: 'https://sonora.example.com' }) });
  await withServer(app, async (baseUrl) => {
    const allowedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://sonora.example.com' },
    });
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://sonora.example.com');

    const deniedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.net' },
    });
    assert.equal(deniedRes.headers.get('access-control-allow-origin'), null);
  });
});

test('10. Rate limiting returns 429 RATE_LIMITED once threshold is exceeded', async () => {
  const app = createApp({
    env: testEnv(),
    rateLimitMax: 20,
    playbackRateLimitMax: 2,
    rateLimitWindowMs: 60_000,
  });

  await withServer(app, async (baseUrl) => {
    const r1 = await fetch(`${baseUrl}/api/playback/provider`);
    const r2 = await fetch(`${baseUrl}/api/playback/provider`);
    const r3 = await fetch(`${baseUrl}/api/playback/provider`);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    const body = (await r3.json()) as { success: boolean; error: { code: string } };
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'RATE_LIMITED');
  });
});

test('11. ALLOWED_AUDIO_HOSTS validates resolved stream hosts for external providers', async () => {
  assert.equal(isAllowedAudioHost('cdn.example.com', ['cdn.example.com']), true);
  assert.equal(isAllowedAudioHost('eu.audio.example.com', ['*.audio.example.com']), true);
  assert.equal(isAllowedAudioHost('evil.example.net', ['cdn.example.com']), false);
  assert.equal(isAllowedAudioHost('any.host.com', []), true);

  const blockedProvider = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: 'https://provider.example.com',
    allowedAudioHosts: ['cdn.example.com'],
    timeoutMs: 2000,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          streamUrl: 'https://unlisted.other.org/track.mp3',
          mimeType: 'audio/mpeg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });

  await withServer(createApp({ env: testEnv(), provider: blockedProvider }), async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/playback/resolve/dQw4w9WgXcQ`);
    assert.equal(res.status, 502);
    const body = (await res.json()) as { success: boolean; error: { code: string; message: string } };
    assert.equal(body.error.code, 'UNSAFE_STREAM_URL');
    assert.match(body.error.message, /ALLOWED_AUDIO_HOSTS/);
  });
});

test('12. Optional env defaults cleanly and official TIDAL status stays honest without credentials', () => {
  const env = loadEnvironment({
    ALLOWED_AUDIO_HOSTS: 'https://cdn.example.com/audio, *.media.example.org ',
    LYRICS_API_URL: 'https://lrclib.net/',
  });
  assert.deepEqual(env.allowedAudioHosts, ['cdn.example.com', '*.media.example.org']);
  assert.equal(env.lyricsApiUrl, 'https://lrclib.net');
  assert.equal(env.playbackProviderUrl, '');

  const tidalUnconfigured = getTidalIntegrationStatus({});
  assert.equal(tidalUnconfigured.name, 'tidal-official-sdk');
  assert.equal(tidalUnconfigured.configured, false);
  assert.deepEqual(tidalUnconfigured.supportedMimeTypes, []);
});

test('13. TIDAL remains disabled by default even when credentials exist in env', () => {
  const disabledWithCreds = getTidalIntegrationStatus({
    TIDAL_CLIENT_ID: 'abc-client-id',
    TIDAL_CLIENT_SECRET: 'xyz-secret',
  });
  assert.equal(disabledWithCreds.configured, false);
  assert.equal(disabledWithCreds.hasApiKey, false);
  assert.match(disabledWithCreds.message, /dinonaktifkan/i);

  const explicitlyDisabled = getTidalIntegrationStatus({
    TIDAL_ENABLED: 'false',
    TIDAL_CLIENT_ID: 'abc-client-id',
  });
  assert.equal(explicitlyDisabled.configured, false);

  const explicitlyEnabled = getTidalIntegrationStatus({
    TIDAL_ENABLED: 'true',
    TIDAL_CLIENT_ID: 'abc-client-id',
  });
  assert.equal(explicitlyEnabled.configured, true);
});

test('14. ServerPlaybackProviderRegistry manages modular providers cleanly', () => {
  const registry = new ServerPlaybackProviderRegistry();
  const unconfigured = new AuthorizedPlaybackProvider({
    providerName: 'authorized',
    baseUrl: '',
    timeoutMs: 1000,
  });
  const configuredLossless = new AuthorizedPlaybackProvider({
    providerName: 'licensed-lossless',
    baseUrl: 'https://licensed.example.com',
    timeoutMs: 1000,
  });

  assert.equal(registry.resolveActive('authorized'), null);

  registry.register('authorized', unconfigured);
  assert.equal(registry.resolveActive('authorized')?.getProviderInfo().name, 'authorized');
  assert.equal(registry.resolveActive('unknown')?.getProviderInfo().name, 'authorized');

  registry.register('licensed-lossless', configuredLossless);
  assert.deepEqual(registry.listNames(), ['authorized', 'licensed-lossless']);
  assert.equal(registry.listInfo().length, 2);
  // Unknown preference falls back to the first configured provider
  assert.equal(registry.resolveActive('missing')?.getProviderInfo().name, 'licensed-lossless');

  assert.equal(registry.unregister('licensed-lossless'), true);
  assert.equal(registry.get('licensed-lossless'), null);
});

