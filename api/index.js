// server/handler.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// server/auth.ts
import { randomBytes as randomBytes2 } from "node:crypto";

// server/db.ts
import { createClient } from "@libsql/client";

// server/env.ts
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
function loadEnvFile(filePath = path.resolve(process.cwd(), ".env")) {
  if (!existsSync(filePath)) return;
  const contents = readFileSync(filePath, "utf8");
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (process.env[key] !== void 0) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
function envFlag(name) {
  const value = String(process.env[name] ?? "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}
function isDatabaseEnabled() {
  return envFlag("USE_DATABASE") || envFlag("VITE_USE_DATABASE");
}

// server/password.ts
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
var scryptAsync = promisify(scrypt);
var KEY_LENGTH = 64;
var PREFIX = "scrypt";
var EMAIL_RE = /^[^\s@]+@[^\s@]+$/;
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}
function isValidEmail(email) {
  return EMAIL_RE.test(normalizeEmail(email));
}
async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `${PREFIX}$${salt.toString("hex")}$${derived.toString("hex")}`;
}
async function verifyPassword(password, stored) {
  const [algo, saltHex, hashHex] = stored.split("$");
  if (algo !== PREFIX || !saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;
  const actual = await scryptAsync(password, salt, expected.length);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
var dummyHashPromise = null;
async function verifyPasswordAgainstDummy(password) {
  dummyHashPromise ??= hashPassword("dummy-timing-guard");
  await verifyPassword(password, await dummyHashPromise);
}

// server/db.ts
var client = null;
var ready = null;
function requireDatabaseUrl() {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (!url) {
    throw new Error("TURSO_DATABASE_URL is required when USE_DATABASE is true");
  }
  return url;
}
function getDb() {
  if (!isDatabaseEnabled()) {
    throw new Error("Database mode is disabled");
  }
  if (!client) {
    const url = requireDatabaseUrl();
    const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
    if (url.startsWith("libsql://") && !authToken) {
      throw new Error("TURSO_AUTH_TOKEN is required to connect to Turso");
    }
    client = createClient(authToken ? { url, authToken } : { url });
  }
  return client;
}
async function exec(sql, args = []) {
  return getDb().execute({ sql, args });
}
async function ensureSchema() {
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
          `CREATE INDEX IF NOT EXISTS idx_connections_board ON connections(user_id, board_id)`
        ],
        "write"
      );
      await seedAllowedEmails();
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}
async function seedAllowedEmails() {
  const emails = (process.env.ALLOWED_EMAILS ?? "").split(",").map((value) => normalizeEmail(value)).filter(Boolean);
  if (emails.length === 0) return;
  const now = Date.now();
  await getDb().batch(
    emails.map((email) => ({
      sql: "INSERT OR IGNORE INTO allowed_emails (email, created_at) VALUES (?, ?)",
      args: [email, now]
    })),
    "write"
  );
}
async function isEmailAllowed(email) {
  const result = await exec("SELECT email FROM allowed_emails WHERE lower(email) = ? LIMIT 1", [
    normalizeEmail(email)
  ]);
  return result.rows.length > 0;
}
async function findUserByEmail(email) {
  const result = await exec(
    "SELECT id, email, password_hash, created_at FROM users WHERE lower(email) = ? LIMIT 1",
    [normalizeEmail(email)]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: Number(row.created_at)
  };
}
async function findUserById(id) {
  const result = await exec("SELECT id, email, password_hash, created_at FROM users WHERE id = ? LIMIT 1", [
    id
  ]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: Number(row.created_at)
  };
}
async function insertUser(id, email, passwordHash) {
  await exec("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)", [
    id,
    normalizeEmail(email),
    passwordHash,
    Date.now()
  ]);
}
async function insertSession(token, userId, expiresAt) {
  await exec("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", [
    token,
    userId,
    expiresAt
  ]);
}
async function findSession(token) {
  const result = await exec("SELECT token, user_id, expires_at FROM sessions WHERE token = ? LIMIT 1", [
    token
  ]);
  const row = result.rows[0];
  if (!row) return null;
  return {
    token: String(row.token),
    userId: String(row.user_id),
    expiresAt: Number(row.expires_at)
  };
}
async function deleteSession(token) {
  await exec("DELETE FROM sessions WHERE token = ?", [token]);
}
async function listPayloads(table, userId, boardId) {
  if ((table === "cards" || table === "connections") && boardId) {
    const result2 = await exec(`SELECT payload FROM ${table} WHERE user_id = ? AND board_id = ?`, [
      userId,
      boardId
    ]);
    return result2.rows.map((row) => JSON.parse(String(row.payload)));
  }
  const result = await exec(`SELECT payload FROM ${table} WHERE user_id = ?`, [userId]);
  return result.rows.map((row) => JSON.parse(String(row.payload)));
}
async function upsertPayloads(table, userId, items) {
  if (items.length === 0) return;
  const statements = items.map((item) => {
    if (table === "boards") {
      return {
        sql: `INSERT INTO boards (user_id, id, payload) VALUES (?, ?, ?)
              ON CONFLICT(user_id, id) DO UPDATE SET payload = excluded.payload`,
        args: [userId, item.id, JSON.stringify(item)]
      };
    }
    return {
      sql: `INSERT INTO ${table} (user_id, id, board_id, payload) VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, id) DO UPDATE SET board_id = excluded.board_id, payload = excluded.payload`,
      args: [userId, item.id, item.boardId ?? null, JSON.stringify(item)]
    };
  });
  const chunkSize = 40;
  for (let i = 0; i < statements.length; i += chunkSize) {
    await getDb().batch(statements.slice(i, i + chunkSize), "write");
  }
}
async function deletePayloads(table, userId, ids) {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => "?").join(", ");
  await exec(`DELETE FROM ${table} WHERE user_id = ? AND id IN (${placeholders})`, [userId, ...ids]);
}
async function listAssets(userId) {
  const result = await exec(
    "SELECT id, mime_type, name, size, created_at, data FROM assets WHERE user_id = ?",
    [userId]
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    mimeType: String(row.mime_type),
    name: String(row.name),
    size: Number(row.size),
    createdAt: Number(row.created_at),
    dataUrl: String(row.data)
  }));
}
async function getAsset(userId, id) {
  const result = await exec(
    "SELECT id, mime_type, name, size, created_at, data FROM assets WHERE user_id = ? AND id = ? LIMIT 1",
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
    dataUrl: String(row.data)
  };
}
async function putAsset(userId, asset) {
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
async function deleteAssets(userId, ids) {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => "?").join(", ");
  await exec(`DELETE FROM assets WHERE user_id = ? AND id IN (${placeholders})`, [userId, ...ids]);
}
async function getSetting(userId, key) {
  const result = await exec("SELECT value FROM settings WHERE user_id = ? AND key = ? LIMIT 1", [userId, key]);
  const row = result.rows[0];
  if (!row) return void 0;
  return JSON.parse(String(row.value));
}
async function setSetting(userId, key, value) {
  await exec(
    `INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)
     ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`,
    [userId, key, JSON.stringify(value)]
  );
}

// server/auth.ts
var SESSION_COOKIE = "mb_session";
var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(value);
  }
  return out;
}
function getSessionToken(req) {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  return parseCookies(req.headers.cookie)[SESSION_COOKIE];
}
function cookieSecure(req) {
  const proto = String(req.headers["x-forwarded-proto"] ?? "");
  return proto.split(",")[0]?.trim() === "https" || process.env.NODE_ENV === "production";
}
function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1e3)}`
  ];
  if (cookieSecure(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
function clearSessionCookie(req, res) {
  const parts = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (cookieSecure(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}
async function createUserSession(userId) {
  const token = randomBytes2(32).toString("hex");
  await insertSession(token, userId, Date.now() + SESSION_TTL_MS);
  return token;
}
async function destroySession(token) {
  if (token) await deleteSession(token);
}
async function getAuthUser(req) {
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

// server/http.ts
var MAX_BODY_BYTES = 25 * 1024 * 1024;
function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(payload);
}
function sendEmpty(res, status = 204) {
  res.statusCode = status;
  res.end();
}
function sendBinary(res, status, body, headers) {
  res.statusCode = status;
  res.setHeader("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  res.end(body);
}
async function readBuffer(req) {
  const withBody = req;
  if (Buffer.isBuffer(withBody.body)) return withBody.body;
  if (typeof withBody.body === "string") return Buffer.from(withBody.body);
  if (withBody.body instanceof Uint8Array) return Buffer.from(withBody.body);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error("Request body too large"), { status: 413 });
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
function parseBodyValue(value) {
  if (value == null || value === "") return {};
  if (typeof value === "string") return JSON.parse(value);
  if (Buffer.isBuffer(value)) {
    const raw = value.toString("utf8");
    return raw.trim() ? JSON.parse(raw) : {};
  }
  return value;
}
async function readJson(req) {
  const withBody = req;
  if (withBody.body !== void 0) {
    return parseBodyValue(withBody.body);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error("Request body too large"), { status: 413 });
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}
function requestPath(req) {
  const invokePath = req.headers["x-invoke-path"];
  if (typeof invokePath === "string" && invokePath.startsWith("/")) return invokePath;
  return req.url || "/";
}
function getPathname(req) {
  const host = req.headers.host || "localhost";
  const url = new URL(requestPath(req), `http://${host}`);
  let pathname = url.pathname;
  if (pathname.startsWith("/api")) pathname = pathname.slice(4) || "/";
  if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  return pathname;
}
function getQuery(req) {
  const host = req.headers.host || "localhost";
  return new URL(requestPath(req), `http://${host}`).searchParams;
}

// server/handler.ts
loadEnvFile();
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
async function requireUser(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    sendJson(res, 401, { error: "Sign in required." });
    return null;
  }
  return user;
}
async function handleApiRequest(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  const pathname = getPathname(req);
  try {
    if (pathname === "/health" && req.method === "GET") {
      sendJson(res, 200, { ok: true, database: isDatabaseEnabled() });
      return;
    }
    if (pathname === "/config" && req.method === "GET") {
      sendJson(res, 200, { useDatabase: isDatabaseEnabled() });
      return;
    }
    if (!isDatabaseEnabled()) {
      sendJson(res, 404, { error: "Database mode is disabled." });
      return;
    }
    await ensureSchema();
    if (pathname === "/auth/me" && req.method === "GET") {
      const user2 = await getAuthUser(req);
      sendJson(res, 200, { user: user2 });
      return;
    }
    if (pathname === "/auth/signup" && req.method === "POST") {
      const body = await readJson(req);
      const email = normalizeEmail(String(body.email ?? ""));
      const password = String(body.password ?? "");
      if (!isValidEmail(email) || password.length < 8) {
        sendJson(res, 400, { error: "Enter a valid email and a password of at least 8 characters." });
        return;
      }
      if (!await isEmailAllowed(email)) {
        sendJson(res, 403, { error: "This email is not invited." });
        return;
      }
      const existing = await findUserByEmail(email);
      if (existing) {
        sendJson(res, 409, { error: "An account with this email already exists." });
        return;
      }
      const userId = randomBytes3(12).toString("hex");
      await insertUser(userId, email, await hashPassword(password));
      const token = await createUserSession(userId);
      setSessionCookie(req, res, token);
      sendJson(res, 201, { user: { id: userId, email } });
      return;
    }
    if (pathname === "/auth/login" && req.method === "POST") {
      const body = await readJson(req);
      const email = normalizeEmail(String(body.email ?? ""));
      const password = String(body.password ?? "");
      if (!isValidEmail(email) || !password) {
        sendJson(res, 400, { error: "Enter a valid email and password." });
        return;
      }
      if (!await isEmailAllowed(email)) {
        await verifyPasswordAgainstDummy(password);
        sendJson(res, 401, { error: "Invalid email or password." });
        return;
      }
      const user2 = await findUserByEmail(email);
      const matches = user2 ? await verifyPassword(password, user2.passwordHash) : await verifyPasswordAgainstDummy(password).then(() => false);
      if (!user2 || !matches) {
        sendJson(res, 401, { error: "Invalid email or password." });
        return;
      }
      const token = await createUserSession(user2.id);
      setSessionCookie(req, res, token);
      sendJson(res, 200, { user: { id: user2.id, email: user2.email } });
      return;
    }
    if (pathname === "/auth/logout" && req.method === "POST") {
      await destroySession(getSessionToken(req));
      clearSessionCookie(req, res);
      sendJson(res, 200, { ok: true });
      return;
    }
    const user = await requireUser(req, res);
    if (!user) return;
    if (pathname === "/boards" && req.method === "GET") {
      sendJson(res, 200, { items: await listPayloads("boards", user.id) });
      return;
    }
    if (pathname === "/boards" && req.method === "PUT") {
      const body = await readJson(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        "boards",
        user.id,
        items.filter((item) => typeof item.id === "string")
      );
      sendEmpty(res);
      return;
    }
    if (pathname === "/boards" && req.method === "DELETE") {
      const body = await readJson(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string") : [];
      await deletePayloads("boards", user.id, ids);
      sendEmpty(res);
      return;
    }
    if (pathname === "/cards" && req.method === "GET") {
      const boardId = getQuery(req).get("boardId") ?? void 0;
      sendJson(res, 200, { items: await listPayloads("cards", user.id, boardId) });
      return;
    }
    if (pathname === "/cards" && req.method === "PUT") {
      const body = await readJson(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        "cards",
        user.id,
        items.filter((item) => typeof item.id === "string")
      );
      sendEmpty(res);
      return;
    }
    if (pathname === "/cards" && req.method === "DELETE") {
      const body = await readJson(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string") : [];
      await deletePayloads("cards", user.id, ids);
      sendEmpty(res);
      return;
    }
    if (pathname === "/connections" && req.method === "GET") {
      const boardId = getQuery(req).get("boardId") ?? void 0;
      sendJson(res, 200, { items: await listPayloads("connections", user.id, boardId) });
      return;
    }
    if (pathname === "/connections" && req.method === "PUT") {
      const body = await readJson(req);
      const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
      await upsertPayloads(
        "connections",
        user.id,
        items.filter((item) => typeof item.id === "string")
      );
      sendEmpty(res);
      return;
    }
    if (pathname === "/connections" && req.method === "DELETE") {
      const body = await readJson(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string") : [];
      await deletePayloads("connections", user.id, ids);
      sendEmpty(res);
      return;
    }
    if (pathname === "/assets" && req.method === "GET") {
      const items = (await listAssets(user.id)).map(({ dataUrl: _dataUrl, ...meta }) => meta);
      sendJson(res, 200, { items });
      return;
    }
    if (pathname.startsWith("/assets/") && req.method === "GET") {
      const id = decodeURIComponent(pathname.slice("/assets/".length));
      const asset = await getAsset(user.id, id);
      if (!asset) {
        sendJson(res, 404, { error: "Asset not found." });
        return;
      }
      const accept = String(req.headers.accept ?? "");
      if (accept.includes("application/json")) {
        sendJson(res, 200, asset);
        return;
      }
      const comma = asset.dataUrl.indexOf(",");
      const base64 = comma >= 0 ? asset.dataUrl.slice(comma + 1) : asset.dataUrl;
      sendBinary(res, 200, Buffer.from(base64, "base64"), {
        "Content-Type": asset.mimeType || "application/octet-stream",
        "X-Asset-Name": encodeURIComponent(asset.name),
        "X-Asset-Size": String(asset.size),
        "X-Asset-Created-At": String(asset.createdAt)
      });
      return;
    }
    if (pathname.startsWith("/assets/") && req.method === "PUT") {
      const id = decodeURIComponent(pathname.slice("/assets/".length));
      const contentType = String(req.headers["content-type"] ?? "");
      if (contentType.includes("application/json")) {
        const body = await readJson(req);
        if (!body.dataUrl || !body.mimeType || !body.name) {
          sendJson(res, 400, { error: "Asset payload is incomplete." });
          return;
        }
        await putAsset(user.id, {
          id,
          mimeType: body.mimeType,
          name: body.name,
          size: Number(body.size ?? 0),
          createdAt: Number(body.createdAt ?? Date.now()),
          dataUrl: body.dataUrl
        });
        sendEmpty(res);
        return;
      }
      const buffer = await readBuffer(req);
      if (buffer.length === 0) {
        sendJson(res, 400, { error: "Asset payload is incomplete." });
        return;
      }
      const mimeType = contentType.split(";")[0]?.trim() || "application/octet-stream";
      const nameHeader = req.headers["x-asset-name"];
      const name = typeof nameHeader === "string" ? decodeURIComponent(nameHeader) : id;
      const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
      await putAsset(user.id, {
        id,
        mimeType,
        name,
        size: buffer.length,
        createdAt: Date.now(),
        dataUrl
      });
      sendEmpty(res);
      return;
    }
    if (pathname === "/assets" && req.method === "DELETE") {
      const body = await readJson(req);
      const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string") : [];
      await deleteAssets(user.id, ids);
      sendEmpty(res);
      return;
    }
    if (pathname.startsWith("/settings/") && req.method === "GET") {
      const key = decodeURIComponent(pathname.slice("/settings/".length));
      const value = await getSetting(user.id, key);
      sendJson(res, 200, { value: value ?? null });
      return;
    }
    if (pathname.startsWith("/settings/") && req.method === "PUT") {
      const key = decodeURIComponent(pathname.slice("/settings/".length));
      const body = await readJson(req);
      await setSetting(user.id, key, body.value ?? null);
      sendEmpty(res);
      return;
    }
    sendJson(res, 404, { error: "Not found." });
  } catch (err) {
    const status = isRecord(err) && typeof err.status === "number" ? err.status : 500;
    const message = err instanceof Error ? err.message : "Unexpected server error";
    console.error("mono/board API error:", err);
    sendJson(res, status, { error: status === 500 ? "Unexpected server error." : message });
  }
}

// server/vercel.ts
async function handler(req, res) {
  await handleApiRequest(req, res);
}
export {
  handler as default
};
