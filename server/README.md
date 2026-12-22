# SONORA PRO Playback Resolver Backend

Modular Node.js + TypeScript + Express playback resolver service that connects SONORA PRO to an **authorized** audio source without bypassing DRM, platform signatures, or access controls.

## Environment Variables

Copy `server/.env.example` to `server/.env` (or set them in the root `.env` when running the integrated app on port `3000`):

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Port for the standalone playback resolver server. |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`). |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated. |
| `INNERTUBE_REGION` | `ID` | Region code for YouTube Music InnerTube metadata discovery. |
| `INNERTUBE_LANGUAGE` | `id` | Language code for InnerTube metadata discovery. |
| `PLAYBACK_PROVIDER` | `authorized` | Name of the active playback provider implementation. |
| `PLAYBACK_PROVIDER_URL` | *(empty)* | Base URL of your authorized audio stream resolver service. |
| `PLAYBACK_PROVIDER_API_KEY` | *(empty)* | Optional Bearer token sent only if your provider requires authentication. |

If `PLAYBACK_PROVIDER_URL` is empty, the resolver honestly reports `PROVIDER_NOT_CONFIGURED` (`503`) and never fabricates playable audio URLs.

## API Endpoints

- `GET /api/health` — Returns service health and whether a playback provider is configured.
- `GET /api/playback/provider` — Returns active provider capabilities, configuration status, and supported MIME types (no credentials exposed).
- `GET /api/playback/resolve/:trackId?quality=auto` — Validates the track ID, calls the configured authorized provider, checks stream URL safety, MIME type, and expiry, and auto-refreshes once if the returned stream is expired.
- `POST /api/playback/refresh` — Body `{ "trackId": "...", "quality": "auto" }` to refresh an expiring or expired authorized stream.
- `POST /api/playback/resolve` — Legacy compatibility endpoint for `{ videoId, quality }`.

### Authorized Upstream Provider Contract

When `PLAYBACK_PROVIDER_URL` is set (for example `https://audio.example.com/v1`), this server sends:

- **Resolve**: `GET <PLAYBACK_PROVIDER_URL>/resolve/:trackId?quality=<quality>`
- **Refresh**: `POST <PLAYBACK_PROVIDER_URL>/refresh` with JSON body `{ "trackId": "<id>", "quality": "<quality>" }`

If `PLAYBACK_PROVIDER_API_KEY` is provided, the server includes `Authorization: Bearer <key>`.

Expected JSON response (direct object or wrapped in `{ success, data }`):

```json
{
  "streamUrl": "https://cdn.example.com/audio/track.mp3",
  "mimeType": "audio/mpeg",
  "expiresAt": "2026-12-31T23:59:59.000Z",
  "durationSeconds": 215,
  "bitrate": 256,
  "corsEnabled": true,
  "canRefresh": true
}
```

## Security Guarantees

- Helmet security headers, strict CORS allowlist, and rate limiting via `express-rate-limit`.
- Zod validation on environment config, track IDs, and upstream payloads.
- SSRF protection blocking non-HTTP(S) schemes, embedded credentials, localhost, loopback, private networks, and cloud metadata IPs.
- Timeout enforcement (`AbortController`), disabled redirects (`redirect: 'manual'`), sanitized error responses, and zero credential logging.
