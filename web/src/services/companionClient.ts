import type { CurrencyPriceSnapshot } from '../types/poe2';
import { safeJsonParse } from '../utils/security';
import { CurrencyPriceSnapshotSchema } from './publicPricesClient';

const COMPANION_HTTP_BASE = 'http://127.0.0.1:49202';
const COMPANION_WS_URL = 'ws://127.0.0.1:49202';
const SESSION_TOKEN_KEY = 'poe2_companion_session_token';

export type CompanionConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'auth_error'
  | 'network_blocked';

export function getStoredSessionToken(): string {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredSessionToken(token: string): void {
  try {
    if (token.trim()) {
      sessionStorage.setItem(SESSION_TOKEN_KEY, token.trim());
    } else {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore sessionStorage errors in restricted environments
  }
}

export interface CompanionClientCallbacks {
  onStatusChange: (status: CompanionConnectionStatus, errorMessage?: string) => void;
  onWatcherStateChange: (paused: boolean) => void;
  onClipboardItem: (rawText: string) => void;
}

export class CompanionClient {
  private ws: WebSocket | null = null;
  private token = '';
  private connectGeneration = 0;
  private callbacks: CompanionClientCallbacks;

  constructor(callbacks: CompanionClientCallbacks) {
    this.callbacks = callbacks;
  }

  connect(token: string): void {
    this.disconnect();
    const cleanToken = token.trim();
    if (!cleanToken) {
      this.callbacks.onStatusChange('auth_error', 'Bitte Session-Token vom Companion eingeben.');
      return;
    }

    this.token = cleanToken;
    setStoredSessionToken(cleanToken);
    const generation = ++this.connectGeneration;
    this.callbacks.onStatusChange('connecting');
    void this.connectWithPreflight(cleanToken, generation);
  }

  private async connectWithPreflight(cleanToken: string, generation: number): Promise<void> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';

    try {
      // Security Fix #6: Perform an HTTP PNA-aware preflight check before upgrading to ws://127.0.0.1
      const healthRes = await fetch(`${COMPANION_HTTP_BASE}/health`, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal,
      });

      if (generation !== this.connectGeneration) return;

      if (healthRes.status === 403) {
        this.callbacks.onStatusChange(
          'network_blocked',
          'Origin nicht in der Companion-Allowlist (erlaubt: https://poc2.morganan66.workers.dev oder lokal).',
        );
        return;
      }

      if (!healthRes.ok) {
        this.callbacks.onStatusChange(
          'disconnected',
          `Companion Health-Check fehlgeschlagen (HTTP ${healthRes.status}).`,
        );
        return;
      }
    } catch {
      if (generation !== this.connectGeneration) return;
      this.callbacks.onStatusChange(
        isHttps ? 'network_blocked' : 'disconnected',
        isHttps
          ? 'Companion nicht erreichbar oder vom Browser blockiert. Prüfe: 1) Läuft poc2-companion.exe? 2) Chrome/Edge: „Lokales Netzwerk“-Freigabe erlauben. 3) Brave/uBlock: Localhost-Zugriff für diese Seite erlauben.'
          : 'Companion nicht erreichbar (läuft poc2-companion.exe oder companion dev?).',
      );
      return;
    } finally {
      window.clearTimeout(timer);
    }

    if (generation !== this.connectGeneration) return;

    try {
      const ws = new WebSocket(COMPANION_WS_URL);
      this.ws = ws;

      ws.onopen = () => {
        if (generation !== this.connectGeneration) {
          ws.close(1000, 'Superseded');
          return;
        }
        ws.send(JSON.stringify({ type: 'auth', token: cleanToken }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            paused?: boolean;
            rawText?: string;
          };
          if (msg.type === 'auth_ok') {
            this.callbacks.onStatusChange('connected');
            this.callbacks.onWatcherStateChange(Boolean(msg.paused));
          } else if (msg.type === 'watcher_state') {
            this.callbacks.onWatcherStateChange(Boolean(msg.paused));
          } else if (msg.type === 'clipboard_item' && typeof msg.rawText === 'string') {
            this.callbacks.onClipboardItem(msg.rawText);
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = (ev) => {
        if (this.ws === ws) {
          this.ws = null;
        }
        if (generation !== this.connectGeneration) return;

        if (ev.code === 4001 || ev.code === 4002 || ev.code === 4003) {
          this.callbacks.onStatusChange(
            'auth_error',
            'Token abgelehnt oder Auth-Timeout. Token aus der Companion-Konsole prüfen.',
          );
        } else if (ev.code !== 1000) {
          this.callbacks.onStatusChange(
            isHttps ? 'network_blocked' : 'disconnected',
            isHttps
              ? 'WebSocket-Verbindung zu 127.0.0.1 getrennt. Prüfe Browser Local-Network-Berechtigung oder Shields.'
              : 'Companion-Verbindung getrennt (läuft poc2-companion.exe?).',
          );
        } else {
          this.callbacks.onStatusChange('disconnected');
        }
      };

      ws.onerror = () => {
        // onclose handles final state messaging
      };
    } catch {
      this.callbacks.onStatusChange(
        'network_blocked',
        'WebSocket-Verbindung zu 127.0.0.1 blockiert (HTTPS Mixed-Content / Shields prüfen).',
      );
    }
  }

  disconnect(): void {
    this.connectGeneration++;
    if (this.ws) {
      this.ws.close(1000, 'User disconnected');
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
  }

  async toggleWatcherPause(pause: boolean): Promise<boolean> {
    const endpoint = pause ? '/api/watcher/pause' : '/api/watcher/resume';
    const res = await fetch(`${COMPANION_HTTP_BASE}${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });
    if (!res.ok) {
      throw new Error(`Watcher-Status konnte nicht geändert werden (HTTP ${res.status}).`);
    }
    const data = (await res.json()) as { paused: boolean };
    this.callbacks.onWatcherStateChange(data.paused);
    return data.paused;
  }

  async fetchCurrencyPrices(league: string, type = 'Currency'): Promise<CurrencyPriceSnapshot> {
    const url = new URL(`${COMPANION_HTTP_BASE}/api/prices`);
    url.searchParams.set('league', league.trim() || 'Standard');
    url.searchParams.set('type', type);

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
    });
    if (!res.ok) {
      throw new Error(`Currency-Kurse konnten nicht geladen werden (HTTP ${res.status}).`);
    }
    const rawText = await res.text();
    const parsed = safeJsonParse(rawText, 256 * 1024);
    return CurrencyPriceSnapshotSchema.parse(parsed);
  }
}
