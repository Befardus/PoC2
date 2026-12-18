import { handlePricesRequest, workerJsonResponse } from './prices';

export interface WorkerAssetsBinding {
  fetch: (request: Request) => Promise<Response>;
}

export interface WorkerEnv {
  ASSETS?: WorkerAssetsBinding;
}

export interface WorkerExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx?: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/prices') {
      const cfCaches = (globalThis as { caches?: { default?: Cache } }).caches;
      return handlePricesRequest(request, {
        cache: cfCaches?.default ?? null,
        waitUntil: ctx ? (p) => ctx.waitUntil(p) : undefined,
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return workerJsonResponse({ error: 'Not Found' }, 404, {
        'Cache-Control': 'no-store',
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', {
      status: 404,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  },
};
