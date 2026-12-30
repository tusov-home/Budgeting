// Storage on this device (localStorage). The data is small (a few
// thousand records at most), so localStorage is simple and fast enough.
// Only this module touches localStorage (js/rentals/store.js goes through read, write and forget).

const KEYS = {
  records: 'hb.records',     // all records: { id: record }
  dirty: 'hb.dirty',         // ids changed here and not yet sent to the Sheet
  cursor: 'hb.cursor',       // server time of the last successful sync
  device: 'hb.device',       // this device's own settings (sync URL, key, who am I)
  lastSync: 'hb.lastSync',   // when this device last synced (for display)
  inbox: 'hb.inbox',         // imported bank transactions (this phone only, never synced)
  shops: 'hb.shops',         // remembered choice per shop: 'common' | 'personal' (this phone only)
  lastSorted: 'hb.lastSorted', // when this phone's purchases were last fully sorted (ISO time)
  conflicts: 'hb.conflicts',   // "both changed it" messages not read yet (this phone only)
  seenVersion: 'hb.seenVersion', // the app version whose "What's new" line was shown here
};

// Data that cannot be read must never look like "nothing there": the next save would write over it.
// Its text is put aside under "<key>.unreadable", and js/ui/savebanner.js says so.
const ASIDE = '.unreadable';
// Keys that could not be put aside either: they are not written over until the app starts again.
const untouchable = new Set();

const kindOf = (value) => (Array.isArray(value) ? 'list' : value === null ? 'null' : typeof value);

/**
 * The saved value, or `fallback` when nothing is saved. `unreadable`: what to use when there is something
 * that cannot be read (default: the fallback).
 */
export function read(key, fallback, unreadable = fallback) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch (err) {
    console.warn(`Could not read ${key}`, err);
    untouchable.add(key);
    return unreadable;
  }
  if (raw === null) return fallback;
  try {
    const value = JSON.parse(raw);
    if (kindOf(value) === kindOf(fallback)) return value;
  } catch (err) {
    console.warn(`Could not read ${key}`, err);
  }
  // A short note (the sync position, a date) can be lost safely: the app fetches or asks again.
  if (typeof fallback !== 'string') putAside(key, raw);
  return unreadable;
}

function putAside(key, raw) {
  let copy = key + ASIDE;
  for (let n = 2; localStorage.getItem(copy) !== null; n++) copy = key + ASIDE + n; // an earlier copy stays
  localStorage.removeItem(key); // first, so there is room for the copy
  try {
    localStorage.setItem(copy, raw);
  } catch (err) {
    console.warn(`No room for a copy of ${key}`, err);
    localStorage.setItem(key, raw); // back in its place: it fitted there before
    untouchable.add(key);
    return;
  }
  // Without the sync position the next sync fetches every record again, not only the newest.
  if (key.endsWith('.records')) localStorage.removeItem(key.replace(/records$/, 'cursor'));
}

/** The texts put aside on this device: { storage key: text }. */
export function unreadableTexts() {
  const texts = {};
  try {
    for (const key of Object.keys(localStorage)) {
      if (/^h[br]\..+\.unreadable\d*$/.test(key)) texts[key] = localStorage.getItem(key);
    }
  } catch (err) {
    console.warn('Could not look for unreadable data', err);
  }
  return texts;
}

/** Delete the texts put aside. Returns a function that puts them back (Undo). */
export function deleteUnreadable() {
  const texts = unreadableTexts();
  for (const key of Object.keys(texts)) localStorage.removeItem(key);
  return () => Object.entries(texts).forEach(([key, text]) => localStorage.setItem(key, text));
}

// What did not fit on this device: key -> the value still to be saved. The old value stays in the storage.
const unsaved = new Map();
let onUnsaved = () => {};

/** fn() runs when saving starts to fail and when it works again (js/ui/savebanner.js). */
export function watchUnsaved(fn) {
  onUnsaved = fn;
}

export const hasUnsaved = () => unsaved.size > 0;

export function write(key, value) {
  const failedBefore = hasUnsaved();
  try {
    if (untouchable.has(key)) throw new Error(`${key} holds data that could not be read`);
    localStorage.setItem(key, JSON.stringify(value));
    unsaved.delete(key);
  } catch (err) {
    console.error('Could not save to this device', err);
    unsaved.set(key, value);
  }
  if (hasUnsaved() !== failedBefore) onUnsaved();
  return !unsaved.has(key);
}

/** Try once more to save what did not fit. True when everything is saved. */
export function saveAgain() {
  for (const [key, value] of [...unsaved]) write(key, value);
  return !hasUnsaved();
}

/** Remove keys for good: what was still waiting to be saved must not come back either. */
export function forget(keys) {
  const failedBefore = hasUnsaved();
  for (const key of keys) {
    localStorage.removeItem(key);
    unsaved.delete(key);
    untouchable.delete(key);
    for (const copy of Object.keys(unreadableTexts())) {
      if (copy.startsWith(key + ASIDE)) localStorage.removeItem(copy);
    }
  }
  if (hasUnsaved() !== failedBefore) onUnsaved();
}

export const loadRecords = () => read(KEYS.records, {});
export const saveRecords = (records) => write(KEYS.records, records);

/** `all`: every record id, used when the list of unsent changes cannot be read (sending too much is harmless). */
export const loadDirty = (all = []) => new Set(read(KEYS.dirty, [], all));
export const saveDirty = (set) => write(KEYS.dirty, [...set]);

export const loadCursor = () => read(KEYS.cursor, '');
export const saveCursor = (cursor) => write(KEYS.cursor, cursor);

export const loadLastSync = () => read(KEYS.lastSync, '');
export const saveLastSync = (iso) => write(KEYS.lastSync, iso);

export const loadInbox = () => read(KEYS.inbox, {});
export const saveInbox = (inbox) => write(KEYS.inbox, inbox);
export const loadShops = () => read(KEYS.shops, {});
export const saveShops = (shops) => write(KEYS.shops, shops);
export const loadLastSorted = () => read(KEYS.lastSorted, '');
export const saveLastSorted = (iso) => write(KEYS.lastSorted, iso);

export const loadConflicts = () => read(KEYS.conflicts, []);
export const saveConflicts = (list) => write(KEYS.conflicts, list);
export const loadSeenVersion = () => read(KEYS.seenVersion, '');
export const saveSeenVersion = (v) => write(KEYS.seenVersion, v);

export const loadDevice = () => ({ syncUrl: '', syncKey: '', me: 't', ...read(KEYS.device, {}) });
export const saveDevice = (device) => write(KEYS.device, device);

/** Ask Chrome to keep our data even when the phone runs low on space. */
export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (!already) await navigator.storage.persist();
    }
  } catch {
    // Not supported: nothing to do.
  }
}

/** Remove everything this app stored on this device. */
export function clearDevice() {
  forget(Object.values(KEYS));
}

/** Backup file content (records only; the sync key is deliberately left out). */
export function buildBackup(records, appVersion) {
  return JSON.stringify({
    app: 'household-budget',
    version: appVersion,
    exportedAt: new Date().toISOString(),
    records: Object.values(records),
  }, null, 2);
}

/** Parse a backup file; returns the list of records or throws. */
export function parseBackup(text) {
  const data = JSON.parse(text);
  if (data.app !== 'household-budget' || !Array.isArray(data.records)) {
    throw new Error('This is not a Household Budget backup file.');
  }
  return data.records;
}
