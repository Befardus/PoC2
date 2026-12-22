import crypto from 'node:crypto';
import type http from 'node:http';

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

const ALLOWED_PRICE_TYPES = new Set([
  'Currency',
  'Ritual',
  'Abyss',
  'Forgemarks',
  'Verisium',
  'Expedition',
  'Essences',
  'Breach',
  'Delirium',
  'Runes',
  'SoulCores',
  'Idols',
  'Fragments',
]);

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

export interface PoeNinjaRate {
  name: string;
  chaosEquivalent: number;
  divineEquivalent?: number;
}

export interface CachedPriceResult {
  league: string;
  fetchedAt: number;
  rates: PoeNinjaRate[];
}

const PRIORITY_CURRENCY_ORDER = [
  'Divine Orb',
  'Chaos Orb',
  'Exalted Orb',
  'Orb of Annulment',
  'Orb of Chance',
  'Orb of Alchemy',
  'Regal Orb',
  'Vaal Orb',
  'Greater Exalted Orb',
  'Perfect Exalted Orb',
  'Greater Chaos Orb',
  'Perfect Chaos Orb',
  'Greater Regal Orb',
  'Perfect Regal Orb',
  'Fracturing Orb',
  "Hinekora's Lock",
  'Vaal Catalysing Infuser',
  "Architect's Orb",
];

function roundSmartChaos(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (Math.abs(value) < 0.1) {
    return Math.round(value * 1000) / 1000;
  }
  return Math.round(value * 100) / 100;
}

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CURRENCY_CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;
const CURRENCY_BIDI_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

function sanitizeCurrencyName(raw: string): string {
  return raw
    .replace(CURRENCY_CONTROL_CHARS_RE, ' ')
    .replace(CURRENCY_BIDI_ZW_RE, '')
    .replace(/[`<>"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

const priceCache = new Map<string, CachedPriceResult>();
const MAX_PRICE_CACHE_ENTRIES = 64;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024;

function mapLeagueForPoeNinja(league: string): string {
  if (league.trim().toLowerCase() === 'hardcore conquerors of wraeclast') {
    return 'HC Conquerors of Wraeclast';
  }
  return league;
}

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
  const targetUrl = new URL('https://poe.ninja/poe2/api/economy/exchange/current/overview');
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

    const declaredLengthHeader = response.headers.get('content-length');
    if (declaredLengthHeader !== null) {
      const declaredLength = Number(declaredLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_UPSTREAM_BYTES) {
        throw new Error('Upstream response exceeded size limit.');
      }
    }

    let rawText: string;
    if (response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      const parts: string[] = [];
      let totalBytes = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            totalBytes += value.byteLength;
            if (totalBytes > MAX_UPSTREAM_BYTES) {
              await reader.cancel('Upstream response exceeded size limit.');
              throw new Error('Upstream response exceeded size limit.');
            }
            parts.push(decoder.decode(value, { stream: true }));
          }
        }
        parts.push(decoder.decode());
      } finally {
        reader.releaseLock();
      }
      rawText = parts.join('');
    } else {
      rawText = await response.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_UPSTREAM_BYTES) {
        throw new Error('Upstream response exceeded size limit.');
      }
    }

    const json = JSON.parse(rawText, (key, value: unknown) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) return undefined;
      return value;
    }) as {
      core?: {
        primary?: string;
        items?: Array<{ id?: string; name?: string }>;
        rates?: Record<string, number>;
      };
      lines?: Array<{
        id?: string;
        currencyTypeName?: string;
        name?: string;
        chaosEquivalent?: number;
        primaryValue?: number;
      }>;
      items?: Array<{ id?: string; name?: string }>;
    };

    const itemNameById = new Map<string, string>();
    if (Array.isArray(json.items)) {
      for (const it of json.items) {
        if (it?.id && it?.name) itemNameById.set(it.id, it.name);
      }
    }
    if (Array.isArray(json.core?.items)) {
      for (const it of json.core.items) {
        if (it?.id && it?.name) itemNameById.set(it.id, it.name);
      }
    }

    const rawEntries: Array<{
      name: string;
      chaosEquivalent?: number;
      primaryValue?: number;
    }> = [];

    if (Array.isArray(json.lines)) {
      for (const line of json.lines) {
        const rawName =
          line.currencyTypeName ||
          line.name ||
          (typeof line.id === 'string' ? itemNameById.get(line.id) : undefined);
        if (!rawName) continue;
        const cleanName = sanitizeCurrencyName(rawName);
        if (!cleanName) continue;
        rawEntries.push({
          name: cleanName,
          chaosEquivalent:
            typeof line.chaosEquivalent === 'number' && Number.isFinite(line.chaosEquivalent)
              ? line.chaosEquivalent
              : undefined,
          primaryValue:
            typeof line.primaryValue === 'number' && Number.isFinite(line.primaryValue)
              ? line.primaryValue
              : undefined,
        });
      }
    }

    const divineEntry = rawEntries.find((e) => e.name.toLowerCase() === 'divine orb');
    const chaosEntry = rawEntries.find((e) => e.name.toLowerCase() === 'chaos orb');

    const corePrimary = json.core?.primary?.toLowerCase();

    const chaosPrimaryValue =
      chaosEntry?.primaryValue !== undefined && chaosEntry.primaryValue > 0
        ? chaosEntry.primaryValue
        : typeof json.core?.rates?.chaos === 'number' && json.core.rates.chaos > 0
          ? 1 / json.core.rates.chaos
          : corePrimary === 'chaos'
            ? 1
            : undefined;

    const divinePrimaryValue =
      divineEntry?.primaryValue !== undefined && divineEntry.primaryValue > 0
        ? divineEntry.primaryValue
        : typeof json.core?.rates?.divine === 'number' && json.core.rates.divine > 0
          ? 1 / json.core.rates.divine
          : corePrimary === 'divine'
            ? 1
            : undefined;

    const rates: PoeNinjaRate[] = [];
    for (const entry of rawEntries) {
      let chaosVal: number | null = null;
      let divineVal: number | undefined;

      if (entry.chaosEquivalent !== undefined) {
        chaosVal = roundSmartChaos(entry.chaosEquivalent);
        if (divineEntry?.chaosEquivalent && divineEntry.chaosEquivalent > 0) {
          divineVal = Math.round((entry.chaosEquivalent / divineEntry.chaosEquivalent) * 10000) / 10000;
        }
      } else if (entry.primaryValue !== undefined) {
        if (chaosPrimaryValue !== undefined && chaosPrimaryValue > 0) {
          chaosVal = roundSmartChaos(entry.primaryValue / chaosPrimaryValue);
          if (divinePrimaryValue !== undefined && divinePrimaryValue > 0) {
            divineVal = Math.round((entry.primaryValue / divinePrimaryValue) * 10000) / 10000;
          }
        }
      }

      if (chaosVal !== null) {
        rates.push({
          name: entry.name,
          chaosEquivalent: chaosVal,
          ...(divineVal !== undefined ? { divineEquivalent: divineVal } : {}),
        });
      }
    }

    const priorityIndex = (name: string): number => {
      const idx = PRIORITY_CURRENCY_ORDER.findIndex(
        (p) => p.toLowerCase() === name.toLowerCase(),
      );
      return idx === -1 ? 999 : idx;
    };

    if (type === 'Currency') {
      rates.sort((a, b) => {
        const pa = priorityIndex(a.name);
        const pb = priorityIndex(b.name);
        if (pa !== pb) return pa - pb;
        return b.chaosEquivalent - a.chaosEquivalent;
      });
    } else {
      rates.sort((a, b) => b.chaosEquivalent - a.chaosEquivalent);
    }

    const result: CachedPriceResult = {
      league,
      fetchedAt: Date.now(),
      rates: rates.slice(0, 150),
    };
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
