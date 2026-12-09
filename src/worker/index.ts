import { CloudflareEnv } from '../lib/cloudflare-auth.ts';
import { handleApiRequest } from './api-handler.ts';

export interface WorkerExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException?: () => void;
}

/**
 * Cloudflare Workers with Static Assets entry point (`wrangler deploy`).
 * Routes `/api/*` to the Web Fetch API handler (backed by Hyperdrive/PostgreSQL and Web Crypto Firebase Auth)
 * and serves static Vite SPA assets for all non-API routes.
 */
export default {
  async fetch(
    request: Request,
    env: CloudflareEnv,
    ctx: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return await handleApiRequest(request, env, (p) => ctx.waitUntil(p));
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return assetRes;
      }
      // SPA fallback to index.html for client-side routes (/dashboard, /onboarding, /history/:id, etc.)
      const indexUrl = new URL('/index.html', request.url);
      return await env.ASSETS.fetch(new Request(indexUrl.toString(), request));
    }

    return new Response('MOUNTAIN 66 Worker API is active.', { status: 200 });
  },
};
