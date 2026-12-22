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

export const ALLOWED_PUBLIC_LEAGUES = new Map<string, string>([
  ['conquerors of wraeclast', 'Conquerors of Wraeclast'],
  ['hardcore conquerors of wraeclast', 'Hardcore Conquerors of Wraeclast'],
  ['standard', 'Standard'],
  ['hardcore', 'Hardcore'],
]);

export const ALLOWED_PUBLIC_TYPES = ALLOWED_POE_NINJA_TYPES;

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
  const targetUrl = new URL(POE_NINJA_EXCHANGE_OVERVIEW_URL);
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

    const rawText = await readResponseTextWithByteLimit(upstreamRes, MAX_UPSTREAM_BYTES);
    const snapshot = parsePoeNinjaOverviewJson(rawText, canonicalLeague, rawType);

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
