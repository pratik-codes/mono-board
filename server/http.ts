import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_BODY_BYTES = 25 * 1024 * 1024;

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(payload);
}

export function sendEmpty(res: ServerResponse, status = 204) {
  res.statusCode = status;
  res.end();
}

export function sendBinary(
  res: ServerResponse,
  status: number,
  body: Buffer,
  headers: Record<string, string>
) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  res.end(body);
}

export async function readBuffer(req: IncomingMessage): Promise<Buffer> {
  const withBody = req as RequestWithBody;
  if (Buffer.isBuffer(withBody.body)) return withBody.body;
  if (typeof withBody.body === 'string') return Buffer.from(withBody.body);
  if (withBody.body instanceof Uint8Array) return Buffer.from(withBody.body);

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request body too large'), { status: 413 });
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

type RequestWithBody = IncomingMessage & { body?: unknown };

function parseBodyValue<T>(value: unknown): T {
  if (value == null || value === '') return {} as T;
  if (typeof value === 'string') return JSON.parse(value) as T;
  if (Buffer.isBuffer(value)) {
    const raw = value.toString('utf8');
    return (raw.trim() ? JSON.parse(raw) : {}) as T;
  }
  return value as T;
}

export async function readJson<T = unknown>(req: IncomingMessage): Promise<T> {
  const withBody = req as RequestWithBody;
  // Vercel parses JSON into req.body and drains the stream before the handler runs.
  if (withBody.body !== undefined) {
    return parseBodyValue<T>(withBody.body);
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request body too large'), { status: 413 });
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {} as T;
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {} as T;
  return JSON.parse(raw) as T;
}

function requestPath(req: IncomingMessage): string {
  const invokePath = req.headers['x-invoke-path'];
  if (typeof invokePath === 'string' && invokePath.startsWith('/')) return invokePath;
  return req.url || '/';
}

export function getPathname(req: IncomingMessage): string {
  const host = req.headers.host || 'localhost';
  const url = new URL(requestPath(req), `http://${host}`);
  let pathname = url.pathname;
  if (pathname.startsWith('/api')) pathname = pathname.slice(4) || '/';
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  return pathname;
}

export function getQuery(req: IncomingMessage): URLSearchParams {
  const host = req.headers.host || 'localhost';
  return new URL(requestPath(req), `http://${host}`).searchParams;
}
