import type { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  AuthRateLimiter,
  COMPANION_HOST,
  DEFAULT_COMPANION_PORT,
  applyCorsAndPnaHeaders,
  buildAllowedOrigins,
  fetchPoeNinjaPrices,
  generateSessionToken,
  timingSafeTokenEqual,
  validateHostHeader,
  validateOrigin,
} from './security.js';
import type { ClipboardWatcher } from './clipboardWatcher.js';

interface CompanionClientSocket {
  ws: WebSocket;
  authenticated: boolean;
  authTimer: NodeJS.Timeout;
}

export interface CompanionServerOptions {
  port?: number;
  token?: string;
  allowedOrigins?: Set<string>;
  watcher?: Pick<ClipboardWatcher, 'isPaused' | 'setPaused'> & Pick<EventEmitter, 'on' | 'off'>;
  staticDistDir?: string | null;
  fetchImpl?: typeof fetch;
  logEvents?: boolean;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const MAX_WS_CLIENTS = 5;
const WS_MAX_PAYLOAD_BYTES = 32 * 1024;
const WS_AUTH_TIMEOUT_MS = 3000;

function extractBearerToken(req: http.IncomingMessage): string {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return '';
  return auth.slice('Bearer '.length).trim();
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

export function createCompanionServer(options: CompanionServerOptions = {}) {
  const requestedPort = options.port ?? DEFAULT_COMPANION_PORT;
  let activePort = requestedPort;
  const sessionToken = options.token ?? generateSessionToken();
  const allowedOrigins = options.allowedOrigins ?? buildAllowedOrigins();
  const rateLimiter = new AuthRateLimiter(5, 60_000);
  const clients = new Set<CompanionClientSocket>();
  const fetchImpl = options.fetchImpl ?? fetch;
  const logEnabled = options.logEvents ?? process.env.VITEST !== 'true';

  const resolvedStaticDir =
    options.staticDistDir && fs.existsSync(path.join(options.staticDistDir, 'index.html'))
      ? path.resolve(options.staticDistDir)
      : null;

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: WS_MAX_PAYLOAD_BYTES,
  });

  const server = http.createServer(async (req, res) => {
    if (!validateHostHeader(req.headers.host, activePort)) {
      sendJson(res, 403, { error: 'Forbidden Host header' });
      return;
    }

    const corsOk = applyCorsAndPnaHeaders(req, res, allowedOrigins);
    if (!corsOk) {
      sendJson(res, 403, { error: 'Forbidden Origin' });
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const reqUrl = new URL(req.url ?? '/', `http://${COMPANION_HOST}:${activePort}`);
    const pathname = reqUrl.pathname;

    if (req.method === 'GET' && pathname === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        paused: options.watcher?.isPaused() ?? false,
        clients: Array.from(clients).filter((c) => c.authenticated).length,
        sameOriginWebUi: resolvedStaticDir !== null,
      });
      return;
    }

    // Authenticated endpoints
    const checkHttpAuth = (): boolean => {
      const ipKey = req.socket.remoteAddress ?? 'local';
      if (rateLimiter.isBlocked(ipKey)) {
        sendJson(res, 429, { error: 'Too many failed auth attempts' });
        return false;
      }
      const provided = extractBearerToken(req);
      if (!timingSafeTokenEqual(provided, sessionToken)) {
        rateLimiter.recordFailure(ipKey);
        sendJson(res, 401, { error: 'Unauthorized' });
        return false;
      }
      rateLimiter.reset(ipKey);
      return true;
    };

    if (req.method === 'GET' && pathname === '/api/prices') {
      if (!checkHttpAuth()) return;
      try {
        const result = await fetchPoeNinjaPrices(
          reqUrl.searchParams.get('league'),
          reqUrl.searchParams.get('type'),
          fetchImpl,
        );
        sendJson(res, 200, result);
      } catch (err) {
        const rawMessage = err instanceof Error ? err.message : '';
        if (
          rawMessage === 'Invalid league parameter.' ||
          rawMessage === 'Invalid currency type parameter.'
        ) {
          sendJson(res, 400, { error: rawMessage });
        } else if (rawMessage === 'Upstream response exceeded size limit.') {
          sendJson(res, 502, { error: rawMessage });
        } else {
          sendJson(res, 502, { error: 'Upstream price fetch failed.' });
        }
      }
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/watcher/pause' || pathname === '/api/watcher/resume')) {
      if (!checkHttpAuth()) return;
      const pause = pathname.endsWith('/pause');
      options.watcher?.setPaused(pause);
      sendJson(res, 200, { paused: options.watcher?.isPaused() ?? pause });
      return;
    }

    if (req.method === 'GET' && pathname === '/' && !resolvedStaticDir) {
      sendJson(res, 200, {
        service: 'PoC2 Local Companion',
        status: 'ok',
        sameOriginWebUi: false,
        webAppUrl: 'https://poc2.morganan66.workers.dev',
        note: 'Open PoC2 in your browser and paste the Session Token from this console.',
      });
      return;
    }

    // Optional Same-Origin Static Web UI Serving (Dev-only; disabled in SEA binary)
    if (req.method === 'GET' && resolvedStaticDir) {
      const safeRelPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const candidatePath = path.resolve(resolvedStaticDir, safeRelPath);
      if (!candidatePath.startsWith(resolvedStaticDir + path.sep) && candidatePath !== path.join(resolvedStaticDir, 'index.html')) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      const fileToServe =
        fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()
          ? candidatePath
          : path.join(resolvedStaticDir, 'index.html');
      const ext = path.extname(fileToServe);
      const mime = MIME_TYPES[ext] ?? 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' http://127.0.0.1:49202 ws://127.0.0.1:49202; base-uri 'self'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy':
          'camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=(self), clipboard-write=(self)',
      });
      fs.createReadStream(fileToServe).pipe(res);
      return;
    }

    sendJson(res, 404, { error: 'Not Found' });
  });

  server.on('upgrade', (req, socket: Duplex, head) => {
    if (
      !validateHostHeader(req.headers.host, activePort) ||
      !validateOrigin(req.headers.origin, allowedOrigins) ||
      clients.size >= MAX_WS_CLIENTS
    ) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const ipKey = req.socket.remoteAddress ?? 'local';
    const client: CompanionClientSocket = {
      ws,
      authenticated: false,
      authTimer: setTimeout(() => {
        if (!client.authenticated) {
          ws.close(4001, 'Auth timeout');
        }
      }, WS_AUTH_TIMEOUT_MS),
    };
    clients.add(client);

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString('utf8')) as { type?: string; token?: string };
        if (!client.authenticated) {
          if (rateLimiter.isBlocked(ipKey)) {
            ws.close(4003, 'Too many failed auth attempts');
            return;
          }
          if (msg.type === 'auth' && typeof msg.token === 'string' && timingSafeTokenEqual(msg.token, sessionToken)) {
            client.authenticated = true;
            clearTimeout(client.authTimer);
            rateLimiter.reset(ipKey);
            if (logEnabled) {
              const activeCount = Array.from(clients).filter((c) => c.authenticated).length;
              console.log(`[WebSocket] Browser-Client authentifiziert (aktiv: ${activeCount}).`);
            }
            ws.send(
              JSON.stringify({
                type: 'auth_ok',
                paused: options.watcher?.isPaused() ?? false,
              }),
            );
          } else {
            rateLimiter.recordFailure(ipKey);
            ws.close(4002, 'Invalid token');
          }
          return;
        }

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch {
        ws.close(4000, 'Malformed frame');
      }
    });

    ws.on('error', () => {
      clearTimeout(client.authTimer);
      clients.delete(client);
    });

    ws.on('close', () => {
      clearTimeout(client.authTimer);
      clients.delete(client);
    });
  });

  const broadcastItem = (rawItemText: string) => {
    const payload = JSON.stringify({ type: 'clipboard_item', rawText: rawItemText });
    let sentCount = 0;
    for (const c of clients) {
      if (c.authenticated && c.ws.readyState === 1) {
        c.ws.send(payload);
        sentCount++;
      }
    }
    if (logEnabled) {
      if (sentCount > 0) {
        console.log(`[Clipboard] PoE2-Item erfasst -> an ${sentCount} Client(s) gesendet.`);
      } else {
        console.log(
          '[Clipboard] PoE2-Item erfasst, aber kein Browser-Client verbunden — Token in Web-App eingeben!',
        );
      }
    }
  };

  const broadcastState = (state: { paused: boolean }) => {
    const payload = JSON.stringify({ type: 'watcher_state', paused: state.paused });
    for (const c of clients) {
      if (c.authenticated && c.ws.readyState === 1) {
        c.ws.send(payload);
      }
    }
  };

  options.watcher?.on('item', broadcastItem);
  options.watcher?.on('state', broadcastState);

  return {
    server,
    wss,
    sessionToken,
    clients,
    broadcastItem,
    start: () =>
      new Promise<void>((resolve, reject) => {
        const onError = (err: Error) => {
          server.off('listening', onListening);
          reject(err);
        };
        const onListening = () => {
          server.off('error', onError);
          const addr = server.address();
          if (addr && typeof addr === 'object' && typeof addr.port === 'number') {
            activePort = addr.port;
          }
          resolve();
        };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(requestedPort, COMPANION_HOST);
      }),
    stop: () =>
      new Promise<void>((resolve) => {
        options.watcher?.off('item', broadcastItem);
        options.watcher?.off('state', broadcastState);
        for (const c of clients) {
          clearTimeout(c.authTimer);
          c.ws.close(1001, 'Server shutting down');
        }
        wss.close(() => {
          server.close(() => resolve());
        });
      }),
  };
}
