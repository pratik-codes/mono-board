import type { AnchorSide, Card, ConnectionEndpoint, Viewport } from '../types/domain';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export function screenToWorld(screenX: number, screenY: number, viewport: Viewport): Point {
  return {
    x: (screenX - viewport.x) / viewport.zoom,
    y: (screenY - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(worldX: number, worldY: number, viewport: Viewport): Point {
  return {
    x: worldX * viewport.zoom + viewport.x,
    y: worldY * viewport.zoom + viewport.y,
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function snap(val: number, gridSize: number, enabled: boolean): number {
  if (!enabled) return val;
  return Math.round(val / gridSize) * gridSize;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function pointInRect(px: number, py: number, rect: Rect): boolean {
  return px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height;
}

export function getCardBounds(cards: Card[]): Rect | null {
  if (cards.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of cards) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.width);
    maxY = Math.max(maxY, c.y + c.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function getCardAnchor(card: Card, side: AnchorSide): Point {
  switch (side) {
    case 'top':
      return { x: card.x + card.width / 2, y: card.y };
    case 'right':
      return { x: card.x + card.width, y: card.y + card.height / 2 };
    case 'bottom':
      return { x: card.x + card.width / 2, y: card.y + card.height };
    case 'left':
      return { x: card.x, y: card.y + card.height / 2 };
    case 'center':
    default:
      return { x: card.x + card.width / 2, y: card.y + card.height / 2 };
  }
}

export function findNearestAnchor(
  point: Point,
  cards: Card[],
  threshold = 28
): { cardId: string; side: AnchorSide; point: Point } | null {
  const sides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
  let best: { cardId: string; side: AnchorSide; point: Point; dist: number } | null = null;
  for (const card of cards) {
    for (const side of sides) {
      const p = getCardAnchor(card, side);
      const dist = Math.hypot(p.x - point.x, p.y - point.y);
      if (dist <= threshold && (!best || dist < best.dist)) {
        best = { cardId: card.id, side, point: p, dist };
      }
    }
  }
  return best ? { cardId: best.cardId, side: best.side, point: best.point } : null;
}

export function resolveEndpoint(
  endpoint: ConnectionEndpoint,
  cardsById: Record<string, Card>
): Point {
  if (endpoint.cardId) {
    const card = cardsById[endpoint.cardId];
    if (card && card.deletedAt == null) {
      return getCardAnchor(card, endpoint.side ?? 'center');
    }
  }
  return { x: endpoint.x, y: endpoint.y };
}

export function computeFitViewport(
  bounds: Rect,
  canvasWidth: number,
  canvasHeight: number,
  padding = 90
): Viewport {
  const availW = Math.max(200, canvasWidth - padding * 2);
  const availH = Math.max(200, canvasHeight - padding * 2);
  const zoom = clamp(Math.min(availW / Math.max(bounds.width, 1), availH / Math.max(bounds.height, 1), 1.25), 0.25, 4);
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  return {
    x: canvasWidth / 2 - centerX * zoom,
    y: canvasHeight / 2 - centerY * zoom,
    zoom,
  };
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
