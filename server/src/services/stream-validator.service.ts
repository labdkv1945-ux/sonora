import net from 'node:net';
import { z } from 'zod';
import {
  SUPPORTED_AUDIO_MIME_TYPES,
} from '../types/playback.types.ts';
import type {
  StreamValidationResult,
} from '../types/playback.types.ts';

export const TRACK_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;

export const trackIdSchema = z
  .string()
  .trim()
  .regex(TRACK_ID_REGEX, 'Track ID must be 6-64 characters using letters, numbers, underscores, or hyphens.');

export const audioQualitySchema = z.enum(['auto', 'high', 'medium', 'low']).default('auto');

const SUPPORTED_MIME_SET = new Set<string>(SUPPORTED_AUDIO_MIME_TYPES);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIpv6(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === '::' || clean === '::1') return true;
  if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
  if (clean.startsWith('fe80:')) return true;
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
  }
  return false;
}

export function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim().replace(/\.$/, '');
  if (
    lower === 'localhost' ||
    lower === 'metadata.google.internal' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const unbracketed = lower.replace(/^\[|\]$/g, '');
  const ipVersion = net.isIP(unbracketed);
  if (ipVersion === 4) return isPrivateOrReservedIpv4(unbracketed);
  if (ipVersion === 6) return isPrivateOrReservedIpv6(unbracketed);
  return false;
}

export interface UrlValidationOptions {
  /** Only intended for internal unit/integration tests using a loopback test server. Never set from user input or env. */
  allowPrivateHostsForTest?: boolean;
  /** Optional allowlist of hostnames permitted when using an external playback provider. */
  allowedAudioHosts?: string[];
}

export function isAllowedAudioHost(hostname: string, allowedHosts?: string[]): boolean {
  if (!allowedHosts || allowedHosts.length === 0) return true;
  const host = hostname.toLowerCase().trim().replace(/\.$/, '');
  return allowedHosts.some((raw) => {
    const pattern = raw.toLowerCase().trim().replace(/\.$/, '');
    if (!pattern) return false;
    if (pattern.startsWith('*.')) {
      const suffix = pattern.slice(1); // '.example.com'
      return host.endsWith(suffix) && host.length > suffix.length;
    }
    return host === pattern || host.endsWith(`.${pattern}`);
  });
}

export function validateSafeHttpUrl(rawUrl: string, options: UrlValidationOptions = {}): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (!options.allowPrivateHostsForTest && isPrivateHostname(parsed.hostname)) {
    return null;
  }
  return parsed;
}

export function normalizeMimeType(rawMime?: string | null): string {
  if (!rawMime || typeof rawMime !== 'string') return 'audio/mpeg';
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
  return base;
}

export function isSupportedAudioMime(rawMime?: string | null): boolean {
  if (!rawMime || typeof rawMime !== 'string') return false;
  const base = normalizeMimeType(rawMime);
  if (SUPPORTED_MIME_SET.has(base)) return true;
  if (base.startsWith('audio/')) {
    return SUPPORTED_MIME_SET.has(base);
  }
  return false;
}

export function parseExpiryToIso(rawExpiry: unknown): string | null {
  if (rawExpiry === null || rawExpiry === undefined || rawExpiry === '') return null;
  if (typeof rawExpiry === 'number' && Number.isFinite(rawExpiry)) {
    const ms = rawExpiry < 1e12 ? rawExpiry * 1000 : rawExpiry;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof rawExpiry === 'string') {
    const numeric = Number(rawExpiry);
    if (Number.isFinite(numeric) && /^\d+(\.\d+)?$/.test(rawExpiry.trim())) {
      const ms = numeric < 1e12 ? numeric * 1000 : numeric;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }
    const date = new Date(rawExpiry);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

export function isStreamExpired(expiresAt: string | null, skewMs = 5_000): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() >= ts - skewMs;
}

export function validateStreamCandidate(
  input: {
    streamUrl: string;
    mimeType?: string;
    expiresAt?: string | null;
  },
  options: UrlValidationOptions = {},
): StreamValidationResult {
  const safeUrl = validateSafeHttpUrl(input.streamUrl, options);
  if (!safeUrl) {
    return {
      valid: false,
      reason: 'UNSAFE_STREAM_URL',
      message: 'Resolved stream URL is invalid or points to a disallowed host.',
    };
  }

  if (!isAllowedAudioHost(safeUrl.hostname, options.allowedAudioHosts)) {
    return {
      valid: false,
      reason: 'UNSAFE_STREAM_URL',
      message: `Stream host "${safeUrl.hostname}" is not permitted by ALLOWED_AUDIO_HOSTS.`,
    };
  }

  const mimeType = normalizeMimeType(input.mimeType ?? 'audio/mpeg');
  if (!isSupportedAudioMime(mimeType)) {
    return {
      valid: false,
      reason: 'UNSUPPORTED_MIME_TYPE',
      message: `Unsupported audio MIME type: ${mimeType || 'unknown'}.`,
    };
  }

  if (isStreamExpired(input.expiresAt ?? null)) {
    return {
      valid: false,
      expired: true,
      normalizedUrl: safeUrl.toString(),
      mimeType,
      reason: 'STREAM_EXPIRED',
      message: 'Resolved audio stream has already expired.',
    };
  }

  return {
    valid: true,
    normalizedUrl: safeUrl.toString(),
    mimeType,
    expired: false,
  };
}
