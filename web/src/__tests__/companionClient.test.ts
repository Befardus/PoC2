// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CompanionClient,
  getStoredSessionToken,
  setStoredSessionToken,
  type CompanionClientCallbacks,
} from '../services/companionClient';

class FakeWebSocket {
  static instances: FakeWebSocket[] = [];
  readonly url: string;
  sent: string[] = [];
  closed = false;
  closeArgs: [number?, string?] | null = null;
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.closed = true;
    this.closeArgs = [code, reason];
  }
}

describe('CompanionClient', () => {
  const originalFetch = globalThis.fetch;
  const originalWebSocket = globalThis.WebSocket;
  let fetchMock: ReturnType<typeof vi.fn>;
  let callbacks: CompanionClientCallbacks;

  beforeEach(() => {
    sessionStorage.clear();
    FakeWebSocket.instances = [];
    fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
    callbacks = {
      onStatusChange: vi.fn(),
      onWatcherStateChange: vi.fn(),
      onClipboardItem: vi.fn(),
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.WebSocket = originalWebSocket;
  });

  it('stores, trims, and clears the session token in sessionStorage', () => {
    expect(getStoredSessionToken()).toBe('');
    setStoredSessionToken('  abc123  ');
    expect(getStoredSessionToken()).toBe('abc123');
    setStoredSessionToken('   ');
    expect(getStoredSessionToken()).toBe('');
  });

  it('rejects empty tokens immediately with auth_error without calling fetch', () => {
    const client = new CompanionClient(callbacks);
    client.connect('   ');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(callbacks.onStatusChange).toHaveBeenLastCalledWith(
      'auth_error',
      expect.stringContaining('Session-Token'),
    );
  });

  it('reports network_blocked when /health preflight returns 403', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 403 }));
    const client = new CompanionClient(callbacks);
    client.connect('valid-token');
    await vi.waitFor(() => {
      expect(callbacks.onStatusChange).toHaveBeenCalledWith(
        'network_blocked',
        expect.stringContaining('Allowlist'),
      );
    });
    expect(FakeWebSocket.instances).toHaveLength(0);
  });

  it('completes preflight + WS auth handshake, delivers watcher_state and clipboard_item, and handles close codes', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    const client = new CompanionClient(callbacks);
    client.connect('secret-tok');

    await vi.waitFor(() => {
      expect(FakeWebSocket.instances).toHaveLength(1);
    });

    const ws = FakeWebSocket.instances[0]!;
    expect(ws.url).toBe('ws://127.0.0.1:49202');

    ws.onopen?.();
    expect(ws.sent).toEqual([JSON.stringify({ type: 'auth', token: 'secret-tok' })]);

    ws.onmessage?.({ data: JSON.stringify({ type: 'auth_ok', paused: true }) });
    expect(callbacks.onStatusChange).toHaveBeenLastCalledWith('connected');
    expect(callbacks.onWatcherStateChange).toHaveBeenLastCalledWith(true);

    ws.onmessage?.({ data: JSON.stringify({ type: 'watcher_state', paused: false }) });
    expect(callbacks.onWatcherStateChange).toHaveBeenLastCalledWith(false);

    ws.onmessage?.({
      data: JSON.stringify({ type: 'clipboard_item', rawText: 'Item Class: Rings\nRarity: Rare' }),
    });
    expect(callbacks.onClipboardItem).toHaveBeenCalledWith('Item Class: Rings\nRarity: Rare');

    // Malformed payload is safely ignored
    ws.onmessage?.({ data: '{not-json' });

    // Auth rejection close code -> auth_error
    ws.onclose?.({ code: 4001 });
    expect(callbacks.onStatusChange).toHaveBeenLastCalledWith(
      'auth_error',
      expect.stringContaining('Token abgelehnt'),
    );
  });

  it('cancels stale preflight when disconnect() is called mid-flight', async () => {
    let resolveHealth!: (res: Response) => void;
    fetchMock.mockReturnValue(
      new Promise<Response>((res) => {
        resolveHealth = res;
      }),
    );

    const client = new CompanionClient(callbacks);
    client.connect('tok-1');
    client.disconnect();

    resolveHealth(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    await Promise.resolve();
    await Promise.resolve();

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(callbacks.onStatusChange).toHaveBeenLastCalledWith('disconnected');
  });

  it('sends Bearer token for toggleWatcherPause and fetchCurrencyPrices and validates price snapshots', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ paused: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            league: 'Standard',
            fetchedAt: 1700000000000,
            rates: [{ name: 'Divine Orb', chaosEquivalent: 25, divineEquivalent: 1 }],
          }),
          { status: 200 },
        ),
      );

    const client = new CompanionClient(callbacks);
    client.connect('bearer-tok-99');

    const paused = await client.toggleWatcherPause(true);
    expect(paused).toBe(true);
    expect(callbacks.onWatcherStateChange).toHaveBeenCalledWith(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:49202/api/watcher/pause',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer bearer-tok-99' },
      }),
    );

    const snapshot = await client.fetchCurrencyPrices('Standard', 'Currency');
    expect(snapshot.league).toBe('Standard');
    expect(snapshot.rates[0]?.name).toBe('Divine Orb');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    await expect(client.fetchCurrencyPrices('Standard', 'Currency')).rejects.toThrow(/HTTP 502/);
  });
});
