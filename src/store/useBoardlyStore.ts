import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { isDatabaseMode } from '../config/features';
import { parsePath } from '../routing/paths';
import { storageAdapter } from '../storage';
import { migrateLocalDataIfRemoteEmpty } from '../storage/migrateLocalToRemote';
import { SyncManager } from '../storage/syncManager';
import type { StorageSnapshot } from '../storage/StorageAdapter';
import type {
  ActiveTool,
  Board,
  BoardCardContent,
  BoardSettings,
  Card,
  CardContent,
  CardType,
  Connection,
  ConnectionEndpoint,
  ConnectionStyle,
  HistorySnapshot,
  ImageContent,
  Viewport,
} from '../types/domain';
import { createCard, createConnection } from '../utils/cardFactory';
import { buildSeedData } from '../utils/seedData';
import { revokeAssetUrl } from '../utils/assets';
import { detectImportKind, parseJsonSnapshot } from '../utils/importFile';
import { layoutMarkdownCards, parseMarkdownImport } from '../utils/importMarkdown';
import { applyAppFont, DEFAULT_FONT_ID, getAppFont } from '../utils/appFonts';

const MAX_HISTORY = 80;

const DEFAULT_SETTINGS: BoardSettings = {
  theme: 'dark',
  showGrid: true,
  snapToGrid: false,
  gridSize: 20,
  drawColor: '#0a84ff',
  drawSize: 3,
  fontId: DEFAULT_FONT_ID,
};

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'error';
}

interface BoardlyState {
  initialized: boolean;
  initError: string | null;
  saving: boolean;

  boards: Record<string, Board>;
  cards: Record<string, Card>;
  connections: Record<string, Connection>;

  /** null displays the Home screen of root boards */
  currentBoardId: string | null;
  settings: BoardSettings;

  // Selection & interaction
  selectedCardIds: string[];
  selectedConnectionIds: string[];
  editingCardId: string | null;
  activeTool: ActiveTool;
  hoveredColumnId: string | null;
  hoveredBoardCardId: string | null;
  trashDragOver: boolean;

  // Overlays
  searchOpen: boolean;
  settingsOpen: boolean;
  trashOpen: boolean;
  exportOpen: boolean;
  toasts: ToastItem[];

  // History
  past: HistorySnapshot[];
  future: HistorySnapshot[];

  // Lifecycle
  init: () => Promise<void>;
  flushSave: () => Promise<void>;

  // Navigation
  openBoard: (boardId: string | null) => void;
  getBreadcrumbs: (boardId: string | null) => Board[];

  // Settings
  updateSettings: (patch: Partial<BoardSettings>) => void;

  // History helpers
  recordHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Boards
  createBoard: (title: string, parentBoardId?: string | null, color?: string) => Board;
  createBoardCard: (boardId: string, x: number, y: number, title?: string) => { board: Board; card: Card };
  updateBoard: (id: string, patch: Partial<Board>, skipHistory?: boolean) => void;
  updateBoardViewport: (id: string, viewport: Viewport) => void;
  deleteBoardCascade: (boardId: string) => void;
  restoreBoardCascade: (boardId: string) => void;
  purgeBoardCascade: (boardId: string) => Promise<void>;

  // Cards
  addCard: (
    boardId: string,
    type: CardType,
    x: number,
    y: number,
    overrides?: Partial<Card> & { extra?: Record<string, unknown> }
  ) => Card;
  updateCard: <T extends CardContent>(id: string, patch: Partial<Card<T>>, skipHistory?: boolean) => void;
  moveCards: (moves: { id: string; x: number; y: number }[]) => void;
  bringToFront: (ids: string[]) => void;
  sendToBack: (ids: string[]) => void;
  duplicateCards: (ids: string[]) => Card[];
  deleteCards: (ids: string[]) => void;
  restoreCards: (ids: string[]) => void;
  purgeCards: (ids: string[]) => Promise<void>;

  // Column & Board nesting
  attachCardToColumn: (cardId: string, columnId: string, order?: number) => void;
  detachCardFromColumn: (cardId: string, x: number, y: number) => void;
  reorderColumnCard: (columnId: string, cardId: string, newIndex: number) => void;
  moveCardToBoard: (cardId: string, targetBoardId: string) => void;

  // Connections
  addConnection: (boardId: string, from: ConnectionEndpoint, to: ConnectionEndpoint, color?: string) => Connection;
  updateConnection: (id: string, patch: Partial<Connection>, skipHistory?: boolean) => void;
  updateConnectionStyle: (id: string, stylePatch: Partial<ConnectionStyle>) => void;
  deleteConnections: (ids: string[]) => void;
  restoreConnections: (ids: string[]) => void;
  purgeConnections: (ids: string[]) => Promise<void>;

  // Trash actions
  emptyTrash: () => Promise<void>;

  // Selection & UI
  setSelection: (cardIds: string[], connectionIds?: string[]) => void;
  toggleCardSelection: (cardId: string) => void;
  clearSelection: () => void;
  selectAllOnBoard: (boardId: string) => void;
  setEditingCardId: (id: string | null) => void;
  setActiveTool: (tool: ActiveTool) => void;
  setHoveredColumnId: (id: string | null) => void;
  setHoveredBoardCardId: (id: string | null) => void;
  setTrashDragOver: (over: boolean) => void;

  // Overlays & Toasts
  setSearchOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setTrashOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;
  toast: (message: string, tone?: 'info' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;

  // Export / Import
  importSnapshot: (snapshot: StorageSnapshot) => Promise<void>;
  importMarkdownBoard: (markdown: string, filename?: string) => Promise<string>;
  importBoardFile: (file: File) => Promise<void>;
}

let syncManager: SyncManager | null = null;

function cloneSnapshot(state: Pick<BoardlyState, 'boards' | 'cards' | 'connections'>): HistorySnapshot {
  return {
    boards: structuredClone(state.boards),
    cards: structuredClone(state.cards),
    connections: structuredClone(state.connections),
  };
}

function getDescendantBoardIds(rootId: string, boards: Record<string, Board>): string[] {
  const result: string[] = [rootId];
  const seen = new Set<string>([rootId]);
  let i = 0;
  while (i < result.length) {
    const parentId = result[i++];
    for (const b of Object.values(boards)) {
      if (b.parentBoardId === parentId && !seen.has(b.id)) {
        seen.add(b.id);
        result.push(b.id);
      }
    }
  }
  return result;
}

function maxZIndex(cards: Record<string, Card>, boardId: string): number {
  let max = 0;
  for (const c of Object.values(cards)) {
    if (c.boardId === boardId && c.zIndex > max) max = c.zIndex;
  }
  return max;
}

function minZIndex(cards: Record<string, Card>, boardId: string): number {
  let min = 1;
  for (const c of Object.values(cards)) {
    if (c.boardId === boardId && c.zIndex < min) min = c.zIndex;
  }
  return min;
}

function queueSnapshotDiff(prev: HistorySnapshot, next: HistorySnapshot) {
  if (!syncManager) return;
  const boardsToSave: Board[] = [];
  for (const b of Object.values(next.boards)) {
    if (prev.boards[b.id] !== b) boardsToSave.push(b);
  }
  const cardsToSave: Card[] = [];
  for (const c of Object.values(next.cards)) {
    if (prev.cards[c.id] !== c) cardsToSave.push(c);
  }
  const connsToSave: Connection[] = [];
  for (const c of Object.values(next.connections)) {
    if (prev.connections[c.id] !== c) connsToSave.push(c);
  }
  if (boardsToSave.length) syncManager.queueBoards(boardsToSave);
  if (cardsToSave.length) syncManager.queueCards(cardsToSave);
  if (connsToSave.length) syncManager.queueConnections(connsToSave);
}

export const useBoardlyStore = create<BoardlyState>((set, get) => ({
  initialized: false,
  initError: null,
  saving: false,

  boards: {},
  cards: {},
  connections: {},

  currentBoardId: null,
  settings: DEFAULT_SETTINGS,

  selectedCardIds: [],
  selectedConnectionIds: [],
  editingCardId: null,
  activeTool: 'select',
  hoveredColumnId: null,
  hoveredBoardCardId: null,
  trashDragOver: false,

  searchOpen: false,
  settingsOpen: false,
  trashOpen: false,
  exportOpen: false,
  toasts: [],

  past: [],
  future: [],

  init: async () => {
    if (get().initialized) return;
    set({ initError: null });
    try {
    await storageAdapter.init();
    if (isDatabaseMode()) {
      await migrateLocalDataIfRemoteEmpty(storageAdapter);
    }
    syncManager = new SyncManager(storageAdapter, 260, (saving) => set({ saving }));

    window.addEventListener('beforeunload', () => {
      void syncManager?.flush();
    });

    const [boardList, cardList, connList, savedSettings, lastBoardId] = await Promise.all([
      storageAdapter.listBoards(true),
      storageAdapter.listCards(undefined, true),
      storageAdapter.listConnections(undefined, true),
      storageAdapter.getSetting<BoardSettings>('settings'),
      storageAdapter.getSetting<string | null>('lastBoardId'),
    ]);

    const boards: Record<string, Board> = {};
    const cards: Record<string, Card> = {};
    const connections: Record<string, Connection> = {};

    let initialBoardId: string | null = null;

    if (boardList.length === 0) {
      const seed = buildSeedData();
      for (const b of seed.boards) boards[b.id] = b;
      for (const c of seed.cards) cards[c.id] = c;
      for (const conn of seed.connections) connections[conn.id] = conn;
      initialBoardId = seed.initialBoardId;
      await Promise.all([
        storageAdapter.upsertBoards(seed.boards),
        storageAdapter.upsertCards(seed.cards),
        storageAdapter.upsertConnections(seed.connections),
        storageAdapter.setSetting('lastBoardId', initialBoardId),
      ]);
    } else {
      for (const b of boardList) boards[b.id] = b;
      for (const c of cardList) cards[c.id] = c;
      for (const conn of connList) connections[conn.id] = conn;

      const route = typeof window !== 'undefined' ? parsePath() : { kind: 'home' as const };
      if (route.kind === 'board' && boards[route.id] && boards[route.id].deletedAt == null) {
        initialBoardId = route.id;
      } else {
        initialBoardId = null;
      }
    }

    const settings = { ...DEFAULT_SETTINGS, ...(savedSettings ?? {}) };
    settings.fontId = getAppFont(settings.fontId).id;
    applyAppFont(settings.fontId);
    set({
      initialized: true,
      initError: null,
      boards,
      cards,
      connections,
      settings,
      currentBoardId: initialBoardId,
    });
    } catch (err) {
      console.error('mono/board workspace init failed:', err);
      set({
        initialized: false,
        initError: err instanceof Error ? err.message : 'Could not open the workspace.',
      });
    }
  },

  flushSave: async () => {
    await syncManager?.flush();
  },

  openBoard: (boardId) => {
    set({
      currentBoardId: boardId,
      selectedCardIds: [],
      selectedConnectionIds: [],
      editingCardId: null,
      activeTool: 'select',
    });
    void storageAdapter.setSetting('lastBoardId', boardId);
  },

  getBreadcrumbs: (boardId) => {
    const { boards } = get();
    const chain: Board[] = [];
    const seen = new Set<string>();
    let cursor = boardId ? boards[boardId] : undefined;
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      chain.unshift(cursor);
      cursor = cursor.parentBoardId ? boards[cursor.parentBoardId] : undefined;
    }
    return chain;
  },

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    if (patch.fontId) {
      next.fontId = getAppFont(patch.fontId).id;
      applyAppFont(next.fontId);
    }
    set({ settings: next });
    void storageAdapter.setSetting('settings', next);
  },

  recordHistory: () => {
    const snap = cloneSnapshot(get());
    set((s) => ({
      past: [...s.past.slice(-(MAX_HISTORY - 1)), snap],
      future: [],
    }));
  },

  undo: () => {
    const { past, boards, cards, connections, future } = get();
    if (past.length === 0) return;
    const current: HistorySnapshot = { boards, cards, connections };
    const previous = past[past.length - 1];
    set({
      boards: previous.boards,
      cards: previous.cards,
      connections: previous.connections,
      past: past.slice(0, -1),
      future: [current, ...future].slice(0, MAX_HISTORY),
      selectedCardIds: [],
      selectedConnectionIds: [],
      editingCardId: null,
    });
    queueSnapshotDiff(current, previous);
  },

  redo: () => {
    const { future, boards, cards, connections, past } = get();
    if (future.length === 0) return;
    const current: HistorySnapshot = { boards, cards, connections };
    const next = future[0];
    set({
      boards: next.boards,
      cards: next.cards,
      connections: next.connections,
      past: [...past, current].slice(-MAX_HISTORY),
      future: future.slice(1),
      selectedCardIds: [],
      selectedConnectionIds: [],
      editingCardId: null,
    });
    queueSnapshotDiff(current, next);
  },

  createBoard: (title, parentBoardId = null, color) => {
    get().recordHistory();
    const now = Date.now();
    const board: Board = {
      id: nanoid(12),
      parentBoardId,
      title: title.trim() || 'Untitled Board',
      color,
      viewport: { x: 100, y: 80, zoom: 1 },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    set((s) => ({ boards: { ...s.boards, [board.id]: board } }));
    syncManager?.queueBoard(board);
    return board;
  },

  createBoardCard: (boardId, x, y, title = 'New Board') => {
    get().recordHistory();
    const now = Date.now();
    const newBoard: Board = {
      id: nanoid(12),
      parentBoardId: boardId,
      title,
      viewport: { x: 100, y: 80, zoom: 1 },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    const z = maxZIndex(get().cards, boardId) + 1;
    const card = createCard(boardId, 'board', x, y, z, {
      title,
      extra: { targetBoardId: newBoard.id, title },
    });
    set((s) => ({
      boards: { ...s.boards, [newBoard.id]: newBoard },
      cards: { ...s.cards, [card.id]: card },
      selectedCardIds: [card.id],
    }));
    syncManager?.queueBoard(newBoard);
    syncManager?.queueCard(card);
    return { board: newBoard, card };
  },

  updateBoard: (id, patch, skipHistory = false) => {
    const existing = get().boards[id];
    if (!existing) return;
    if (!skipHistory) get().recordHistory();
    const updated: Board = { ...existing, ...patch, updatedAt: Date.now() };
    const cardUpdates: Card[] = [];
    const nextCards = { ...get().cards };

    // Keep referencing board tile titles synced when board title changes
    if (patch.title !== undefined && patch.title !== existing.title) {
      for (const c of Object.values(nextCards)) {
        if (c.type === 'board' && (c.content as BoardCardContent).targetBoardId === id) {
          const uc = { ...c, title: patch.title, updatedAt: Date.now() };
          nextCards[c.id] = uc;
          cardUpdates.push(uc);
        }
      }
    }

    set((s) => ({
      boards: { ...s.boards, [id]: updated },
      cards: cardUpdates.length ? nextCards : s.cards,
    }));
    syncManager?.queueBoard(updated);
    if (cardUpdates.length) syncManager?.queueCards(cardUpdates);
  },

  updateBoardViewport: (id, viewport) => {
    const existing = get().boards[id];
    if (!existing) return;
    const updated: Board = { ...existing, viewport };
    set((s) => ({ boards: { ...s.boards, [id]: updated } }));
    syncManager?.queueBoard(updated);
  },

  deleteBoardCascade: (boardId) => {
    const { boards, cards, connections, currentBoardId } = get();
    const target = boards[boardId];
    if (!target) return;
    get().recordHistory();
    const ts = Date.now();
    const boardIds = new Set(getDescendantBoardIds(boardId, boards));

    const nextBoards = { ...boards };
    const nextCards = { ...cards };
    const nextConns = { ...connections };
    const dirtyBoards: Board[] = [];
    const dirtyCards: Card[] = [];
    const dirtyConns: Connection[] = [];

    for (const id of boardIds) {
      const b = nextBoards[id];
      if (b && b.deletedAt == null) {
        nextBoards[id] = { ...b, deletedAt: ts, updatedAt: ts };
        dirtyBoards.push(nextBoards[id]);
      }
    }
    for (const c of Object.values(nextCards)) {
      const isRefCard = c.type === 'board' && boardIds.has((c.content as BoardCardContent).targetBoardId);
      if ((boardIds.has(c.boardId) || isRefCard) && c.deletedAt == null) {
        nextCards[c.id] = { ...c, deletedAt: ts, updatedAt: ts };
        dirtyCards.push(nextCards[c.id]);
      }
    }
    for (const conn of Object.values(nextConns)) {
      if (boardIds.has(conn.boardId) && conn.deletedAt == null) {
        nextConns[conn.id] = { ...conn, deletedAt: ts, updatedAt: ts };
        dirtyConns.push(nextConns[conn.id]);
      }
    }

    const nextCurrent = currentBoardId && boardIds.has(currentBoardId) ? target.parentBoardId : currentBoardId;
    set({
      boards: nextBoards,
      cards: nextCards,
      connections: nextConns,
      currentBoardId: nextCurrent,
      selectedCardIds: [],
      selectedConnectionIds: [],
    });
    syncManager?.queueBoards(dirtyBoards);
    syncManager?.queueCards(dirtyCards);
    syncManager?.queueConnections(dirtyConns);
    get().toast(`Moved "${target.title}" to Trash`, 'info');
  },

  restoreBoardCascade: (boardId) => {
    const { boards, cards, connections } = get();
    const target = boards[boardId];
    if (!target || target.deletedAt == null) return;
    get().recordHistory();
    const boardIds = new Set(getDescendantBoardIds(boardId, boards));

    const nextBoards = { ...boards };
    const nextCards = { ...cards };
    const nextConns = { ...connections };
    const dirtyBoards: Board[] = [];
    const dirtyCards: Card[] = [];
    const dirtyConns: Connection[] = [];
    const now = Date.now();

    for (const id of boardIds) {
      const b = nextBoards[id];
      if (b) {
        // If parent is still deleted, promote restored board to root
        const parentDeleted = b.id === boardId && b.parentBoardId && nextBoards[b.parentBoardId]?.deletedAt != null;
        nextBoards[id] = {
          ...b,
          parentBoardId: parentDeleted ? null : b.parentBoardId,
          deletedAt: null,
          updatedAt: now,
        };
        dirtyBoards.push(nextBoards[id]);
      }
    }
    for (const c of Object.values(nextCards)) {
      const isRefCard = c.type === 'board' && boardIds.has((c.content as BoardCardContent).targetBoardId);
      if (boardIds.has(c.boardId) || isRefCard) {
        nextCards[c.id] = { ...c, deletedAt: null, updatedAt: now };
        dirtyCards.push(nextCards[c.id]);
      }
    }
    for (const conn of Object.values(nextConns)) {
      if (boardIds.has(conn.boardId)) {
        nextConns[conn.id] = { ...conn, deletedAt: null, updatedAt: now };
        dirtyConns.push(nextConns[conn.id]);
      }
    }

    set({ boards: nextBoards, cards: nextCards, connections: nextConns });
    syncManager?.queueBoards(dirtyBoards);
    syncManager?.queueCards(dirtyCards);
    syncManager?.queueConnections(dirtyConns);
    get().toast(`Restored "${target.title}"`, 'success');
  },

  purgeBoardCascade: async (boardId) => {
    const { boards, cards, connections } = get();
    const boardIds = getDescendantBoardIds(boardId, boards);
    const boardIdSet = new Set(boardIds);

    const cardIdsToDelete: string[] = [];
    const assetIdsToCheck = new Set<string>();
    for (const c of Object.values(cards)) {
      const isRefCard = c.type === 'board' && boardIdSet.has((c.content as BoardCardContent).targetBoardId);
      if (boardIdSet.has(c.boardId) || isRefCard) {
        cardIdsToDelete.push(c.id);
        if ((c.type === 'image' || c.type === 'file') && 'assetId' in c.content) {
          assetIdsToCheck.add(c.content.assetId);
        }
      }
    }
    const connIdsToDelete = Object.values(connections)
      .filter((conn) => boardIdSet.has(conn.boardId))
      .map((conn) => conn.id);

    const nextBoards = { ...boards };
    const nextCards = { ...cards };
    const nextConns = { ...connections };
    for (const id of boardIds) delete nextBoards[id];
    for (const id of cardIdsToDelete) delete nextCards[id];
    for (const id of connIdsToDelete) delete nextConns[id];

    // Determine unreferenced assets to purge
    const stillUsedAssets = new Set<string>();
    for (const c of Object.values(nextCards)) {
      if ((c.type === 'image' || c.type === 'file') && 'assetId' in c.content) {
        stillUsedAssets.add(c.content.assetId);
      }
    }
    const assetsToDelete = Array.from(assetIdsToCheck).filter((id) => !stillUsedAssets.has(id));
    for (const aid of assetsToDelete) revokeAssetUrl(aid);

    set({ boards: nextBoards, cards: nextCards, connections: nextConns });
    await Promise.all([
      storageAdapter.deleteBoardsPermanently(boardIds),
      storageAdapter.deleteCardsPermanently(cardIdsToDelete),
      storageAdapter.deleteConnectionsPermanently(connIdsToDelete),
      storageAdapter.deleteAssets(assetsToDelete),
    ]);
  },

  addCard: (boardId, type, x, y, overrides) => {
    get().recordHistory();
    const z = maxZIndex(get().cards, boardId) + 1;
    const card = createCard(boardId, type, x, y, z, overrides);
    set((s) => ({
      cards: { ...s.cards, [card.id]: card },
      selectedCardIds: [card.id],
      selectedConnectionIds: [],
    }));
    syncManager?.queueCard(card);
    return card;
  },

  updateCard: (id, patch, skipHistory = false) => {
    const existing = get().cards[id];
    if (!existing) return;
    if (!skipHistory) get().recordHistory();
    const updated = { ...existing, ...patch, updatedAt: Date.now() } as Card;
    const dirtyBoards: Board[] = [];
    let nextBoards = get().boards;

    // Sync board title when its preview card title changes
    if (existing.type === 'board' && patch.title !== undefined && patch.title !== existing.title) {
      const targetBoardId = (existing.content as BoardCardContent).targetBoardId;
      const targetBoard = nextBoards[targetBoardId];
      if (targetBoard) {
        const ub = { ...targetBoard, title: patch.title, updatedAt: Date.now() };
        nextBoards = { ...nextBoards, [targetBoardId]: ub };
        dirtyBoards.push(ub);
      }
    }

    set((s) => ({
      cards: { ...s.cards, [id]: updated },
      boards: dirtyBoards.length ? nextBoards : s.boards,
    }));
    syncManager?.queueCard(updated);
    if (dirtyBoards.length) syncManager?.queueBoards(dirtyBoards);
  },

  moveCards: (moves) => {
    if (moves.length === 0) return;
    const now = Date.now();
    const nextCards = { ...get().cards };
    const dirty: Card[] = [];
    for (const m of moves) {
      const c = nextCards[m.id];
      if (!c) continue;
      if (c.x === m.x && c.y === m.y) continue;
      const updated = { ...c, x: m.x, y: m.y, updatedAt: now };
      nextCards[m.id] = updated;
      dirty.push(updated);
    }
    if (dirty.length === 0) return;
    set({ cards: nextCards });
    syncManager?.queueCards(dirty);
  },

  bringToFront: (ids) => {
    if (ids.length === 0) return;
    const { cards } = get();
    get().recordHistory();
    const nextCards = { ...cards };
    const dirty: Card[] = [];
    for (const id of ids) {
      const c = nextCards[id];
      if (!c) continue;
      const z = maxZIndex(nextCards, c.boardId) + 1;
      nextCards[id] = { ...c, zIndex: z, updatedAt: Date.now() };
      dirty.push(nextCards[id]);
    }
    set({ cards: nextCards });
    syncManager?.queueCards(dirty);
  },

  sendToBack: (ids) => {
    if (ids.length === 0) return;
    const { cards } = get();
    get().recordHistory();
    const nextCards = { ...cards };
    const dirty: Card[] = [];
    for (const id of ids) {
      const c = nextCards[id];
      if (!c) continue;
      const z = minZIndex(nextCards, c.boardId) - 1;
      nextCards[id] = { ...c, zIndex: z, updatedAt: Date.now() };
      dirty.push(nextCards[id]);
    }
    set({ cards: nextCards });
    syncManager?.queueCards(dirty);
  },

  duplicateCards: (ids) => {
    if (ids.length === 0) return [];
    const { cards, boards } = get();
    get().recordHistory();
    const now = Date.now();
    const nextCards = { ...cards };
    const nextBoards = { ...boards };
    const dirtyCards: Card[] = [];
    const dirtyBoards: Board[] = [];
    const created: Card[] = [];

    for (const id of ids) {
      const src = cards[id];
      if (!src || src.deletedAt != null) continue;
      const z = maxZIndex(nextCards, src.boardId) + 1;
      const newId = nanoid(12);
      const clone: Card = {
        ...structuredClone(src),
        id: newId,
        x: src.parentColumnId ? src.x : src.x + 28,
        y: src.parentColumnId ? src.y : src.y + 28,
        columnOrder: src.parentColumnId ? (src.columnOrder ?? 0) + 0.5 : undefined,
        zIndex: z,
        createdAt: now,
        updatedAt: now,
      };

      // If duplicating a board card, create a fresh empty sub-board copy
      if (src.type === 'board') {
        const srcBoard = boards[(src.content as BoardCardContent).targetBoardId];
        const newBoard: Board = {
          id: nanoid(12),
          parentBoardId: src.boardId,
          title: `${srcBoard?.title ?? src.title ?? 'Board'} (copy)`,
          viewport: { x: 100, y: 80, zoom: 1 },
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        clone.title = newBoard.title;
        clone.content = { targetBoardId: newBoard.id };
        nextBoards[newBoard.id] = newBoard;
        dirtyBoards.push(newBoard);
      }

      nextCards[newId] = clone;
      dirtyCards.push(clone);
      created.push(clone);

      // If duplicating a column, duplicate its child cards too
      if (src.type === 'column') {
        const children = Object.values(cards).filter(
          (ch) => ch.parentColumnId === src.id && ch.deletedAt == null
        );
        for (const ch of children) {
          const chId = nanoid(12);
          const chClone: Card = {
            ...structuredClone(ch),
            id: chId,
            parentColumnId: newId,
            createdAt: now,
            updatedAt: now,
          };
          nextCards[chId] = chClone;
          dirtyCards.push(chClone);
        }
      }
    }

    set({
      cards: nextCards,
      boards: nextBoards,
      selectedCardIds: created.map((c) => c.id),
    });
    syncManager?.queueCards(dirtyCards);
    if (dirtyBoards.length) syncManager?.queueBoards(dirtyBoards);
    return created;
  },

  deleteCards: (ids) => {
    if (ids.length === 0) return;
    const { cards, boards } = get();

    // Separate board cards so we cascade them properly
    const boardCardIds: string[] = [];
    const regularIds: string[] = [];
    for (const id of ids) {
      const c = cards[id];
      if (!c || c.deletedAt != null) continue;
      if (c.type === 'board') boardCardIds.push(id);
      else regularIds.push(id);
    }

    if (regularIds.length > 0) {
      get().recordHistory();
      const ts = Date.now();
      const nextCards = { ...get().cards };
      const dirty: Card[] = [];

      for (const id of regularIds) {
        const c = nextCards[id];
        if (!c) continue;
        nextCards[id] = { ...c, deletedAt: ts, updatedAt: ts };
        dirty.push(nextCards[id]);
        // Soft-delete children of a deleted column
        if (c.type === 'column') {
          for (const ch of Object.values(nextCards)) {
            if (ch.parentColumnId === c.id && ch.deletedAt == null) {
              nextCards[ch.id] = { ...ch, deletedAt: ts, updatedAt: ts };
              dirty.push(nextCards[ch.id]);
            }
          }
        }
      }

      set({ cards: nextCards, selectedCardIds: [], editingCardId: null });
      syncManager?.queueCards(dirty);
      get().toast(
        regularIds.length === 1 ? 'Card moved to Trash' : `${regularIds.length} cards moved to Trash`,
        'info'
      );
    }

    for (const bcId of boardCardIds) {
      const c = get().cards[bcId];
      if (c && boards[(c.content as BoardCardContent).targetBoardId]) {
        get().deleteBoardCascade((c.content as BoardCardContent).targetBoardId);
      }
    }
  },

  restoreCards: (ids) => {
    if (ids.length === 0) return;
    get().recordHistory();
    const now = Date.now();
    const nextCards = { ...get().cards };
    const dirty: Card[] = [];

    for (const id of ids) {
      const c = nextCards[id];
      if (!c) continue;
      // If parent column is missing/deleted, detach to canvas
      const colMissing = c.parentColumnId && (!nextCards[c.parentColumnId] || nextCards[c.parentColumnId].deletedAt != null);
      nextCards[id] = {
        ...c,
        parentColumnId: colMissing ? null : c.parentColumnId,
        deletedAt: null,
        updatedAt: now,
      };
      dirty.push(nextCards[id]);

      if (c.type === 'column') {
        for (const ch of Object.values(nextCards)) {
          if (ch.parentColumnId === c.id && ch.deletedAt != null) {
            nextCards[ch.id] = { ...ch, deletedAt: null, updatedAt: now };
            dirty.push(nextCards[ch.id]);
          }
        }
      }
    }
    set({ cards: nextCards });
    syncManager?.queueCards(dirty);
    get().toast(ids.length === 1 ? 'Card restored' : `${ids.length} cards restored`, 'success');
  },

  purgeCards: async (ids) => {
    if (ids.length === 0) return;
    const { cards } = get();
    const toRemove = new Set<string>(ids);
    const assetIds = new Set<string>();

    for (const id of ids) {
      const c = cards[id];
      if (!c) continue;
      if (c.type === 'column') {
        for (const ch of Object.values(cards)) {
          if (ch.parentColumnId === c.id) toRemove.add(ch.id);
        }
      }
    }
    for (const id of toRemove) {
      const c = cards[id];
      if (c && (c.type === 'image' || c.type === 'file') && 'assetId' in c.content) {
        assetIds.add(c.content.assetId);
      }
    }

    const nextCards = { ...cards };
    for (const id of toRemove) delete nextCards[id];

    const used = new Set<string>();
    for (const c of Object.values(nextCards)) {
      if ((c.type === 'image' || c.type === 'file') && 'assetId' in c.content) used.add(c.content.assetId);
    }
    const orphanAssets = Array.from(assetIds).filter((aid) => !used.has(aid));
    for (const aid of orphanAssets) revokeAssetUrl(aid);

    set({ cards: nextCards });
    await Promise.all([
      storageAdapter.deleteCardsPermanently(Array.from(toRemove)),
      storageAdapter.deleteAssets(orphanAssets),
    ]);
  },

  attachCardToColumn: (cardId, columnId, order) => {
    const { cards } = get();
    const card = cards[cardId];
    const column = cards[columnId];
    if (!card || !column || column.type !== 'column' || card.id === column.id) return;
    if (card.type === 'column') return; // Prevent nested columns
    get().recordHistory();

    const siblings = Object.values(cards)
      .filter((c) => c.parentColumnId === columnId && c.id !== cardId && c.deletedAt == null)
      .sort((a, b) => (a.columnOrder ?? 0) - (b.columnOrder ?? 0));

    const insertAt = order !== undefined ? Math.max(0, Math.min(order, siblings.length)) : siblings.length;
    const now = Date.now();
    const updated: Card = {
      ...card,
      boardId: column.boardId,
      parentColumnId: columnId,
      columnOrder: insertAt,
      updatedAt: now,
    };
    const ordered = [...siblings];
    ordered.splice(insertAt, 0, updated);

    const nextCards = { ...cards };
    const dirty: Card[] = [];
    ordered.forEach((c, idx) => {
      const normalized = { ...c, columnOrder: idx, updatedAt: now };
      nextCards[c.id] = normalized;
      dirty.push(normalized);
    });
    set({ cards: nextCards, selectedCardIds: [cardId] });
    syncManager?.queueCards(dirty);
  },

  detachCardFromColumn: (cardId, x, y) => {
    const card = get().cards[cardId];
    if (!card || !card.parentColumnId) return;
    get().recordHistory();
    const z = maxZIndex(get().cards, card.boardId) + 1;
    const updated: Card = {
      ...card,
      parentColumnId: null,
      columnOrder: undefined,
      x,
      y,
      zIndex: z,
      updatedAt: Date.now(),
    };
    set((s) => ({ cards: { ...s.cards, [cardId]: updated }, selectedCardIds: [cardId] }));
    syncManager?.queueCard(updated);
  },

  reorderColumnCard: (columnId, cardId, newIndex) => {
    const { cards } = get();
    const siblings = Object.values(cards)
      .filter((c) => c.parentColumnId === columnId && c.deletedAt == null)
      .sort((a, b) => (a.columnOrder ?? 0) - (b.columnOrder ?? 0));
    const oldIdx = siblings.findIndex((c) => c.id === cardId);
    if (oldIdx === -1 || oldIdx === newIndex) return;
    get().recordHistory();

    const [moved] = siblings.splice(oldIdx, 1);
    siblings.splice(Math.max(0, Math.min(newIndex, siblings.length)), 0, moved);

    const nextCards = { ...cards };
    const dirty: Card[] = [];
    const now = Date.now();
    siblings.forEach((c, idx) => {
      const updated = { ...c, columnOrder: idx, updatedAt: now };
      nextCards[c.id] = updated;
      dirty.push(updated);
    });
    set({ cards: nextCards });
    syncManager?.queueCards(dirty);
  },

  moveCardToBoard: (cardId, targetBoardId) => {
    const { cards, boards } = get();
    const card = cards[cardId];
    const targetBoard = boards[targetBoardId];
    if (!card || !targetBoard || card.boardId === targetBoardId) return;
    if (card.type === 'board' && (card.content as BoardCardContent).targetBoardId === targetBoardId) return;

    get().recordHistory();
    const now = Date.now();
    const z = maxZIndex(cards, targetBoardId) + 1;
    const nextCards = { ...cards };
    const nextBoards = { ...boards };
    const dirtyCards: Card[] = [];
    const dirtyBoards: Board[] = [];

    const updated: Card = {
      ...card,
      boardId: targetBoardId,
      parentColumnId: null,
      columnOrder: undefined,
      x: 80 + Math.random() * 80,
      y: 80 + Math.random() * 80,
      zIndex: z,
      updatedAt: now,
    };
    nextCards[cardId] = updated;
    dirtyCards.push(updated);

    // Move column's children with it
    if (card.type === 'column') {
      for (const ch of Object.values(nextCards)) {
        if (ch.parentColumnId === card.id) {
          const uc = { ...ch, boardId: targetBoardId, updatedAt: now };
          nextCards[ch.id] = uc;
          dirtyCards.push(uc);
        }
      }
    }

    // Update parentBoardId if moving a board card
    if (card.type === 'board') {
      const childBoardId = (card.content as BoardCardContent).targetBoardId;
      if (nextBoards[childBoardId]) {
        const ub = { ...nextBoards[childBoardId], parentBoardId: targetBoardId, updatedAt: now };
        nextBoards[childBoardId] = ub;
        dirtyBoards.push(ub);
      }
    }

    set({ cards: nextCards, boards: nextBoards, selectedCardIds: [] });
    syncManager?.queueCards(dirtyCards);
    if (dirtyBoards.length) syncManager?.queueBoards(dirtyBoards);
    get().toast(`Moved into "${targetBoard.title}"`, 'success');
  },

  addConnection: (boardId, from, to, color) => {
    get().recordHistory();
    const conn = createConnection(boardId, from, to, color ?? (get().settings.theme === 'dark' ? '#a3a3a3' : '#525252'));
    set((s) => ({
      connections: { ...s.connections, [conn.id]: conn },
      selectedConnectionIds: [conn.id],
      selectedCardIds: [],
    }));
    syncManager?.queueConnection(conn);
    return conn;
  },

  updateConnection: (id, patch, skipHistory = false) => {
    const existing = get().connections[id];
    if (!existing) return;
    if (!skipHistory) get().recordHistory();
    const updated: Connection = { ...existing, ...patch, updatedAt: Date.now() };
    set((s) => ({ connections: { ...s.connections, [id]: updated } }));
    syncManager?.queueConnection(updated);
  },

  updateConnectionStyle: (id, stylePatch) => {
    const existing = get().connections[id];
    if (!existing) return;
    get().recordHistory();
    const updated: Connection = {
      ...existing,
      style: { ...existing.style, ...stylePatch },
      updatedAt: Date.now(),
    };
    set((s) => ({ connections: { ...s.connections, [id]: updated } }));
    syncManager?.queueConnection(updated);
  },

  deleteConnections: (ids) => {
    if (ids.length === 0) return;
    get().recordHistory();
    const ts = Date.now();
    const next = { ...get().connections };
    const dirty: Connection[] = [];
    for (const id of ids) {
      if (next[id]) {
        next[id] = { ...next[id], deletedAt: ts, updatedAt: ts };
        dirty.push(next[id]);
      }
    }
    set({ connections: next, selectedConnectionIds: [] });
    syncManager?.queueConnections(dirty);
  },

  restoreConnections: (ids) => {
    if (ids.length === 0) return;
    get().recordHistory();
    const now = Date.now();
    const next = { ...get().connections };
    const dirty: Connection[] = [];
    for (const id of ids) {
      if (next[id]) {
        next[id] = { ...next[id], deletedAt: null, updatedAt: now };
        dirty.push(next[id]);
      }
    }
    set({ connections: next });
    syncManager?.queueConnections(dirty);
  },

  purgeConnections: async (ids) => {
    if (ids.length === 0) return;
    const next = { ...get().connections };
    for (const id of ids) delete next[id];
    set({ connections: next });
    await storageAdapter.deleteConnectionsPermanently(ids);
  },

  emptyTrash: async () => {
    const { boards, cards, connections } = get();
    const delBoards = Object.values(boards).filter((b) => b.deletedAt != null).map((b) => b.id);
    const delCards = Object.values(cards).filter((c) => c.deletedAt != null).map((c) => c.id);
    const delConns = Object.values(connections).filter((c) => c.deletedAt != null).map((c) => c.id);

    const nextBoards = { ...boards };
    const nextCards = { ...cards };
    const nextConns = { ...connections };
    const assetIds = new Set<string>();

    for (const id of delBoards) delete nextBoards[id];
    for (const id of delCards) {
      const c = nextCards[id];
      if (c && (c.type === 'image' || c.type === 'file') && 'assetId' in c.content) {
        assetIds.add(c.content.assetId);
      }
      delete nextCards[id];
    }
    for (const id of delConns) delete nextConns[id];

    const used = new Set<string>();
    for (const c of Object.values(nextCards)) {
      if ((c.type === 'image' || c.type === 'file') && 'assetId' in c.content) used.add(c.content.assetId);
    }
    const orphanAssets = Array.from(assetIds).filter((aid) => !used.has(aid));
    for (const aid of orphanAssets) revokeAssetUrl(aid);

    set({ boards: nextBoards, cards: nextCards, connections: nextConns });
    await Promise.all([
      storageAdapter.deleteBoardsPermanently(delBoards),
      storageAdapter.deleteCardsPermanently(delCards),
      storageAdapter.deleteConnectionsPermanently(delConns),
      storageAdapter.deleteAssets(orphanAssets),
    ]);
    get().toast('Trash emptied', 'success');
  },

  setSelection: (cardIds, connectionIds = []) =>
    set({ selectedCardIds: cardIds, selectedConnectionIds: connectionIds }),

  toggleCardSelection: (cardId) =>
    set((s) => ({
      selectedCardIds: s.selectedCardIds.includes(cardId)
        ? s.selectedCardIds.filter((id) => id !== cardId)
        : [...s.selectedCardIds, cardId],
      selectedConnectionIds: [],
    })),

  clearSelection: () => set({ selectedCardIds: [], selectedConnectionIds: [], editingCardId: null }),

  selectAllOnBoard: (boardId) => {
    const ids = Object.values(get().cards)
      .filter((c) => c.boardId === boardId && c.deletedAt == null && !c.parentColumnId)
      .map((c) => c.id);
    set({ selectedCardIds: ids, selectedConnectionIds: [] });
  },

  setEditingCardId: (id) => set({ editingCardId: id }),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setHoveredColumnId: (id) => set({ hoveredColumnId: id }),
  setHoveredBoardCardId: (id) => set({ hoveredBoardCardId: id }),
  setTrashDragOver: (over) => set({ trashDragOver: over }),

  setSearchOpen: (open) => set({ searchOpen: open }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setTrashOpen: (open) => set({ trashOpen: open }),
  setExportOpen: (open) => set({ exportOpen: open }),

  toast: (message, tone = 'info') => {
    const id = nanoid(6);
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    window.setTimeout(() => get().dismissToast(id), 3200);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  importSnapshot: async (snapshot) => {
    await storageAdapter.importSnapshot(snapshot);
    const [boardList, cardList, connList] = await Promise.all([
      storageAdapter.listBoards(true),
      storageAdapter.listCards(undefined, true),
      storageAdapter.listConnections(undefined, true),
    ]);
    const boards: Record<string, Board> = {};
    const cards: Record<string, Card> = {};
    const connections: Record<string, Connection> = {};
    for (const b of boardList) boards[b.id] = b;
    for (const c of cardList) cards[c.id] = c;
    for (const conn of connList) connections[conn.id] = conn;
    set({ boards, cards, connections, past: [], future: [] });
    if (snapshot.rootBoardId && boards[snapshot.rootBoardId]) {
      get().openBoard(snapshot.rootBoardId);
    }
    get().toast(`Imported ${snapshot.boards.length} board(s) & ${snapshot.cards.length} card(s)`, 'success');
  },

  importMarkdownBoard: async (markdown, filename) => {
    const plan = parseMarkdownImport(markdown, filename);
    if (plan.cards.length === 0) {
      plan.cards.push({
        type: 'note',
        title: 'Imported markdown',
        width: 320,
        height: 220,
        content: { doc: { type: 'doc', content: [{ type: 'paragraph', content: markdown.trim() ? [{ type: 'text', text: markdown.trim() }] : undefined }] } },
      });
    }

    get().recordHistory();
    const now = Date.now();
    const board: Board = {
      id: nanoid(12),
      parentBoardId: null,
      title: plan.title,
      color: '#18181b',
      viewport: { x: 72, y: 48, zoom: 0.85 },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const cards = layoutMarkdownCards(board.id, plan);
    const imageCards = cards.filter((card) => card.type === 'image');
    await Promise.all(
      imageCards.map(async (card) => {
        const content = card.content as ImageContent;
        const remote = content.src;
        if (!remote) return;
        try {
          const ctrl = new AbortController();
          const timer = window.setTimeout(() => ctrl.abort(), 6500);
          const res = await fetch(remote, { signal: ctrl.signal, mode: 'cors' });
          window.clearTimeout(timer);
          if (!res.ok) return;
          const blob = await res.blob();
          if (!blob.size) return;
          const assetId = nanoid(12);
          await storageAdapter.putAsset({
            id: assetId,
            blob,
            mimeType: blob.type || content.mimeType || 'image/jpeg',
            name: content.name,
            size: blob.size,
            createdAt: Date.now(),
          });
          card.content = { ...content, assetId, size: blob.size, mimeType: blob.type || content.mimeType };
        } catch {
          // Keep the remote URL so the image still appears on the board.
        }
      })
    );

    const nextCards = { ...get().cards };
    for (const card of cards) nextCards[card.id] = card;
    set((s) => ({
      boards: { ...s.boards, [board.id]: board },
      cards: nextCards,
      selectedCardIds: [],
      selectedConnectionIds: [],
      editingCardId: null,
    }));
    syncManager?.queueBoard(board);
    syncManager?.queueCards(cards);
    get().openBoard(board.id);
    get().toast(`Imported “${board.title}” with ${cards.length} item(s)`, 'success');
    return board.id;
  },

  importBoardFile: async (file) => {
    const text = await file.text();
    const kind = detectImportKind(file, text);
    if (kind === 'json') {
      await get().importSnapshot(parseJsonSnapshot(text));
      return;
    }
    await get().importMarkdownBoard(text, file.name);
  },
}));
