const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;
const RATE_LIMIT_PREFIX = 'shabab_assilah_rl_v1_';

/**
 * Validates that an image URL uses a safe protocol (https, http, relative path, or raster base64 data URI).
 * Blocks javascript:, vbscript:, data:text/html, and SVG data URIs that can carry embedded scripts.
 */
export function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500000) return false;

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }

  if (trimmed.startsWith('data:')) {
    return SAFE_IMAGE_DATA_URL_RE.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  return isSafeImageUrl(trimmed) ? trimmed : undefined;
}

/**
 * Validates external navigation href URLs strictly to http/https.
 */
export function isSafeExternalUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Strips ASCII control characters (keeping newlines if requested) and enforces max length.
 */
export function sanitizePlainText(
  value: unknown,
  maxLength: number,
  allowNewlines = false
): string {
  if (typeof value !== 'string') return '';
  const pattern = allowNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
    : /[\u0000-\u001F\u007F]/g;
  return value.replace(pattern, ' ').trim().slice(0, maxLength);
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Deeply clones JSON-parsed cache objects while stripping prototype-pollution keys
 * and any unsafe image/portrait URLs.
 */
export function sanitizeCachedValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeCachedValue(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      if ((k === 'image' || k === 'portrait' || k === 'watermarkLogoUrl') && typeof v === 'string') {
        const safe = sanitizeImageUrl(v);
        if (safe) out[k] = safe;
        continue;
      }
      if (k === 'images' && Array.isArray(v)) {
        out[k] = v.map(sanitizeImageUrl).filter((img): img is string => Boolean(img));
        continue;
      }
      out[k] = sanitizeCachedValue(v);
    }
    return out as T;
  }
  return value;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Client-side sliding-window + cooldown rate limiter for public form submissions
 * to protect Firestore quota and reduce automated spam.
 */
export function checkSubmissionRateLimit(
  actionKey: string,
  cooldownMs = 20000,
  maxPerWindow = 3,
  windowMs = 10 * 60 * 1000
): RateLimitResult {
  if (typeof window === 'undefined') {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const storageKey = `${RATE_LIMIT_PREFIX}${actionKey}`;
  let timestamps: number[] = [];

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed
          .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
          .filter((ts) => now - ts < windowMs);
      }
    }
  } catch {
    timestamps = [];
  }

  const last = timestamps[timestamps.length - 1];
  if (typeof last === 'number' && now - last < cooldownMs) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((cooldownMs - (now - last)) / 1000)),
    };
  }

  if (timestamps.length >= maxPerWindow) {
    const oldest = timestamps[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordSubmissionTimestamp(
  actionKey: string,
  windowMs = 10 * 60 * 1000
): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const storageKey = `${RATE_LIMIT_PREFIX}${actionKey}`;
  let timestamps: number[] = [];

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed
          .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
          .filter((ts) => now - ts < windowMs);
      }
    }
  } catch {
    timestamps = [];
  }

  timestamps.push(now);
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(timestamps));
  } catch {
    // ignore storage errors
  }
}

export function normalizeAcademyPhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('212') && digits.length >= 12) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('00212') && digits.length >= 14) {
    return `0${digits.slice(5)}`;
  }
  return digits;
}

export async function computeRegistrationVerificationHash(
  referenceCode: string,
  phone: string
): Promise<string> {
  const normalized = `${referenceCode.trim().toUpperCase()}:${normalizeAcademyPhone(phone)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic 64-hex fallback only when Web Crypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  const chunk = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
  return chunk.slice(0, 64);
}

