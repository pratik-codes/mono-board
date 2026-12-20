import type { Board, Card, Connection } from '../types/domain';
import type { StorageAdapter } from './StorageAdapter';

/**
 * Debounced batch writer that keeps IndexedDB up to date without blocking UI drags or typing.
 */
export class SyncManager {
  private adapter: StorageAdapter;
  private dirtyBoards = new Map<string, Board>();
  private dirtyCards = new Map<string, Card>();
  private dirtyConnections = new Map<string, Connection>();
  private timer: number | null = null;
  private delayMs: number;
  private flushing = false;
  private onStatusChange?: (saving: boolean) => void;

  constructor(adapter: StorageAdapter, delayMs = 280, onStatusChange?: (saving: boolean) => void) {
    this.adapter = adapter;
    this.delayMs = delayMs;
    this.onStatusChange = onStatusChange;
  }

  queueBoard(board: Board) {
    this.dirtyBoards.set(board.id, board);
    this.schedule();
  }

  queueBoards(boards: Board[]) {
    for (const b of boards) this.dirtyBoards.set(b.id, b);
    this.schedule();
  }

  queueCard(card: Card) {
    this.dirtyCards.set(card.id, card);
    this.schedule();
  }

  queueCards(cards: Card[]) {
    for (const c of cards) this.dirtyCards.set(c.id, c);
    this.schedule();
  }

  queueConnection(connection: Connection) {
    this.dirtyConnections.set(connection.id, connection);
    this.schedule();
  }

  queueConnections(connections: Connection[]) {
    for (const c of connections) this.dirtyConnections.set(c.id, c);
    this.schedule();
  }

  private schedule() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.delayMs);
  }

  async flush(): Promise<void> {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.flushing) return;

    const boards = Array.from(this.dirtyBoards.values());
    const cards = Array.from(this.dirtyCards.values());
    const connections = Array.from(this.dirtyConnections.values());
    if (boards.length === 0 && cards.length === 0 && connections.length === 0) return;

    this.dirtyBoards.clear();
    this.dirtyCards.clear();
    this.dirtyConnections.clear();

    this.flushing = true;
    this.onStatusChange?.(true);
    try {
      await Promise.all([
        this.adapter.upsertBoards(boards),
        this.adapter.upsertCards(cards),
        this.adapter.upsertConnections(connections),
      ]);
    } catch (err) {
      console.error('mono/board autosave failed:', err);
      // Re-queue so data isn't lost on transient errors
      for (const b of boards) if (!this.dirtyBoards.has(b.id)) this.dirtyBoards.set(b.id, b);
      for (const c of cards) if (!this.dirtyCards.has(c.id)) this.dirtyCards.set(c.id, c);
      for (const c of connections) if (!this.dirtyConnections.has(c.id)) this.dirtyConnections.set(c.id, c);
    } finally {
      this.flushing = false;
      this.onStatusChange?.(false);
      if (this.dirtyBoards.size || this.dirtyCards.size || this.dirtyConnections.size) {
        this.schedule();
      }
    }
  }
}
