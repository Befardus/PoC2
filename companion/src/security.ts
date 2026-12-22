import crypto from 'node:crypto';
import type http from 'node:http';
import {
  ALLOWED_POE_NINJA_TYPES,
  MAX_UPSTREAM_BYTES,
  POE_NINJA_EXCHANGE_OVERVIEW_URL,
  mapLeagueForPoeNinja,
  parsePoeNinjaOverviewJson,
  readResponseTextWithByteLimit,
  type CachedPriceResult,
  type PoeNinjaRate,
} from '../../shared/poeNinjaPrices.js';

export type { CachedPriceResult, PoeNinjaRate };

export const COMPANION_HOST = '127.0.0.1';
export const DEFAULT_COMPANION_PORT = 49202;

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://poc2.morganan66.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:49202',
  'http://localhost:49202',
];

export const ALLOWED_PUBLIC_LEAGUES = [
  'Conquerors of Wraeclast',
  'Hardcore Conquerors of Wraeclast',
  'Standard',
  'Hardcore',
] as const;

const ALLOWED_PRICE_TYPES = ALLOWED_POE_NINJA_TYPES;

const LEAGUE_NAME_RE = /^[A-Za-z0-9 \-']{1,64}$/;
const CONTROL_CHAR_EXCEPT_WHITESPACE_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const BIDI_OVERRIDE_RE = /[\u202A-\u202E\u2066-\u2069]/;

export function buildAllowedOrigins(extraCsv = process.env.POE2_ALLOWED_ORIGINS ?? ''): Set<string> {
  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  for (const entry of extraCsv.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'https:') {
        allowed.add(url.origin);
      }
    } catch {
      // Ignore malformed origins
    }
  }
  return allowed;
}

export function validateHostHeader(hostHeader: string | undefined, port: number): boolean {
  if (!hostHeader) return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${port}` || normalized === `localhost:${port}`;
}

export function validateOrigin(origin: string | undefined, allowedOrigins: Set<string>): boolean {
  if (!origin) return false;
  return allowedOrigins.has(origin.trim());
}

/**
 * Sets strict CORS + Chrome Private Network Access (PNA) headers ONLY for explicitly whitelisted origins.
 * Never emits wildcard '*'.
 */
export function applyCorsAndPnaHeaders(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  allowedOrigins: Set<string>,
): boolean {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');

  if (!origin) {
    // Same-origin non-CORS browser navigation / health check
    return true;
  }

  if (!validateOrigin(origin, allowedOrigins)) {
    return false;
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  return true;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function timingSafeTokenEqual(provided: string, expected: string): boolean {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export class AuthRateLimiter {
  private failures = new Map<string, number[]>();
  private readonly maxFailures: number;
  private readonly windowMs: number;

  constructor(maxFailures = 5, windowMs = 60_000) {
    this.maxFailures = maxFailures;
    this.windowMs = windowMs;
  }

  isBlocked(key: string, now = Date.now()): boolean {
    const recent = (this.failures.get(key) ?? []).filter((ts) => now - ts < this.windowMs);
    this.failures.set(key, recent);
    return recent.length >= this.maxFailures;
  }

  recordFailure(key: string, now = Date.now()): void {
    const recent = (this.failures.get(key) ?? []).filter((ts) => now - ts < this.windowMs);
    recent.push(now);
    this.failures.set(key, recent);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }
}

/**
 * Strict PoE2 clipboard allowlist check.
 * Rejects passwords, arbitrary text, oversized payloads, or control/bidi characters.
 */
export function isSafePoe2ClipboardText(text: unknown): text is string {
  if (typeof text !== 'string') return false;
  if (text.length === 0 || Buffer.byteLength(text, 'utf8') > 16 * 1024) return false;

  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed.startsWith('Item Class:')) return false;
  if (!trimmed.includes('Rarity:') || !trimmed.includes('--------')) return false;
  if (CONTROL_CHAR_EXCEPT_WHITESPACE_RE.test(trimmed)) return false;
  if (BIDI_OVERRIDE_RE.test(trimmed)) return false;

  const lines = trimmed.split(/\r?\n/);
  if (lines.length > 120) return false;
  for (const line of lines) {
    if (line.length > 200) return false;
  }
  return true;
}

export function validatePricesParams(
  leagueInput: string | null,
  typeInput: string | null,
): { league: string; type: string } {
  const league = (leagueInput ?? 'Standard').trim();
  const type = (typeInput ?? 'Currency').trim();

  if (!LEAGUE_NAME_RE.test(league)) {
    throw new Error('Invalid league parameter.');
  }
  if (!ALLOWED_PRICE_TYPES.has(type)) {
    throw new Error('Invalid currency type parameter.');
  }
  return { league, type };
}

const priceCache = new Map<string, CachedPriceResult>();
const MAX_PRICE_CACHE_ENTRIES = 64;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function fetchPoeNinjaPrices(
  leagueInput: string | null,
  typeInput: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<CachedPriceResult> {
  const { league, type } = validatePricesParams(leagueInput, typeInput);
  const cacheKey = `${league}::${type}`;
  const cached = priceCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  // Hardcoded target domain (SSRF prevention)
  const targetUrl = new URL(POE_NINJA_EXCHANGE_OVERVIEW_URL);
  targetUrl.searchParams.set('league', mapLeagueForPoeNinja(league));
  targetUrl.searchParams.set('type', type);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetchImpl(targetUrl.toString(), {
      method: 'GET',
      redirect: 'error',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PoC2-Companion/1.0 (Localhost)',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`poe.ninja upstream returned HTTP ${response.status}`);
    }

    const rawText = await readResponseTextWithByteLimit(response, MAX_UPSTREAM_BYTES);
    const result = parsePoeNinjaOverviewJson(rawText, league, type);

    if (!priceCache.has(cacheKey) && priceCache.size >= MAX_PRICE_CACHE_ENTRIES) {
      const oldestKey = priceCache.keys().next().value;
      if (oldestKey !== undefined) {
        priceCache.delete(oldestKey);
      }
    }
    priceCache.set(cacheKey, result);
    return result;
  } finally {
    clearTimeout(timer);
  }
}
