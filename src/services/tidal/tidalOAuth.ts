import { TIDAL_CONFIG, readTidalConfig } from './tidalConfig';

export interface TidalPkcePair {
  codeVerifier: string;
  codeChallenge: string;
  method: 'S256';
}

export interface TidalTokenSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
  tokenType: string;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates an RFC 7636 PKCE verifier/challenge pair using SHA-256.
 * TIDAL requires PKCE (S256) for browser/public OAuth 2.0 Authorization Code flows.
 */
export async function generateTidalPkcePair(): Promise<TidalPkcePair> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API is required for TIDAL PKCE authentication.');
  }
  const verifierBytes = new Uint8Array(32);
  crypto.getRandomValues(verifierBytes);
  const codeVerifier = base64UrlEncode(verifierBytes);
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return {
    codeVerifier,
    codeChallenge: base64UrlEncode(new Uint8Array(digest)),
    method: 'S256',
  };
}

export function buildTidalAuthorizeUrl(params: {
  codeChallenge: string;
  state: string;
  scopes?: readonly string[];
}): string {
  const cfg = readTidalConfig();
  if (!cfg.enabled) {
    throw new Error('TIDAL_DISABLED: TIDAL OAuth is disabled by default (not required to use SONORA PRO).');
  }
  if (!cfg.configured) {
    throw new Error('TIDAL_NOT_CONFIGURED: Set VITE_TIDAL_CLIENT_ID and VITE_TIDAL_REDIRECT_URI first.');
  }
  const url = new URL(TIDAL_CONFIG.authorizeUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('redirect_uri', cfg.redirectUri);
  url.searchParams.set('scope', (params.scopes ?? TIDAL_CONFIG.defaultScopes).join(' '));
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('state', params.state);
  return url.toString();
}

/**
 * Exchanges an authorization code using PKCE against TIDAL's official token endpoint.
 * Never passes a client secret in browser code.
 */
export async function exchangeTidalAuthCode(params: {
  code: string;
  codeVerifier: string;
}): Promise<TidalTokenSession> {
  const cfg = readTidalConfig();
  if (!cfg.enabled) {
    throw new Error('TIDAL_DISABLED: TIDAL OAuth is disabled by default.');
  }
  if (!cfg.configured) {
    throw new Error('TIDAL_NOT_CONFIGURED: Official TIDAL credentials are not configured.');
  }
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: cfg.clientId,
    code: params.code,
    redirect_uri: cfg.redirectUri,
    code_verifier: params.codeVerifier,
  });

  const res = await fetch(TIDAL_CONFIG.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`TIDAL OAuth token exchange failed (${res.status}).`);
  }
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    scope: json.scope,
    tokenType: json.token_type ?? 'Bearer',
  };
}
