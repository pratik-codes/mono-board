import { allowEmail, ensureSchema } from './db';
import { loadEnvFile } from './env';
import { isValidEmail, normalizeEmail } from './password';

loadEnvFile();

async function main() {
  process.env.USE_DATABASE = 'true';
  const emails = process.argv.slice(2).map(normalizeEmail).filter(Boolean);
  if (emails.length === 0) {
    console.error('Usage: npm run db:allow-email -- you@example.com [more@example.com]');
    process.exit(1);
  }
  await ensureSchema();
  for (const email of emails) {
    if (!isValidEmail(email)) {
      console.error(`Skipping invalid email: ${email}`);
      continue;
    }
    await allowEmail(email);
    console.log(`Allowed ${email}`);
  }
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
