// "Not saved": says that a change did not fit in this device's storage (mobile.md §4), and stays until it does.
// js/storage.js remembers what did not fit; the next change that fits, or Try again, saves it.

import { watchUnsaved, hasUnsaved, saveAgain } from '../storage.js';
import { downloadBackup } from './settings.js';
import { toast } from './dom.js';

/** Once at start. changed(): main.js decides again which one message shows. */
export function installSaveBanner(changed) {
  const el = document.getElementById('save-banner');
  const show = () => {
    el.hidden = !hasUnsaved();
    changed();
  };
  watchUnsaved(show);
  show();
  el.addEventListener('click', (e) => {
    const act = e.target.closest('[data-save]')?.dataset.save;
    if (act === 'backup') downloadBackup();
    if (act === 'again') toast(saveAgain() ? 'Saved' : 'Still no room: not saved');
  });
}
