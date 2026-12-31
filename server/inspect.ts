import { getDb, ensureSchema } from './db';
import { loadEnvFile } from './env';

loadEnvFile();

async function main() {
  process.env.USE_DATABASE = 'true';
  await ensureSchema();
  const db = getDb();
  const tables = await db.execute(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`);
  console.log(
    'tables:',
    tables.rows.map((row) => row.name)
  );
  const allowed = await db.execute('SELECT email FROM allowed_emails ORDER BY email');
  console.log(
    'allowed_emails:',
    allowed.rows.map((row) => row.email)
  );
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
