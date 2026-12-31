import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearSessionCookie,
  createUserSession,
  destroySession,
  getAuthUser,
  getSessionToken,
  setSessionCookie,
} from './auth';
import {
  deleteAssets,
  deletePayloads,
  ensureSchema,
  findUserByEmail,
  getAsset,
  getSetting,
  insertUser,
  isEmailAllowed,
  listAssets,
  listPayloads,
  putAsset,
  setSetting,
  upsertPayloads,
} from './db';
import { isDatabaseEnabled, loadEnvFile } from './env';
import { getPathname, getQuery, readBuffer, readJson, sendBinary, sendEmpty, sendJson } from './http';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  verifyPassword,
  verifyPasswordAgainstDummy,
} from './password';

loadEnvFile();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function requireUser(req: IncomingMessage, res: ServerResponse) {
  const user = await getAuthUser(req);
  if (!user) {
    sendJson(res, 401, { error: 'Sign in required.' });
    return null;
  }
  return user;
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const pathname = getPathname(req);

  try {
    if (pathname === '/health' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, database: isDatabaseEnabled() });
      return;
    }

    if (pathname === '/config' && req.method === 'GET') {
      sendJson(res, 200, { useDatabase: isDatabaseEnabled() });
      return;
    }

    if (!isDatabaseEnabled()) {
      sendJson(res, 404, { error: 'Database mode is disabled.' });
      return;
    }

    await ensureSchema();

    if (pathname === '/auth/me' && req.method === 'GET') {
      const user = await getAuthUser(req);
      sendJson(res, 200, { user });
      return;
    }

    if (pathname === '/auth/signup' && req.method === 'POST') {
      const body = await readJson<{ email?: string; password?: string }>(req);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');
      if (!isValidEmail(email) || password.length < 8) {
        sendJson(res, 400, { error: 'Enter a valid email and a password of at least 8 characters.' });
        return;
      }
      if (!(await isEmailAllowed(email))) {
        sendJson(res, 403, { error: 'This email is not invited.' });
        return;
      }
      const existing = await findUserByEmail(email);
      if (existing) {
        sendJson(res, 409, { error: 'An account with this email already exists.' });
        return;
      }
      const userId = randomBytes(12).toString('hex');
      await insertUser(userId, email, await hashPassword(password));
      const token = await createUserSession(userId);
      setSessionCookie(req, res, token);
      sendJson(res, 201, { user: { id: userId, email } });
      return;
    }

    if (pathname === '/auth/login' && req.method === 'POST') {
      const body = await readJson<{ email?: string; password?: string }>(req);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');
      if (!isValidEmail(email) || !password) {
        sendJson(res, 400, { error: 'Enter a valid email and password.' });
        return;
      }
      if (!(await isEmailAllowed(email))) {
        await verifyPasswordAgainstDummy(password);
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }
      const user = await findUserByEmail(email);
      const matches = user
        ? await verifyPassword(password, user.passwordHash)
        : await verifyPasswordAgainstDummy(password).then(() => false);
      if (!user || !matches) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }
      const token = await createUserSession(user.id);
      setSessionCookie(req, res, token);
      sendJson(res, 200, { user: { id: user.id, email: user.email } });
      return;
    }

    if (pathname === '/auth/logout' && req.method === 'POST') {
      await destroySession(getSessionToken(req));
      clearSessionCookie(req, res);
      sendJson(res, 200, { ok: true });
      return;
    }

    const user = await requireUser(req, res);
    if (!user) return;

    if (pathname === '/boards' && req.method === 'GET') {
      sendJson(res, 200, { items: await listPayloads('boards', user.id) });
      return;
    }
    if (pathname === '/boards' && req.method === 'PUT') {
      const body = await readJson<{ items?: unknown }>(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        'boards',
        user.id,
        items.filter((item) => typeof item.id === 'string') as Array<Record<string, unknown> & { id: string }>
      );
      sendEmpty(res);
      return;
    }
    if (pathname === '/boards' && req.method === 'DELETE') {
      const body = await readJson<{ ids?: unknown }>(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string') : [];
      await deletePayloads('boards', user.id, ids);
      sendEmpty(res);
      return;
    }

    if (pathname === '/cards' && req.method === 'GET') {
      const boardId = getQuery(req).get('boardId') ?? undefined;
      sendJson(res, 200, { items: await listPayloads('cards', user.id, boardId) });
      return;
    }
    if (pathname === '/cards' && req.method === 'PUT') {
      const body = await readJson<{ items?: unknown }>(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        'cards',
        user.id,
        items.filter((item) => typeof item.id === 'string') as Array<
          Record<string, unknown> & { id: string; boardId?: string | null }
        >
      );
      sendEmpty(res);
      return;
    }
    if (pathname === '/cards' && req.method === 'DELETE') {
      const body = await readJson<{ ids?: unknown }>(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string') : [];
      await deletePayloads('cards', user.id, ids);
      sendEmpty(res);
      return;
    }

    if (pathname === '/connections' && req.method === 'GET') {
      const boardId = getQuery(req).get('boardId') ?? undefined;
      sendJson(res, 200, { items: await listPayloads('connections', user.id, boardId) });
      return;
    }
    if (pathname === '/connections' && req.method === 'PUT') {
      const body = await readJson<{ items?: unknown }>(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        'connections',
        user.id,
        items.filter((item) => typeof item.id === 'string') as Array<
          Record<string, unknown> & { id: string; boardId?: string | null }
        >
      );
      sendEmpty(res);
      return;
    }
    if (pathname === '/connections' && req.method === 'DELETE') {
      const body = await readJson<{ ids?: unknown }>(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string') : [];
      await deletePayloads('connections', user.id, ids);
      sendEmpty(res);
      return;
    }

    if (pathname === '/assets' && req.method === 'GET') {
      const items = (await listAssets(user.id)).map(({ dataUrl: _dataUrl, ...meta }) => meta);
      sendJson(res, 200, { items });
      return;
    }
    if (pathname.startsWith('/assets/') && req.method === 'GET') {
      const id = decodeURIComponent(pathname.slice('/assets/'.length));
      const asset = await getAsset(user.id, id);
      if (!asset) {
        sendJson(res, 404, { error: 'Asset not found.' });
        return;
      }
      const accept = String(req.headers.accept ?? '');
      if (accept.includes('application/json')) {
        sendJson(res, 200, asset);
        return;
      }
      const comma = asset.dataUrl.indexOf(',');
      const base64 = comma >= 0 ? asset.dataUrl.slice(comma + 1) : asset.dataUrl;
      sendBinary(res, 200, Buffer.from(base64, 'base64'), {
        'Content-Type': asset.mimeType || 'application/octet-stream',
        'X-Asset-Name': encodeURIComponent(asset.name),
        'X-Asset-Size': String(asset.size),
        'X-Asset-Created-At': String(asset.createdAt),
      });
      return;
    }
    if (pathname.startsWith('/assets/') && req.method === 'PUT') {
      const id = decodeURIComponent(pathname.slice('/assets/'.length));
      const contentType = String(req.headers['content-type'] ?? '');
      if (contentType.includes('application/json')) {
        const body = await readJson<{
          mimeType?: string;
          name?: string;
          size?: number;
          createdAt?: number;
          dataUrl?: string;
        }>(req);
        if (!body.dataUrl || !body.mimeType || !body.name) {
          sendJson(res, 400, { error: 'Asset payload is incomplete.' });
          return;
        }
        await putAsset(user.id, {
          id,
          mimeType: body.mimeType,
          name: body.name,
          size: Number(body.size ?? 0),
          createdAt: Number(body.createdAt ?? Date.now()),
          dataUrl: body.dataUrl,
        });
        sendEmpty(res);
        return;
      }

      const buffer = await readBuffer(req);
      if (buffer.length === 0) {
        sendJson(res, 400, { error: 'Asset payload is incomplete.' });
        return;
      }
      const mimeType = contentType.split(';')[0]?.trim() || 'application/octet-stream';
      const nameHeader = req.headers['x-asset-name'];
      const name = typeof nameHeader === 'string' ? decodeURIComponent(nameHeader) : id;
      const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
      await putAsset(user.id, {
        id,
        mimeType,
        name,
        size: buffer.length,
        createdAt: Date.now(),
        dataUrl,
      });
      sendEmpty(res);
      return;
    }
    if (pathname === '/assets' && req.method === 'DELETE') {
      const body = await readJson<{ ids?: unknown }>(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string') : [];
      await deleteAssets(user.id, ids);
      sendEmpty(res);
      return;
    }

    if (pathname.startsWith('/settings/') && req.method === 'GET') {
      const key = decodeURIComponent(pathname.slice('/settings/'.length));
      const value = await getSetting(user.id, key);
      sendJson(res, 200, { value: value ?? null });
      return;
    }
    if (pathname.startsWith('/settings/') && req.method === 'PUT') {
      const key = decodeURIComponent(pathname.slice('/settings/'.length));
      const body = await readJson<{ value?: unknown }>(req);
      await setSetting(user.id, key, body.value ?? null);
      sendEmpty(res);
      return;
    }

    sendJson(res, 404, { error: 'Not found.' });
  } catch (err) {
    const status = isRecord(err) && typeof err.status === 'number' ? err.status : 500;
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('mono/board API error:', err);
    sendJson(res, status, { error: status === 500 ? 'Unexpected server error.' : message });
  }
}
