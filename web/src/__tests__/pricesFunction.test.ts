import { describe, expect, it, vi } from 'vitest';
import worker from '../../worker/index';
import { handlePricesRequest } from '../../worker/prices';

class MemoryCache {
  private store = new Map<string, Response>();

  async match(req: Request): Promise<Response | undefined> {
    const hit = this.store.get(req.url);
    return hit ? hit.clone() : undefined;
  }

  async put(req: Request, res: Response): Promise<void> {
    this.store.set(req.url, res.clone());
  }
}

describe('Cloudflare Workers /api/prices & Asset Routing Security', () => {
  it('rejects non-GET methods (405), cross-site Sec-Fetch-Site (403), and non-allowlisted leagues/types (400) without calling upstream', async () => {
    const fetchSpy = vi.fn();

    const postRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices', { method: 'POST' }),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(postRes.status).toBe(405);
    expect(postRes.headers.get('Allow')).toBe('GET');

    const crossSiteRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Currency', {
        method: 'GET',
        headers: { 'Sec-Fetch-Site': 'cross-site' },
      }),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(crossSiteRes.status).toBe(403);

    const badLeagueRes = await handlePricesRequest(
      new Request(
        'https://poc2.morganan66.workers.dev/api/prices?league=EvilCacheBuster123&type=Currency',
      ),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(badLeagueRes.status).toBe(400);

    const badTypeRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=../secrets'),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(badTypeRes.status).toBe(400);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('normalizes canonical cache keys (blocking ?nocache=... bypasses), converts Divine->Chaos, and sets strict security headers', async () => {
    const cache = new MemoryCache();
    const fetchSpy = vi.fn(async () =>
      new Response(
        JSON.stringify({
          core: { primary: 'divine' },
          items: [
            { id: 'divine', name: 'Divine Orb' },
            { id: 'chaos', name: 'Chaos Orb' },
            { id: 'exalted', name: 'Exalted Orb' },
          ],
          lines: [
            { id: 'divine', primaryValue: 1 },
            { id: 'chaos', primaryValue: 0.04 },
            { id: 'exalted', primaryValue: 0.002 },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const firstRes = await handlePricesRequest(
      new Request(
        'https://poc2.morganan66.workers.dev/api/prices?league=conquerors%20of%20wraeclast&type=Currency&evil=1',
      ),
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        cache: cache as unknown as Cache,
      },
    );

    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get('X-PoC2-Cache')).toBe('MISS');
    expect(firstRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(firstRes.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(firstRes.headers.get('Cache-Control')).toContain('max-age=300');

    const payload = (await firstRes.json()) as {
      league: string;
      rates: Array<{ name: string; chaosEquivalent: number; divineEquivalent?: number }>;
    };
    expect(payload.league).toBe('Conquerors of Wraeclast');
    const byName = new Map(payload.rates.map((r) => [r.name, r]));
    expect(byName.get('Divine Orb')?.chaosEquivalent).toBe(25);
    expect(byName.get('Exalted Orb')?.chaosEquivalent).toBe(0.05);

    const secondRes = await handlePricesRequest(
      new Request(
        'https://poc2.morganan66.workers.dev/api/prices?league=Conquerors%20of%20Wraeclast&type=Currency&nocache=99999',
      ),
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        cache: cache as unknown as Cache,
      },
    );
    expect(secondRes.status).toBe(200);
    expect(secondRes.headers.get('X-PoC2-Cache')).toBe('HIT');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('aborts streaming upstream responses exceeding 2 MB', async () => {
    const hugeStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(1.5 * 1024 * 1024));
        controller.enqueue(new Uint8Array(1.0 * 1024 * 1024));
        controller.close();
      },
    });

    const res = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Currency'),
      {
        fetchImpl: (async () =>
          new Response(hugeStream, {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })) as unknown as typeof fetch,
      },
    );

    expect(res.status).toBe(502);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/size limit/i);
  });

  it('rejects upstream 3xx redirects with 502 using redirect: manual', async () => {
    const redirectSpy = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(null, {
          status: 302,
          headers: { Location: 'https://evil.example/redirect' },
        }),
    );

    const res = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Currency'),
      { fetchImpl: redirectSpy as unknown as typeof fetch },
    );

    expect(res.status).toBe(502);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toContain('Upstream redirect rejected');
    expect(redirectSpy.mock.calls[0]?.[1]?.redirect).toBe('manual');
  });

  it('returns hardened 404 JSON on unknown /api/* paths and delegates non-API paths to ASSETS binding', async () => {
    const assetsFetch = vi.fn(async () => new Response('<html></html>', { status: 200 }));

    const unknownApiRes = await worker.fetch(
      new Request('https://poc2.morganan66.workers.dev/api/unknown'),
      { ASSETS: { fetch: assetsFetch } },
    );
    expect(unknownApiRes.status).toBe(404);
    expect(unknownApiRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(unknownApiRes.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(assetsFetch).not.toHaveBeenCalled();

    const staticRes = await worker.fetch(
      new Request('https://poc2.morganan66.workers.dev/index.html'),
      { ASSETS: { fetch: assetsFetch } },
    );
    expect(staticRes.status).toBe(200);
    expect(assetsFetch).toHaveBeenCalledTimes(1);
  });

  it('accepts verified PoE2 1.0 crafting categories (rejecting legacy Omens) and converts Divine->Chaos via core.rates.chaos', async () => {
    const fetchSpy = vi.fn(async () =>
      new Response(
        JSON.stringify({
          core: { primary: 'divine', rates: { chaos: 20, exalted: 280 } },
          items: [
            { id: 'omen-light', name: 'Omen of Light' },
            { id: 'omen-blackblooded', name: 'Omen of the Blackblooded' },
          ],
          lines: [
            { id: 'omen-light', primaryValue: 11.5 },
            { id: 'omen-blackblooded', primaryValue: 0.04 },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    // Legacy "Omens" endpoint returned 0 lines on poe.ninja and is now rejected
    const legacyOmensRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Omens'),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(legacyOmensRes.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();

    for (const cat of ['Ritual', 'Abyss', 'Forgemarks', 'Verisium', 'Expedition', 'Breach']) {
      const res = await handlePricesRequest(
        new Request(
          `https://poc2.morganan66.workers.dev/api/prices?league=Conquerors%20of%20Wraeclast&type=${cat}`,
        ),
        { fetchImpl: fetchSpy as unknown as typeof fetch },
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        rates: Array<{ name: string; chaosEquivalent: number; divineEquivalent?: number }>;
      };
      const light = body.rates.find((r) => r.name === 'Omen of Light');
      expect(light?.divineEquivalent).toBe(11.5);
      expect(light?.chaosEquivalent).toBe(230);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(6);
  });
});
