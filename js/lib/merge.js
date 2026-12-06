// Merging records from two places (this phone and the Google Sheet).
//
// Every piece of data is a "record" with an id and an updatedAt timestamp.
// Deleting sets deleted: true instead of removing it, so the deletion
// can travel to the other phone too. When the same record was changed
// in both places, the newer change wins ("last write wins").

/** true when `incoming` should replace `local` */
export function isNewer(incoming, local) {
  if (!local) return true;
  return (incoming.updatedAt || '') > (local.updatedAt || '');
}

/**
 * Merge a list of incoming records into a map of local records.
 * Returns { records, changedIds } and does not modify the input map.
 */
export function mergeRecords(localMap, incomingList) {
  const records = { ...localMap };
  const changedIds = [];
  for (const rec of incomingList) {
    if (!rec || !rec.id) continue;
    if (isNewer(rec, records[rec.id])) {
      records[rec.id] = rec;
      changedIds.push(rec.id);
    }
  }
  return { records, changedIds };
}

// ---------- "Both changed it" ----------
//
// Last write wins, but the person whose change lost is told. Every change carries `base`: the
// updatedAt of the last synced version it was built on (state.js sets it). Two ways a change
// of mine can lose on this phone:
//   1. Mine was not sent yet (still waiting to sync) and the other person's newer version arrives.
//   2. Mine was sent, and the other person's newer version arrives built on an older version
//      than mine (base < my updatedAt): they changed it without having seen my change.
// When they had seen my version (base = my updatedAt), it is an ordinary later edit: no message.

// Fields that say nothing about what the person typed.
const META = new Set(['id', 'type', 'updatedAt', 'by', 'base', 'seq', 'createdAt', 'at']);
// Fields both phones write automatically (locking and closing after both agreed).
const AUTO_FIELDS = { month: new Set(['locked', 'lockedAt', 'lockedShares', 'closed', 'closedAt', 'closedResult']) };
// Each person has their own approval records, so these never collide (approvals: see state.js).
const SKIP_TYPES = new Set(['lockvote', 'closevote']);

/** The fields where two versions of a record differ in something a person entered. */
export function changedFields(a, b) {
  const auto = AUTO_FIELDS[a.type || b.type] || new Set();
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out = [];
  for (const k of keys) {
    if (META.has(k) || auto.has(k)) continue;
    const va = k === 'deleted' ? Boolean(a[k]) : a[k] ?? null;
    const vb = k === 'deleted' ? Boolean(b[k]) : b[k] ?? null;
    if (JSON.stringify(va) !== JSON.stringify(vb)) out.push(k);
  }
  return out;
}

/**
 * Which incoming records replace a change of mine that the other person didn't see.
 * localMap: this phone's records before merging; incoming: records from the Sheet;
 * me: 't' | 'k'; waiting: Set of ids changed here and not synced yet.
 * Returns [{ id, type, mine, theirs, fields }].
 */
export function findConflicts(localMap, incoming, me, waiting = new Set()) {
  const out = [];
  for (const rec of incoming) {
    if (!rec || !rec.id || SKIP_TYPES.has(rec.type)) continue;
    const local = localMap[rec.id];
    if (!local || !isNewer(rec, local)) continue; // only when theirs replaces mine
    if (local.by !== me || !rec.by || rec.by === me) continue; // my change, their change
    const unsent = waiting.has(rec.id);
    const unseen = rec.base != null && rec.base < local.updatedAt;
    if (!unsent && !unseen) continue;
    const fields = changedFields(local, rec);
    if (!fields.length) continue; // both entered the same: nothing lost
    out.push({ id: rec.id, type: rec.type, mine: local, theirs: rec, fields });
  }
  return out;
}
