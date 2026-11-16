import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../src/server/app.js';

let cachedApp: ReturnType<typeof createApp> | null = null;

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (!cachedApp) {
      cachedApp = createApp();
    }
    return cachedApp(req as Parameters<typeof cachedApp>[0], res as Parameters<typeof cachedApp>[1]);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server gagal diinisialisasi.';
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ success: false, message }));
  }
}
