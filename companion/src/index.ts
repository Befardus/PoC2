import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import * as nodeSea from 'node:sea';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import { ClipboardWatcher } from './clipboardWatcher.js';
import { createCompanionServer } from './server.js';
import { COMPANION_HOST, DEFAULT_COMPANION_PORT } from './security.js';

process.env.WS_NO_BUFFER_UTIL = '1';
process.env.WS_NO_UTF_8_VALIDATE = '1';

function isRunningInSea(): boolean {
  try {
    return typeof nodeSea.isSea === 'function' && nodeSea.isSea();
  } catch {
    return false;
  }
}

function resolveStaticDistDir(runningInSea: boolean): string | null {
  // Security Fix #2: Never search the local filesystem for ../../web/dist when distributed as an .exe
  if (runningInSea) {
    return null;
  }
  const metaUrl = import.meta?.url;
  if (typeof metaUrl !== 'string' || !metaUrl.startsWith('file:')) {
    return null;
  }
  const currentDir = path.dirname(fileURLToPath(metaUrl));
  const candidates = [
    path.resolve(currentDir, '..', '..', 'web', 'dist'),
    path.resolve(currentDir, '..', '..', '..', '..', 'web', 'dist'),
  ];
  return candidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) ?? null;
}

async function runSmokeTest(runningInSea: boolean, staticDistDir: string | null): Promise<void> {
  const app = createCompanionServer({
    port: 0,
    staticDistDir,
    logEvents: false,
  });

  await app.start();
  try {
    const addr = app.server.address() as AddressInfo | null;
    if (!addr || typeof addr.port !== 'number') {
      throw new Error('Smoke test failed: server did not bind to an ephemeral port.');
    }
    const res = await fetch(`http://${COMPANION_HOST}:${addr.port}/health`);
    if (!res.ok) {
      throw new Error(`Smoke test failed: /health returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as { status?: string; sameOriginWebUi?: boolean };
    if (data.status !== 'ok') {
      throw new Error('Smoke test failed: unexpected /health status.');
    }
    if (runningInSea && data.sameOriginWebUi !== false) {
      throw new Error('Smoke test failed: SEA binary must disable sameOriginWebUi.');
    }

    // Verify full WebSocket auth (>32B masked frame) + broadcast round-trip inside SEA runtime
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://${COMPANION_HOST}:${addr.port}`, {
        headers: { Origin: 'https://poc2.morganan66.workers.dev' },
      });
      const timeout = setTimeout(() => {
        ws.terminate();
        reject(new Error('Smoke test failed: WebSocket auth round-trip timed out.'));
      }, 4000);

      let sawAuthOk = false;
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'auth', token: app.sessionToken }));
      });
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString('utf8')) as { type?: string; rawText?: string };
        if (msg.type === 'auth_ok') {
          sawAuthOk = true;
          app.broadcastItem(
            'Item Class: Boots\nRarity: Normal\nApostle Leggings\n--------\nItem Level: 79',
          );
        } else if (sawAuthOk && msg.type === 'clipboard_item' && msg.rawText?.includes('Apostle Leggings')) {
          clearTimeout(timeout);
          ws.close(1000, 'Smoke test done');
          resolve();
        }
      });
      ws.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    console.log('SMOKE_TEST_OK');
  } finally {
    await app.stop();
  }
}

async function main() {
  const runningInSea = isRunningInSea();
  const staticDistDir = resolveStaticDistDir(runningInSea);

  if (process.argv.includes('--smoke-test')) {
    await runSmokeTest(runningInSea, staticDistDir);
    process.exit(0);
  }

  const port = DEFAULT_COMPANION_PORT;
  const watcher = new ClipboardWatcher();

  const app = createCompanionServer({
    port,
    watcher,
    staticDistDir,
    logEvents: true,
  });

  watcher.on('ready', () => {
    console.log('[Clipboard] Win32-Watcher bereit (Ignore-on-Boot aktiv).');
  });

  watcher.on('warning', (msg: string) => {
    console.warn(`[Companion Warning] ${msg}`);
  });

  await app.start();
  watcher.start();

  console.log('=================================================================');
  console.log(' PoC2 Local Companion (Path of Crafting 2 — Localhost Security)');
  console.log('=================================================================');
  console.log(` API / WS Endpoint : http://${COMPANION_HOST}:${port}`);
  if (staticDistDir) {
    console.log(` Same-Origin WebUI : http://${COMPANION_HOST}:${port}/`);
  } else {
    console.log(' Web-App URL       : https://poc2.morganan66.workers.dev');
  }
  console.log(` Session Token     : ${app.sessionToken}`);
  console.log('-----------------------------------------------------------------');
  console.log(' Clipboard Watcher aktiv (Ignore-on-Boot, nur "Item Class:" Text).');
  console.log(' Drücke ingame Ctrl+Alt+C über Items -> Live-Sync in PoC2.');
  console.log('=================================================================');

  const shutdown = async () => {
    console.log('\nBeende Companion...');
    watcher.stop();
    await app.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function waitForEnterIfInteractive(): Promise<void> {
  if (
    process.argv.includes('--smoke-test') ||
    Boolean(process.env.CI) ||
    !process.stdin.isTTY ||
    !process.stdout.isTTY
  ) {
    return;
  }
  await new Promise<void>((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question('\nDrücke Enter zum Beenden...', () => {
      rl.close();
      resolve();
    });
  });
}

main().catch(async (err: unknown) => {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  if (code === 'EADDRINUSE') {
    console.error(
      `Port ${DEFAULT_COMPANION_PORT} ist bereits belegt. Der PoC2 Companion läuft vermutlich schon.`,
    );
  } else {
    console.error('Companion konnte nicht gestartet werden:', err);
  }
  await waitForEnterIfInteractive();
  process.exit(1);
});
