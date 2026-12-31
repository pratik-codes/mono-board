function isTruthy(value: unknown): boolean {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

/** When true, boards persist to the remote database and auth is required. */
export function isDatabaseMode(): boolean {
  return isTruthy(import.meta.env.VITE_USE_DATABASE);
}
