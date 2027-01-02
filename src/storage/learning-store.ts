import type { RecallCard } from '../learning/fsrs-engine';
import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';

const RECALL_CARDS_KEY = 'd2l_fsrs_recall_cards_v1';
const CHAPTER_PROGRESS_KEY = 'd2l_chapter_progress_v1';
const MARGIN_NOTES_KEY = 'd2l_margin_notes_v1';
const PINNED_VISUALS_KEY = 'd2l_pinned_visuals_v1';

export interface ChapterProgressEntry {
  urlPath: string;
  pageTitle: string;
  exploredCount: number;
  predictionsCorrect: number;
  solvedExercises: string[];
  scratchpads: Record<string, string>;
  updatedAt: number;
}

export interface MarginNote {
  id: string;
  urlPath: string;
  sectionId?: string;
  quoteText: string;
  noteText: string;
  createdAt: number;
}

export interface PinnedVisualRecord {
  id: string;
  urlPath: string;
  sectionId?: string;
  selection: SelectionBundle;
  spec: VisualSpec;
  paramValues: Record<string, number>;
  createdAt: number;
}

const memStore = new Map<string, unknown>();

function hasChromeLocal(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function readKey<T>(key: string, fallback: T): Promise<T> {
  if (hasChromeLocal()) {
    const res = await chrome.storage.local.get(key);
    return (res[key] as T | undefined) ?? fallback;
  }
  return (memStore.get(key) as T | undefined) ?? fallback;
}

async function writeKey<T>(key: string, value: T): Promise<void> {
  if (hasChromeLocal()) {
    await chrome.storage.local.set({ [key]: value });
  } else {
    memStore.set(key, value);
  }
}

export function normalizeUrlPath(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return u.pathname.replace(/\/+$/, '') || '/';
  } catch {
    return rawUrl.split('#')[0].split('?')[0];
  }
}

// ---------- FSRS Recall Deck ----------
export async function listRecallCards(): Promise<RecallCard[]> {
  return readKey<RecallCard[]>(RECALL_CARDS_KEY, []);
}

export async function upsertRecallCards(newCards: RecallCard[]): Promise<RecallCard[]> {
  const existing = await listRecallCards();
  const byId = new Map(existing.map((c) => [c.id, c]));
  for (const c of newCards) {
    byId.set(c.id, c);
  }
  const next = Array.from(byId.values()).slice(0, 400);
  await writeKey(RECALL_CARDS_KEY, next);
  return next;
}

export async function deleteRecallCardsForNote(noteId: string): Promise<RecallCard[]> {
  const existing = await listRecallCards();
  const next = existing.filter((c) => c.noteId !== noteId);
  await writeKey(RECALL_CARDS_KEY, next);
  return next;
}

// ---------- Chapter Mastery & Exercises Progress ----------
export async function getAllChapterProgress(): Promise<Record<string, ChapterProgressEntry>> {
  return readKey<Record<string, ChapterProgressEntry>>(CHAPTER_PROGRESS_KEY, {});
}

export async function updateChapterProgress(
  rawUrl: string,
  pageTitle: string,
  updater: (cur: ChapterProgressEntry) => ChapterProgressEntry,
): Promise<ChapterProgressEntry> {
  const urlPath = normalizeUrlPath(rawUrl);
  const all = await getAllChapterProgress();
  const cur: ChapterProgressEntry = all[urlPath] ?? {
    urlPath,
    pageTitle,
    exploredCount: 0,
    predictionsCorrect: 0,
    solvedExercises: [],
    scratchpads: {},
    updatedAt: Date.now(),
  };
  const updated = { ...updater(cur), pageTitle: pageTitle || cur.pageTitle, updatedAt: Date.now() };
  all[urlPath] = updated;
  await writeKey(CHAPTER_PROGRESS_KEY, all);
  return updated;
}

// ---------- Persistent Inline Margin Notes ----------
export async function listMarginNotes(rawUrl?: string): Promise<MarginNote[]> {
  const all = await readKey<MarginNote[]>(MARGIN_NOTES_KEY, []);
  if (!rawUrl) return all;
  const urlPath = normalizeUrlPath(rawUrl);
  return all.filter((n) => n.urlPath === urlPath);
}

export async function saveMarginNote(note: MarginNote): Promise<MarginNote[]> {
  const all = await readKey<MarginNote[]>(MARGIN_NOTES_KEY, []);
  const next = [note, ...all.filter((n) => n.id !== note.id)].slice(0, 200);
  await writeKey(MARGIN_NOTES_KEY, next);
  return next.filter((n) => n.urlPath === note.urlPath);
}

export async function deleteMarginNote(id: string): Promise<MarginNote[]> {
  const all = await readKey<MarginNote[]>(MARGIN_NOTES_KEY, []);
  const next = all.filter((n) => n.id !== id);
  await writeKey(MARGIN_NOTES_KEY, next);
  return next;
}

// ---------- Persistent Pinned Visual Cards ----------
export async function listPinnedVisuals(rawUrl: string): Promise<PinnedVisualRecord[]> {
  const all = await readKey<PinnedVisualRecord[]>(PINNED_VISUALS_KEY, []);
  const urlPath = normalizeUrlPath(rawUrl);
  return all.filter((p) => p.urlPath === urlPath);
}

export async function savePinnedVisual(record: PinnedVisualRecord): Promise<void> {
  const all = await readKey<PinnedVisualRecord[]>(PINNED_VISUALS_KEY, []);
  const next = [record, ...all.filter((p) => p.id !== record.id)].slice(0, 40);
  await writeKey(PINNED_VISUALS_KEY, next);
}

export async function removePinnedVisual(id: string): Promise<void> {
  const all = await readKey<PinnedVisualRecord[]>(PINNED_VISUALS_KEY, []);
  await writeKey(
    PINNED_VISUALS_KEY,
    all.filter((p) => p.id !== id),
  );
}
