import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from './handler';

export function createApiMiddleware() {
  return function apiMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void
  ) {
    const url = req.url ?? '';
    if (!url.startsWith('/api')) {
      next();
      return;
    }
    void handleApiRequest(req, res).catch((err) => {
      console.error('mono/board API middleware error:', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Unexpected server error.' }));
      }
    });
  };
}
