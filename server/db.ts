import { createClient, type Client, type InValue } from '@libsql/client';
import { isDatabaseEnabled } from './env';
import { normalizeEmail } from './password';

let client: Client | null = null;
let ready: Promise<void> | null = null;

function requireDatabaseUrl(): string {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('TURSO_DATABASE_URL is required when USE_DATABASE is true');
  }
  return url;
}

export function getDb(): Client {
  if (!isDatabaseEnabled()) {
    throw new Error('Database mode is disabled');
  }
  if (!client) {
    const url = requireDatabaseUrl();
    const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
    if (url.startsWith('libsql://') && !authToken) {
      throw new Error('TURSO_AUTH_TOKEN is required to connect to Turso');
    }
    client = createClient(authToken ? { url, authToken } : { url });
  }
  return client;
}

async function exec(sql: string, args: InValue[] = []) {
  return getDb().execute({ sql, args });
}

export async function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const db = getDb();
      await db.batch(
        [
          `CREATE TABLE IF NOT EXISTS allowed_emails (
            email TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at INTEGER NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            expires_at INTEGER NOT NULL
          )`,
          `CREATE TABLE IF NOT EXISTS boards (
            user_id TEXT NOT NULL,
            id TEXT NOT NULL,
            payload TEXT NOT NULL,
            PRIMARY KEY (user_id, id)
          )`,
          `CREATE TABLE IF NOT EXISTS cards (
            user_id TEXT NOT NULL,
            id TEXT NOT NULL,
            board_id TEXT,
            payload TEXT NOT NULL,
            PRIMARY KEY (user_id, id)
          )`,
          `CREATE TABLE IF NOT EXISTS connections (
            user_id TEXT NOT NULL,
            id TEXT NOT NULL,
            board_id TEXT,
            payload TEXT NOT NULL,
            PRIMARY KEY (user_id, id)
          )`,
          `CREATE TABLE IF NOT EXISTS assets (
            user_id TEXT NOT NULL,
            id TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            name TEXT NOT NULL,
            size INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            data TEXT NOT NULL,
            PRIMARY KEY (user_id, id)
          )`,
          `CREATE TABLE IF NOT EXISTS settings (
            user_id TEXT NOT NULL,
            key TEXT NOT NULL,
            value TEXT NOT NULL,
            PRIMARY KEY (user_id, key)
          )`,
          `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
          `CREATE INDEX IF NOT EXISTS idx_cards_board ON cards(user_id, board_id)`,
          `CREATE INDEX IF NOT EXISTS idx_connections_board ON connections(user_id, board_id)`,
        ],
        'write'
      );
      await seedAllowedEmails();
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}

export async function seedAllowedEmails(): Promise<void> {
  const emails = (process.env.ALLOWED_EMAILS ?? '')
    .split(',')
    .map((value) => normalizeEmail(value))
    .filter(Boolean);
  if (emails.length === 0) return;
  const now = Date.now();
  await getDb().batch(
    emails.map((email) => ({
      sql: 'INSERT OR IGNORE INTO allowed_emails (email, created_at) VALUES (?, ?)',
      args: [email, now],
    })),
    'write'
  );
}

export async function isEmailAllowed(email: string): Promise<boolean> {
  const result = await exec('SELECT email FROM allowed_emails WHERE lower(email) = ? LIMIT 1', [
    normalizeEmail(email),
  ]);
  return result.rows.length > 0;
}

export async function findUserByEmail(email: string) {
  const result = await exec(
    'SELECT id, email, password_hash, created_at FROM users WHERE lower(email) = ? LIMIT 1',
    [normalizeEmail(email)]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: Number(row.created_at),
  };
}

export async function findUserById(id: string) {
  const result = await exec('SELECT id, email, password_hash, created_at FROM users WHERE id = ? LIMIT 1', [
    id,
  ]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: Number(row.created_at),
  };
}

export async function insertUser(id: string, email: string, passwordHash: string) {
  await exec('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)', [
    id,
    normalizeEmail(email),
    passwordHash,
    Date.now(),
  ]);
}

export async function insertSession(token: string, userId: string, expiresAt: number) {
  await exec('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [
    token,
    userId,
    expiresAt,
  ]);
}

export async function findSession(token: string) {
  const result = await exec('SELECT token, user_id, expires_at FROM sessions WHERE token = ? LIMIT 1', [
    token,
  ]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    token: String(row.token),
    userId: String(row.user_id),
    expiresAt: Number(row.expires_at),
  };
}

export async function deleteSession(token: string) {
  await exec('DELETE FROM sessions WHERE token = ?', [token]);
}

export async function listPayloads(table: 'boards' | 'cards' | 'connections', userId: string, boardId?: string) {
  if ((table === 'cards' || table === 'connections') && boardId) {
    const result = await exec(`SELECT payload FROM ${table} WHERE user_id = ? AND board_id = ?`, [
      userId,
      boardId,
    ]);
    return result.rows.map((row) => JSON.parse(String(row.payload)));
  }
  const result = await exec(`SELECT payload FROM ${table} WHERE user_id = ?`, [userId]);
  return result.rows.map((row) => JSON.parse(String(row.payload)));
}

export async function upsertPayloads(
  table: 'boards' | 'cards' | 'connections',
  userId: string,
  items: Array<Record<string, unknown> & { id: string; boardId?: string | null }>
) {
  if (items.length === 0) return;
  const statements = items.map((item) => {
    if (table === 'boards') {
      return {
        sql: `INSERT INTO boards (user_id, id, payload) VALUES (?, ?, ?)
              ON CONFLICT(user_id, id) DO UPDATE SET payload = excluded.payload`,
        args: [userId, item.id, JSON.stringify(item)] as InValue[],
      };
    }
    return {
      sql: `INSERT INTO ${table} (user_id, id, board_id, payload) VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, id) DO UPDATE SET board_id = excluded.board_id, payload = excluded.payload`,
      args: [userId, item.id, item.boardId ?? null, JSON.stringify(item)] as InValue[],
    };
  });

  const chunkSize = 40;
  for (let i = 0; i < statements.length; i += chunkSize) {
    await getDb().batch(statements.slice(i, i + chunkSize), 'write');
  }
}

export async function deletePayloads(table: 'boards' | 'cards' | 'connections', userId: string, ids: string[]) {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(', ');
  await exec(`DELETE FROM ${table} WHERE user_id = ? AND id IN (${placeholders})`, [userId, ...ids]);
}

export async function listAssets(userId: string) {
  const result = await exec(
    'SELECT id, mime_type, name, size, created_at, data FROM assets WHERE user_id = ?',
    [userId]
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    mimeType: String(row.mime_type),
    name: String(row.name),
    size: Number(row.size),
    createdAt: Number(row.created_at),
    dataUrl: String(row.data),
  }));
}

export async function getAsset(userId: string, id: string) {
  const result = await exec(
    'SELECT id, mime_type, name, size, created_at, data FROM assets WHERE user_id = ? AND id = ? LIMIT 1',
    [userId, id]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    mimeType: String(row.mime_type),
    name: String(row.name),
    size: Number(row.size),
    createdAt: Number(row.created_at),
    dataUrl: String(row.data),
  };
}

export async function putAsset(
  userId: string,
  asset: { id: string; mimeType: string; name: string; size: number; createdAt: number; dataUrl: string }
) {
  await exec(
    `INSERT INTO assets (user_id, id, mime_type, name, size, created_at, data)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, id) DO UPDATE SET
       mime_type = excluded.mime_type,
       name = excluded.name,
       size = excluded.size,
       created_at = excluded.created_at,
       data = excluded.data`,
    [userId, asset.id, asset.mimeType, asset.name, asset.size, asset.createdAt, asset.dataUrl]
  );
}

export async function deleteAssets(userId: string, ids: string[]) {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(', ');
  await exec(`DELETE FROM assets WHERE user_id = ? AND id IN (${placeholders})`, [userId, ...ids]);
}

export async function getSetting(userId: string, key: string) {
  const result = await exec('SELECT value FROM settings WHERE user_id = ? AND key = ? LIMIT 1', [userId, key]);
  const row = result.rows[0];
  if (!row) return undefined;
  return JSON.parse(String(row.value));
}

export async function setSetting(userId: string, key: string, value: unknown) {
  await exec(
    `INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`,
    [userId, key, JSON.stringify(value)]
  );
}

export async function allowEmail(email: string) {
  await exec('INSERT OR IGNORE INTO allowed_emails (email, created_at) VALUES (?, ?)', [
    normalizeEmail(email),
    Date.now(),
  ]);
}
