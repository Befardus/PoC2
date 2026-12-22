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

export const ALLOWED_PUBLIC_LEAGUES = new Map<string, string>([
  ['conquerors of wraeclast', 'Conquerors of Wraeclast'],
  ['hardcore conquerors of wraeclast', 'Hardcore Conquerors of Wraeclast'],
  ['standard', 'Standard'],
  ['hardcore', 'Hardcore'],
]);

export const ALLOWED_PUBLIC_TYPES = new Set<string>([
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

const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024;
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;
const BIDI_AND_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

function sanitizeCurrencyName(raw: string): string {
  return raw
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(BIDI_AND_ZW_RE, '')
    .replace(/[`<>"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function roundSmartChaos(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (Math.abs(value) < 0.1) {
    return Math.round(value * 1000) / 1000;
  }
  return Math.round(value * 100) / 100;
}

export function workerJsonResponse(
  body: unknown,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders,
    },
  });
}

async function readStreamWithByteLimit(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new Error('Upstream response exceeded size limit.');
    }
  }

  if (!response.body) {
    const text = await response.text();
    const encodedLen = new TextEncoder().encode(text).byteLength;
    if (encodedLen > maxBytes) {
      throw new Error('Upstream response exceeded size limit.');
    }
    return text;
  }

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
        if (totalBytes > maxBytes) {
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

  return parts.join('');
}

function parseUpstreamPrices(rawText: string, league: string, rawType = 'Currency'): CachedPriceResult {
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
        divineVal =
          Math.round((entry.chaosEquivalent / divineEntry.chaosEquivalent) * 10000) / 10000;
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

  const useCurrencyPriority = rawType === 'Currency';
  if (useCurrencyPriority) {
    rates.sort((a, b) => {
      const pa = priorityIndex(a.name);
      const pb = priorityIndex(b.name);
      if (pa !== pb) return pa - pb;
      return b.chaosEquivalent - a.chaosEquivalent;
    });
  } else {
    rates.sort((a, b) => b.chaosEquivalent - a.chaosEquivalent);
  }

  return {
    league,
    fetchedAt: Date.now(),
    rates: rates.slice(0, 150),
  };
}

function mapLeagueForPoeNinja(league: string): string {
  if (league.trim().toLowerCase() === 'hardcore conquerors of wraeclast') {
    return 'HC Conquerors of Wraeclast';
  }
  return league;
}

export async function handlePricesRequest(
  request: Request,
  options: {
    fetchImpl?: typeof fetch;
    cache?: Cache | null;
    waitUntil?: (promise: Promise<unknown>) => void;
  } = {},
): Promise<Response> {
  if (request.method !== 'GET') {
    return workerJsonResponse(
      { error: 'Method Not Allowed' },
      405,
      { Allow: 'GET', 'Cache-Control': 'no-store' },
    );
  }

  const secFetchSite = request.headers.get('Sec-Fetch-Site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return workerJsonResponse(
      { error: 'Cross-site access forbidden' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }

  const reqUrl = new URL(request.url);
  const originHeader = request.headers.get('Origin');
  if (originHeader && originHeader.trim() !== reqUrl.origin) {
    return workerJsonResponse(
      { error: 'Forbidden Origin' },
      403,
      { 'Cache-Control': 'no-store' },
    );
  }

  const rawLeague = (reqUrl.searchParams.get('league') ?? 'Conquerors of Wraeclast').trim();
  const canonicalLeague = ALLOWED_PUBLIC_LEAGUES.get(rawLeague.toLowerCase());
  if (!canonicalLeague) {
    return workerJsonResponse(
      { error: 'Unsupported league parameter.' },
      400,
      { 'Cache-Control': 'no-store' },
    );
  }

  const rawType = (reqUrl.searchParams.get('type') ?? 'Currency').trim();
  if (!ALLOWED_PUBLIC_TYPES.has(rawType)) {
    return workerJsonResponse(
      { error: 'Unsupported currency type parameter.' },
      400,
      { 'Cache-Control': 'no-store' },
    );
  }

  // Canonical synthetic cache key strips arbitrary extra query params to block cache-busting DoS
  const cacheKeyUrl = `https://prices-cache.poc2.internal/v1?league=${encodeURIComponent(canonicalLeague)}&type=${encodeURIComponent(rawType)}`;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });
  const cache = options.cache ?? null;

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const hitHeaders = new Headers(cached.headers);
      hitHeaders.set('X-PoC2-Cache', 'HIT');
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers: hitHeaders,
      });
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const targetUrl = new URL('https://poe.ninja/poe2/api/economy/exchange/current/overview');
  targetUrl.searchParams.set('league', mapLeagueForPoeNinja(canonicalLeague));
  targetUrl.searchParams.set('type', rawType);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const upstreamRes = await fetchImpl(targetUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PoC2-Cloudflare-Workers/1.0',
      },
      signal: controller.signal,
    });

    if (upstreamRes.status >= 300 && upstreamRes.status < 400) {
      const redirectRes = workerJsonResponse(
        { error: 'Upstream redirect rejected.' },
        502,
        {
          'Cache-Control': 'public, max-age=60, s-maxage=60',
          'X-PoC2-Cache': 'MISS',
        },
      );
      if (cache) {
        const putPromise = cache.put(cacheKey, redirectRes.clone());
        options.waitUntil?.(putPromise);
        if (!options.waitUntil) await putPromise;
      }
      return redirectRes;
    }

    if (!upstreamRes.ok) {
      const negRes = workerJsonResponse(
        { error: `Upstream price service returned HTTP ${upstreamRes.status}` },
        502,
        {
          'Cache-Control': 'public, max-age=60, s-maxage=60',
          'X-PoC2-Cache': 'MISS',
        },
      );
      if (cache) {
        const putPromise = cache.put(cacheKey, negRes.clone());
        options.waitUntil?.(putPromise);
        if (!options.waitUntil) await putPromise;
      }
      return negRes;
    }

    const rawText = await readStreamWithByteLimit(upstreamRes, MAX_UPSTREAM_BYTES);
    const snapshot = parseUpstreamPrices(rawText, canonicalLeague, rawType);

    const okRes = workerJsonResponse(snapshot, 200, {
      'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=60',
      'X-PoC2-Cache': 'MISS',
    });

    if (cache) {
      const putPromise = cache.put(cacheKey, okRes.clone());
      options.waitUntil?.(putPromise);
      if (!options.waitUntil) await putPromise;
    }

    return okRes;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const safeMsg =
      rawMsg === 'Upstream response exceeded size limit.'
        ? rawMsg
        : 'Upstream price fetch failed.';
    return workerJsonResponse(
      { error: safeMsg },
      502,
      { 'Cache-Control': 'public, max-age=30, s-maxage=30' },
    );
  } finally {
    clearTimeout(timer);
  }
}
