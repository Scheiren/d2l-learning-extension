import { get as idbGet, set as idbSet } from 'idb-keyval';
import { DEFAULT_SETTINGS, type ExtensionSettings } from '../types/settings';
import type { SelectionBundle } from '../types/selection';
import type { VisualSpec } from '../types/visual-spec';

const SETTINGS_KEY = 'd2l_monokai_settings_v1';
const ACTIVE_SELECTION_KEY = 'd2l_active_selection_v1';
const NOTES_IDB_KEY = 'd2l_saved_visual_notes_v1';

export interface SavedVisualNote {
  id: string;
  createdAt: number;
  pageUrl: string;
  pageTitle: string;
  sectionId?: string;
  selection: SelectionBundle;
  spec: VisualSpec;
  paramValues: Record<string, number>;
}

const memoryFallback = new Map<string, unknown>();
const memorySettingsListeners = new Set<(next: ExtensionSettings) => void>();
const memorySelectionListeners = new Set<(sel: SelectionBundle) => void>();

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getSettings(): Promise<ExtensionSettings> {
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(res[SETTINGS_KEY] ?? {}) };
  }
  const raw = memoryFallback.get(SETTINGS_KEY) as Partial<ExtensionSettings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
}

export async function saveSettings(patch: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const next = { ...(await getSettings()), ...patch };
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  } else {
    memoryFallback.set(SETTINGS_KEY, next);
    memorySettingsListeners.forEach((fn) => fn(next));
  }
  return next;
}

export function subscribeSettings(listener: (next: ExtensionSettings) => void): () => void {
  if (!hasChromeStorage() || !chrome.storage.onChanged) {
    memorySettingsListeners.add(listener);
    return () => memorySettingsListeners.delete(listener);
  }
  const handler = (
    changes: { [key: string]: chrome.storage.StorageChange },
    area: string,
  ) => {
    if (area === 'local' && changes[SETTINGS_KEY]?.newValue) {
      listener({ ...DEFAULT_SETTINGS, ...changes[SETTINGS_KEY].newValue });
    }
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}

export async function saveActiveSelection(selection: SelectionBundle): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [ACTIVE_SELECTION_KEY]: selection });
  } else {
    memoryFallback.set(ACTIVE_SELECTION_KEY, selection);
    memorySelectionListeners.forEach((fn) => fn(selection));
  }
}

export async function getActiveSelection(): Promise<SelectionBundle | null> {
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(ACTIVE_SELECTION_KEY);
    return (res[ACTIVE_SELECTION_KEY] as SelectionBundle | undefined) ?? null;
  }
  return (memoryFallback.get(ACTIVE_SELECTION_KEY) as SelectionBundle | undefined) ?? null;
}

export function subscribeActiveSelection(
  listener: (selection: SelectionBundle) => void,
): () => void {
  if (!hasChromeStorage() || !chrome.storage.onChanged) {
    memorySelectionListeners.add(listener);
    return () => memorySelectionListeners.delete(listener);
  }
  const handler = (
    changes: { [key: string]: chrome.storage.StorageChange },
    area: string,
  ) => {
    if (area === 'local' && changes[ACTIVE_SELECTION_KEY]?.newValue) {
      listener(changes[ACTIVE_SELECTION_KEY].newValue as SelectionBundle);
    }
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}

export async function listSavedNotes(): Promise<SavedVisualNote[]> {
  try {
    if (typeof indexedDB === 'undefined') {
      return (memoryFallback.get(NOTES_IDB_KEY) as SavedVisualNote[] | undefined) ?? [];
    }
    return ((await idbGet<SavedVisualNote[]>(NOTES_IDB_KEY)) ?? []).sort(
      (a, b) => b.createdAt - a.createdAt,
    );
  } catch {
    return (memoryFallback.get(NOTES_IDB_KEY) as SavedVisualNote[] | undefined) ?? [];
  }
}

export async function saveVisualNote(note: SavedVisualNote): Promise<SavedVisualNote[]> {
  const existing = await listSavedNotes();
  const next = [note, ...existing.filter((n) => n.id !== note.id)].slice(0, 100);
  try {
    if (typeof indexedDB !== 'undefined') {
      await idbSet(NOTES_IDB_KEY, next);
    } else {
      memoryFallback.set(NOTES_IDB_KEY, next);
    }
  } catch {
    memoryFallback.set(NOTES_IDB_KEY, next);
  }
  return next;
}

export async function deleteSavedNote(id: string): Promise<SavedVisualNote[]> {
  const existing = await listSavedNotes();
  const next = existing.filter((n) => n.id !== id);
  try {
    if (typeof indexedDB !== 'undefined') {
      await idbSet(NOTES_IDB_KEY, next);
    } else {
      memoryFallback.set(NOTES_IDB_KEY, next);
    }
  } catch {
    memoryFallback.set(NOTES_IDB_KEY, next);
  }
  return next;
}
