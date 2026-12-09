import { CloudflareEnv } from '../../src/lib/cloudflare-auth.ts';
import { handleApiRequest } from '../../src/worker/api-handler.ts';

export interface PagesFunctionContext {
  request: Request;
  env: CloudflareEnv;
  waitUntil: (promise: Promise<unknown>) => void;
}

/**
 * Cloudflare Pages Functions catch-all route handler for `/api/*`.
 * Automatically compiled and deployed at the Cloudflare edge alongside the Vite static frontend.
 */
export const onRequest = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  return await handleApiRequest(context.request, context.env, (p) =>
    context.waitUntil(p),
  );
};
