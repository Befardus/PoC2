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

  it('converts exalted-primary Currency and Ritual responses via lines and core.rates, and omits entries when chaos rate is unknown', async () => {
    const currencyFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          core: {
            primary: 'exalted',
            secondary: 'divine',
            rates: { divine: 0.04132, chaos: 0.309 },
          },
          items: [
            { id: 'divine', name: 'Divine Orb' },
            { id: 'chaos', name: 'Chaos Orb' },
            { id: 'exalted', name: 'Exalted Orb' },
          ],
          lines: [
            { id: 'divine', primaryValue: 24.2 },
            { id: 'chaos', primaryValue: 3.24 },
            { id: 'exalted', primaryValue: 1 },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const currencyRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Currency'),
      { fetchImpl: currencyFetch as unknown as typeof fetch },
    );
    expect(currencyRes.status).toBe(200);
    const currencyPayload = (await currencyRes.json()) as {
      rates: Array<{ name: string; chaosEquivalent: number; divineEquivalent?: number }>;
    };
    const byName = new Map(currencyPayload.rates.map((r) => [r.name, r]));
    expect(byName.get('Chaos Orb')?.chaosEquivalent).toBe(1);
    expect(byName.get('Divine Orb')?.chaosEquivalent).toBeCloseTo(7.47, 2);
    expect(byName.get('Divine Orb')?.divineEquivalent).toBe(1);
    expect(byName.get('Exalted Orb')?.chaosEquivalent).toBeCloseTo(0.31, 2);
    expect(byName.get('Exalted Orb')?.divineEquivalent).toBeCloseTo(0.0413, 4);

    // Non-Currency category without Chaos/Divine lines: convert via core.rates only
    const ritualFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          core: {
            primary: 'exalted',
            secondary: 'divine',
            rates: { divine: 0.04132, chaos: 0.309 },
          },
          items: [{ id: 'omen-light', name: 'Omen of Light' }],
          lines: [{ id: 'omen-light', primaryValue: 100 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const ritualRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Ritual'),
      { fetchImpl: ritualFetch as unknown as typeof fetch },
    );
    expect(ritualRes.status).toBe(200);
    const ritualPayload = (await ritualRes.json()) as {
      rates: Array<{ name: string; chaosEquivalent: number; divineEquivalent?: number }>;
    };
    const omen = ritualPayload.rates.find((r) => r.name === 'Omen of Light');
    expect(omen?.chaosEquivalent).toBeCloseTo(30.9, 1);
    expect(omen?.divineEquivalent).toBeCloseTo(4.132, 3);

    // Unknown chaos rate: omit primaryValue-only entries instead of reporting wrong unit
    const unknownFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          core: { primary: 'exalted', rates: {} },
          items: [{ id: 'omen-light', name: 'Omen of Light' }],
          lines: [{ id: 'omen-light', primaryValue: 100 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const unknownRes = await handlePricesRequest(
      new Request('https://poc2.morganan66.workers.dev/api/prices?league=Standard&type=Ritual'),
      { fetchImpl: unknownFetch as unknown as typeof fetch },
    );
    expect(unknownRes.status).toBe(200);
    const unknownPayload = (await unknownRes.json()) as {
      rates: Array<{ name: string; chaosEquivalent: number }>;
    };
    expect(unknownPayload.rates).toEqual([]);
  });

  it('maps Hardcore Conquerors of Wraeclast to HC Conquerors of Wraeclast for upstream poe.ninja while preserving canonical league in response', async () => {
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(
        JSON.stringify({
          core: { primary: 'divine', rates: { chaos: 20 } },
          items: [{ id: 'divine', name: 'Divine Orb' }],
          lines: [{ id: 'divine', primaryValue: 1 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await handlePricesRequest(
      new Request(
        'https://poc2.morganan66.workers.dev/api/prices?league=Hardcore%20Conquerors%20of%20Wraeclast&type=Currency',
      ),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const calledUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
    expect(calledUrl.searchParams.get('league')).toBe('HC Conquerors of Wraeclast');

    const payload = (await res.json()) as { league: string };
    expect(payload.league).toBe('Hardcore Conquerors of Wraeclast');
  });

  it('routes Unique categories to poe.ninja stash item overview and prefers uncorrupted base listings', async () => {
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(
        JSON.stringify({
          core: { primary: 'divine', rates: { chaos: 20, exalted: 300 } },
          lines: [
            { name: 'Temporalis', primaryValue: 4800, corrupted: true },
            { name: 'Temporalis', primaryValue: 5000, corrupted: false },
            { name: "Atziri's Disdain", primaryValue: 0.5, corrupted: false },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await handlePricesRequest(
      new Request(
        'https://poc2.morganan66.workers.dev/api/prices?league=Conquerors%20of%20Wraeclast&type=UniqueArmours',
      ),
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    const calledUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
    expect(calledUrl.pathname).toBe('/poe2/api/economy/stash/current/item/overview');
    expect(calledUrl.searchParams.get('type')).toBe('UniqueArmours');

    const payload = (await res.json()) as {
      rates: Array<{ name: string; chaosEquivalent: number; divineEquivalent?: number }>;
    };
    expect(payload.rates).toHaveLength(2);
    const temp = payload.rates.find((r) => r.name === 'Temporalis');
    expect(temp?.divineEquivalent).toBe(5000);
    expect(temp?.chaosEquivalent).toBe(100000);
    const atziri = payload.rates.find((r) => r.name === "Atziri's Disdain");
    expect(atziri?.chaosEquivalent).toBe(10);
  });
});
