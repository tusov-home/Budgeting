// Two messages about this device's storage (mobile.md §4); js/storage.js knows both.
// "Not saved": a change did not fit. It stays until the next change that fits, or Try again, saves it.
// "Could not be read": saved data was damaged and put aside. It stays until the copy is deleted.

import { watchUnsaved, hasUnsaved, saveAgain, unreadableTexts, deleteUnreadable } from '../storage.js';
import { downloadBackup, downloadJson } from './settings.js';
import { toast } from './dom.js';

/** Once at start. changed(): main.js decides again which one message shows. */
export function installSaveBanner(changed) {
  const unsaved = document.getElementById('save-banner');
  const unreadable = document.getElementById('unreadable-banner');
  const show = () => {
    unsaved.hidden = !hasUnsaved();
    unreadable.hidden = Object.keys(unreadableTexts()).length === 0;
    changed();
  };
  watchUnsaved(show);
  show();
  unsaved.addEventListener('click', (e) => {
    const act = e.target.closest('[data-save]')?.dataset.save;
    if (act === 'backup') downloadBackup();
    if (act === 'again') toast(saveAgain() ? 'Saved' : 'Still no room: not saved');
  });
  unreadable.addEventListener('click', (e) => {
    const act = e.target.closest('[data-unreadable]')?.dataset.unreadable;
    if (act === 'download') {
      const file = { app: 'household-budget', what: 'saved data that could not be read', texts: unreadableTexts() };
      downloadJson(JSON.stringify(file, null, 2), 'household-budget-unreadable');
    }
    if (act === 'delete') {
      const putBack = deleteUnreadable();
      show();
      toast('Copy deleted', { label: 'Undo', run: () => { putBack(); show(); } });
    }
  });
}
