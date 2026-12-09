import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import * as dotenv from 'dotenv';
import { handleApiRequest } from './src/worker/api-handler.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  // ===========================================================================
  // CLOUDFLARE WORKER / PAGES FUNCTIONS API ADAPTER (/api/*)
  // Bridges incoming Express requests directly into the Web-Standards Fetch API
  // handler (`src/worker/api-handler.ts`) used by Cloudflare Pages Functions.
  // ===========================================================================
  app.all('/api/*', async (req, res) => {
    try {
      const protocol = req.protocol || 'http';
      const host = req.get('host') || `localhost:${PORT}`;
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'string') {
          headers.set(key, value);
        } else if (Array.isArray(value)) {
          headers.set(key, value.join(', '));
        }
      }

      const hasBody =
        req.method !== 'GET' &&
        req.method !== 'HEAD' &&
        req.body !== undefined &&
        Object.keys(req.body).length > 0;

      const webRequest = new Request(fullUrl, {
        method: req.method,
        headers,
        body: hasBody ? JSON.stringify(req.body) : undefined,
      });

      const webResponse = await handleApiRequest(webRequest, {
        FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
        DEMO_SESSION_SECRET: process.env.DEMO_SESSION_SECRET,
      });

      res.status(webResponse.status);
      webResponse.headers.forEach((val, key) => {
        res.setHeader(key, val);
      });
      const textBody = await webResponse.text();
      res.send(textBody);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server adapter error.';
      res.status(500).json({ error: message });
    }
  });

  // ===========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC ASSETS
  // ===========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOUNTAIN 66 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
