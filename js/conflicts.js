// "Both changed it": the changes of mine that lost against the other person's in a sync,
// kept on this phone (hb.conflicts) until I've read them.
//
// sync.js calls beforeMerge() with what arrived from the Sheet, lets state.js merge, then
// calls afterMerge(). js/lib/merge.js decides which records clashed (pure, tested);
// js/lib/conflicts.js words the message; js/ui/conflictbanner.js shows it.

import * as state from './state.js';
import * as storage from './storage.js';
import { findConflicts } from './lib/merge.js';

/**
 * Look before merging: which incoming records replace a change of mine the other person
 * didn't see, and where my approvals and close-downs stand. Returns what afterMerge needs.
 */
export function beforeMerge(incoming) {
  const me = state.getDevice().me;
  const clashes = findConflicts(state.allRecords(), incoming, me, state.waitingIds());
  // Months where I have an approval or close-down waiting (a big cost or last month's balance can
  // change a month without a record of that month, so look at all of them; there are only a few).
  const fromOther = incoming.some((r) => r && r.by && r.by !== me);
  const myVotes = fromOther ? Object.values(state.allRecords()).filter((r) => !r.deleted && r.person === me
    && ((r.type === 'lockvote' && r.want === 'lock') || (r.type === 'closevote' && r.want === 'close'))) : [];
  const approvals = [...new Set(myVotes.map((r) => r.month))].map((key) => ({ key, ...myApprovals(key) }));
  return { clashes, approvals };
}

/** After merging: queue a message for each change of mine that lost. */
export function afterMerge({ clashes, approvals }) {
  const lost = clashes.map((c) => ({ kind: 'value', id: c.id, type: c.type, mine: c.mine, theirs: c.theirs, fields: c.fields }));
  for (const before of approvals) {
    const after = myApprovals(before.key);
    // Only when their change made mine stale (not when the month simply got locked or closed).
    if (before.lock === 'approved' && after.lock === 'stale') lost.push({ kind: 'approval', month: before.key, close: false });
    if (before.close === 'approved' && after.close === 'stale') lost.push({ kind: 'approval', month: before.key, close: true });
  }
  if (!lost.length) return 0;
  add(lost);
  state.notifyChange();
  return lost.length;
}

/** Where my approval (lock) and my close-down of this month stand: 'approved' | 'stale' | … ('' once locked/closed). */
function myApprovals(key) {
  const me = state.getDevice().me;
  return {
    lock: state.isLocked(key) ? '' : state.lockInfo(key).status[me],
    close: state.isClosed(key) ? '' : state.closeInfo(key).status[me],
  };
}

/** Messages not read yet, oldest first (shown one at a time). */
export const list = () => storage.loadConflicts();

// One message per record or approval: a newer clash replaces the older one.
const keyOf = (c) => (c.kind === 'approval' ? `${c.close ? 'close' : 'lock'}:${c.month}` : c.id);

function add(items) {
  const queue = storage.loadConflicts();
  for (const c of items) {
    const i = queue.findIndex((q) => keyOf(q) === keyOf(c));
    if (i >= 0) queue.splice(i, 1);
    queue.push({ ...c, at: new Date().toISOString() });
  }
  storage.saveConflicts(queue.slice(-20));
}

/** The person has read the first message. */
export function dismiss() {
  storage.saveConflicts(storage.loadConflicts().slice(1));
  state.notifyChange();
}

/** "Use mine": put my version back as a new change; it then syncs to the other phone. */
export function useMine(conflict) {
  storage.saveConflicts(storage.loadConflicts().filter((q) => keyOf(q) !== keyOf(conflict)));
  const done = state.restoreVersion(conflict.mine);
  if (!done) state.notifyChange(); // nothing changed (e.g. a closed month): still close the message
  return done;
}
