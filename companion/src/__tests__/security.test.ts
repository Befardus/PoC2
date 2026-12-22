import fs from 'node:fs';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createCompanionServer } from '../server.js';
import {
  DEFAULT_COMPANION_PORT,
  buildAllowedOrigins,
  fetchPoeNinjaPrices,
  isSafePoe2ClipboardText,
  timingSafeTokenEqual,
  validateHostHeader,
  validateOrigin,
  validatePricesParams,
} from '../security.js';
import { resolveWindowsPowerShellPath } from '../clipboardWatcher.js';

function httpRequest(options: {
  port: number;
  path: string;
  method?: string;
  headers?: Record<string, string>;
}): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: options.port,
        path: options.path,
        method: options.method ?? 'GET',
        headers: options.headers,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('Companion Security Hardening', () => {
  const serversToStop: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (serversToStop.length > 0) {
      const stop = serversToStop.pop()!;
      await stop();
    }
  });

  it('validates Host headers and Origin allowlists strictly (DNS rebinding & CSWSH)', () => {
    const allowed = buildAllowedOrigins('https://poe2-craft.web.app,http://insecure.example');
    expect(allowed.has('https://poe2-craft.web.app')).toBe(true);
    expect(allowed.has('http://insecure.example')).toBe(false);

    expect(validateHostHeader(`127.0.0.1:${DEFAULT_COMPANION_PORT}`, DEFAULT_COMPANION_PORT)).toBe(true);
    expect(validateHostHeader('evil.attacker.com:49202', DEFAULT_COMPANION_PORT)).toBe(false);

    expect(validateOrigin('http://localhost:5173', allowed)).toBe(true);
    expect(validateOrigin('https://evil.example', allowed)).toBe(false);
  });

  it('rejects arbitrary clipboard text, passwords, oversized payloads, and control/bidi chars', () => {
    expect(isSafePoe2ClipboardText('MySecretPassword123!')).toBe(false);
    expect(isSafePoe2ClipboardText('Item Class: Wands\nNo rarity or separators')).toBe(false);
    expect(
      isSafePoe2ClipboardText(
        `Item Class: Boots\nRarity: Normal\nApostle Leggings\n--------\nItem Level: 79\n\u202E`,
      ),
    ).toBe(false);
    expect(
      isSafePoe2ClipboardText(
        `\uFEFFItem Class: Boots\nRarity: Normal\nApostle Leggings\n--------\nItem Level: 79`,
      ),
    ).toBe(true);
  });

  it('blocks SSRF / path-traversal in poe.ninja league & type parameters', () => {
    expect(() => validatePricesParams('Standard&evil=1', 'Currency')).toThrow();
    expect(() => validatePricesParams('../etc/passwd', 'Currency')).toThrow();
    expect(() => validatePricesParams('Standard', 'ArbitraryEndpoint')).toThrow();
    expect(() => validatePricesParams('Standard', 'Omens')).toThrow();
    expect(validatePricesParams('Conquerors of Wraeclast', 'Currency')).toEqual({
      league: 'Conquerors of Wraeclast',
      type: 'Currency',
    });
    for (const cat of ['Ritual', 'Abyss', 'Forgemarks', 'Verisium', 'Expedition', 'Breach', 'Delirium']) {
      expect(validatePricesParams('Conquerors of Wraeclast', cat)).toEqual({
        league: 'Conquerors of Wraeclast',
        type: cat,
      });
    }
  });

  it('enforces PNA headers on allowed CORS preflight and rejects forbidden Origins', async () => {
    const port = 49311;
    const watcher = Object.assign(new EventEmitter(), {
      isPaused: () => false,
      setPaused: () => {},
    });
    const app = createCompanionServer({ port, token: 'test-token-1234', watcher });
    await app.start();
    serversToStop.push(app.stop);

    const allowedPreflight = await httpRequest({
      port,
      path: '/api/prices',
      method: 'OPTIONS',
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    expect(allowedPreflight.status).toBe(204);
    expect(allowedPreflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedPreflight.headers['access-control-allow-private-network']).toBe('true');

    const forbiddenOrigin = await httpRequest({
      port,
      path: '/health',
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: 'https://evil-site.com',
      },
    });
    expect(forbiddenOrigin.status).toBe(403);

    const rebindingHost = await httpRequest({
      port,
      path: '/health',
      headers: {
        Host: 'evil.rebind.com:49311',
      },
    });
    expect(rebindingHost.status).toBe(403);
  });

  it('requires valid token auth on WebSocket before broadcasting clipboard items', async () => {
    const port = 49312;
    const watcher = Object.assign(new EventEmitter(), {
      isPaused: () => false,
      setPaused: () => {},
    });
    const app = createCompanionServer({ port, token: 'super-secret-session-token', watcher });
    await app.start();
    serversToStop.push(app.stop);

    // 1. Forbidden Origin on WS Upgrade fails with 403
    await expect(
      new Promise<void>((resolve, reject) => {
        const badWs = new WebSocket(`ws://127.0.0.1:${port}`, {
          headers: { Origin: 'https://evil.example' },
        });
        badWs.on('open', () => reject(new Error('Should not open')));
        badWs.on('error', () => resolve());
      }),
    ).resolves.toBeUndefined();

    // 2. Unauthenticated socket receives zero broadcasts; authenticated socket receives item
    const unauthMessages: string[] = [];
    const authMessages: string[] = [];

    const unauthWs = new WebSocket(`ws://127.0.0.1:${port}`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    const authWs = new WebSocket(`ws://127.0.0.1:${port}`, {
      headers: { Origin: 'http://localhost:5173' },
    });

    await Promise.all([
      new Promise<void>((r) => unauthWs.on('open', () => r())),
      new Promise<void>((r) => authWs.on('open', () => r())),
    ]);

    unauthWs.on('message', (d) => unauthMessages.push(d.toString('utf8')));
    authWs.on('message', (d) => authMessages.push(d.toString('utf8')));

    authWs.send(JSON.stringify({ type: 'auth', token: 'super-secret-session-token' }));
    await new Promise((r) => setTimeout(r, 80));

    watcher.emit('item', 'Item Class: Boots\nRarity: Normal\nApostle Leggings\n--------\nItem Level: 79');
    await new Promise((r) => setTimeout(r, 80));

    expect(unauthMessages).toHaveLength(0);
    expect(authMessages.some((m) => m.includes('Apostle Leggings'))).toBe(true);
    expect(timingSafeTokenEqual('abc', 'abc')).toBe(true);
    expect(timingSafeTokenEqual('abc', 'abd')).toBe(false);

    unauthWs.close();
    authWs.close();
  });

  it('converts poe.ninja Divine-denominated primaryValue into Chaos Orbs accurately without rounding Exalted to 0', async () => {
    const mockFetch = (async () =>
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
      )) as unknown as typeof fetch;

    const result = await fetchPoeNinjaPrices('TestDivineConversion', 'Currency', mockFetch);
    const byName = new Map(result.rates.map((r) => [r.name, r]));

    expect(byName.get('Divine Orb')?.chaosEquivalent).toBe(25);
    expect(byName.get('Divine Orb')?.divineEquivalent).toBe(1);
    expect(byName.get('Chaos Orb')?.chaosEquivalent).toBe(1);
    expect(byName.get('Exalted Orb')?.chaosEquivalent).toBe(0.05);
  });

  it('resolves PowerShell strictly inside System32 and rejects tampered SystemRoot (CWE-426)', () => {
    expect(resolveWindowsPowerShellPath({ SystemRoot: 'C:\\Windows' })).toEqual({
      systemRoot: 'C:\\Windows',
      exePath: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    });
    expect(resolveWindowsPowerShellPath({ SystemRoot: 'D:\\Windows' })).toEqual({
      systemRoot: 'D:\\Windows',
      exePath: 'D:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    });
    expect(
      resolveWindowsPowerShellPath({ SystemRoot: 'C:\\Users\\Victim\\Downloads' }),
    ).toEqual({
      systemRoot: 'C:\\Windows',
      exePath: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    });
  });

  it('allows exact https://poc2.morganan66.workers.dev origin and rejects preview/foreign subdomains', () => {
    const allowed = buildAllowedOrigins('');
    expect(validateOrigin('https://poc2.morganan66.workers.dev', allowed)).toBe(true);
    expect(validateOrigin('https://pr-123-poc2.morganan66.workers.dev', allowed)).toBe(false);
    expect(validateOrigin('https://evil.morganan66.workers.dev', allowed)).toBe(false);
    expect(validateOrigin('https://evil.workers.dev', allowed)).toBe(false);
  });

  it('returns status JSON without leaking sessionToken on GET / when staticDistDir is null', async () => {
    const port = 49313;
    const token = 'secret-never-leak-token-xyz';
    const app = createCompanionServer({ port, token, staticDistDir: null });
    await app.start();
    serversToStop.push(app.stop);

    const res = await httpRequest({
      port,
      path: '/',
      headers: { Host: `127.0.0.1:${port}` },
    });
    expect(res.status).toBe(200);
    expect(res.body).not.toContain(token);
    const body = JSON.parse(res.body) as { sameOriginWebUi?: boolean; webAppUrl?: string };
    expect(body.sameOriginWebUi).toBe(false);
    expect(body.webAppUrl).toBe('https://poc2.morganan66.workers.dev');
  });

  it('aborts streaming poe.ninja responses exceeding 2 MB', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(1.2 * 1024 * 1024));
        controller.enqueue(new Uint8Array(1.2 * 1024 * 1024));
        controller.close();
      },
    });
    const hugeFetch = (async () =>
      new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as unknown as typeof fetch;

    await expect(fetchPoeNinjaPrices('HugeStreamLeague', 'Currency', hugeFetch)).rejects.toThrow(
      /size limit/i,
    );
  });

  it('sets nosniff/no-store on JSON responses and masks internal upstream exceptions on /api/prices', async () => {
    const port = 49314;
    const token = 'secret-test-token-502';
    const throwingFetch = (async () => {
      throw new Error('Internal stack path C:\\Users\\secret\\node_modules\\socket_detail');
    }) as unknown as typeof fetch;

    const app = createCompanionServer({ port, token, fetchImpl: throwingFetch });
    await app.start();
    serversToStop.push(app.stop);

    const res = await httpRequest({
      port,
      path: '/api/prices?league=Standard&type=Currency',
      headers: {
        Host: `127.0.0.1:${port}`,
        Authorization: `Bearer ${token}`,
      },
    });
    expect(res.status).toBe(502);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).not.toContain('C:\\\\Users');
    expect(res.body).toContain('Upstream price fetch failed.');
  });

  it('converts exalted-primary poe.ninja Currency and Ritual responses and omits entries without determinable chaos rate', async () => {
    const currencyFetch = (async () =>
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
      )) as unknown as typeof fetch;

    const currencyRes = await fetchPoeNinjaPrices('TestExaltedPrimaryCurrency', 'Currency', currencyFetch);
    const byName = new Map(currencyRes.rates.map((r) => [r.name, r]));
    expect(byName.get('Chaos Orb')?.chaosEquivalent).toBe(1);
    expect(byName.get('Divine Orb')?.chaosEquivalent).toBeCloseTo(7.47, 2);
    expect(byName.get('Divine Orb')?.divineEquivalent).toBe(1);
    expect(byName.get('Exalted Orb')?.chaosEquivalent).toBeCloseTo(0.31, 2);
    expect(byName.get('Exalted Orb')?.divineEquivalent).toBeCloseTo(0.0413, 4);

    const ritualFetch = (async () =>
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
      )) as unknown as typeof fetch;

    const ritualRes = await fetchPoeNinjaPrices('TestExaltedPrimaryRitual', 'Ritual', ritualFetch);
    const omen = ritualRes.rates.find((r) => r.name === 'Omen of Light');
    expect(omen?.chaosEquivalent).toBeCloseTo(30.9, 1);
    expect(omen?.divineEquivalent).toBeCloseTo(4.132, 3);

    const unknownFetch = (async () =>
      new Response(
        JSON.stringify({
          core: { primary: 'exalted', rates: {} },
          items: [{ id: 'omen-light', name: 'Omen of Light' }],
          lines: [{ id: 'omen-light', primaryValue: 100 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as unknown as typeof fetch;

    const unknownRes = await fetchPoeNinjaPrices('TestUnknownChaosRate', 'Ritual', unknownFetch);
    expect(unknownRes.rates).toEqual([]);
  });

  it('maps Hardcore Conquerors of Wraeclast to HC Conquerors of Wraeclast for poe.ninja upstream while preserving long league name in response', async () => {
    const calledUrls: string[] = [];
    const mockFetch = (async (input: RequestInfo | URL) => {
      calledUrls.push(String(input));
      return new Response(
        JSON.stringify({
          core: { primary: 'divine', rates: { chaos: 20 } },
          items: [{ id: 'divine', name: 'Divine Orb' }],
          lines: [{ id: 'divine', primaryValue: 1 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const result = await fetchPoeNinjaPrices(
      'Hardcore Conquerors of Wraeclast',
      'Currency',
      mockFetch,
    );

    expect(calledUrls).toHaveLength(1);
    const upstreamUrl = new URL(calledUrls[0]!);
    expect(upstreamUrl.searchParams.get('league')).toBe('HC Conquerors of Wraeclast');
    expect(result.league).toBe('Hardcore Conquerors of Wraeclast');
  });

  it('rejects start() with EADDRINUSE when another server is already bound to the same port', async () => {
    const port = 49315;
    const first = createCompanionServer({ port, token: 'token-first-server' });
    await first.start();
    serversToStop.push(first.stop);

    const second = createCompanionServer({ port, token: 'token-second-server' });
    await expect(second.start()).rejects.toMatchObject({ code: 'EADDRINUSE' });
  });

  it('marks shared/ as ESM so tsc (NodeNext) emits valid ESM for companion/dist', () => {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const sharedPkgPath = path.resolve(testDir, '..', '..', '..', 'shared', 'package.json');
    expect(fs.existsSync(sharedPkgPath)).toBe(true);
    const pkg = JSON.parse(fs.readFileSync(sharedPkgPath, 'utf8')) as { type?: string };
    expect(pkg.type).toBe('module');
  });
});
