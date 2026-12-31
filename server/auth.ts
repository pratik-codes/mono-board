import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { deleteSession, findSession, findUserById, insertSession } from './db';

export const SESSION_COOKIE = 'mb_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthUser {
  id: string;
  email: string;
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(value);
  }
  return out;
}

export function getSessionToken(req: IncomingMessage): string | undefined {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  return parseCookies(req.headers.cookie)[SESSION_COOKIE];
}

function cookieSecure(req: IncomingMessage): boolean {
  const proto = String(req.headers['x-forwarded-proto'] ?? '');
  return proto.split(',')[0]?.trim() === 'https' || process.env.NODE_ENV === 'production';
}

export function setSessionCookie(req: IncomingMessage, res: ServerResponse, token: string) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (cookieSecure(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: IncomingMessage, res: ServerResponse) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (cookieSecure(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function createUserSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await insertSession(token, userId, Date.now() + SESSION_TTL_MS);
  return token;
}

export async function destroySession(token: string | undefined) {
  if (token) await deleteSession(token);
}

export async function getAuthUser(req: IncomingMessage): Promise<AuthUser | null> {
  const token = getSessionToken(req);
  if (!token) return null;
  const session = await findSession(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    await deleteSession(token);
    return null;
  }
  const user = await findUserById(session.userId);
  if (!user) return null;
  return { id: user.id, email: user.email };
}
