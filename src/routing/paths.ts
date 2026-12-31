export const AUTH_PATH = '/auth';
export const HOME_PATH = '/home';
const RETURN_KEY = 'mb_return_to';

export type AppRoute =
  | { kind: 'root' }
  | { kind: 'auth' }
  | { kind: 'home' }
  | { kind: 'board'; id: string };

export function parsePath(pathname = window.location.pathname): AppRoute {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { kind: 'root' };
  if (path === AUTH_PATH) return { kind: 'auth' };
  if (path === HOME_PATH) return { kind: 'home' };
  const id = path.startsWith('/') ? path.slice(1) : path;
  if (id && !id.includes('/')) return { kind: 'board', id };
  return { kind: 'home' };
}

export function boardPath(boardId: string): string {
  return `/${boardId}`;
}

export function navigate(path: string, replace = false) {
  if (window.location.pathname === path) return;
  if (replace) window.history.replaceState({ path }, '', path);
  else window.history.pushState({ path }, '', path);
}

export function rememberReturnPath(pathname = window.location.pathname) {
  const route = parsePath(pathname);
  if (route.kind === 'board' || route.kind === 'home') {
    sessionStorage.setItem(RETURN_KEY, route.kind === 'home' ? HOME_PATH : boardPath(route.id));
  }
}

export function consumeReturnPath(): string {
  const stored = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  if (!stored) return HOME_PATH;
  const route = parsePath(stored);
  if (route.kind === 'board') return boardPath(route.id);
  return HOME_PATH;
}
