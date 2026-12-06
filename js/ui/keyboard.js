// While typing on a phone, the phone keyboard takes half the screen. The tab bar and the
// next-step bar would ride on top of it (interactive-widget=resizes-content) and squeeze the
// field being typed in, so both step aside until typing ends (mobile.md §1).
// A focused field is also never left hidden behind a fixed bar (WCAG 2.2 "focus not obscured").

const TYPING = 'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]), textarea, select, [contenteditable="true"]';

export function installKeyboardMode() {
  const touch = window.matchMedia('(pointer: coarse)');
  document.addEventListener('focusin', (e) => {
    if (!touch.matches || !e.target.matches?.(TYPING)) return;
    document.body.classList.add('typing');
    // Once the keyboard has opened and the page resized, make sure the field is in view.
    setTimeout(() => keepClear(e.target), 350);
  });
  document.addEventListener('focusout', () => {
    // Moving from one field to the next: stay in typing mode.
    setTimeout(() => {
      if (!document.activeElement?.matches?.(TYPING)) document.body.classList.remove('typing');
    }, 50);
  });
}

/** Scroll a focused field into view if a fixed bar (top or bottom) covers it. */
export function keepClear(el) {
  if (!el?.isConnected || el.closest('dialog')) return; // dialogs sit above everything
  const r = el.getBoundingClientRect();
  const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
  const bottoms = ['.tabs', '.nextbar']
    .map((s) => document.querySelector(s))
    .filter((b) => b && getComputedStyle(b).position === 'fixed' && b.offsetHeight)
    .map((b) => b.getBoundingClientRect().top);
  const bottom = Math.min(window.innerHeight, ...bottoms);
  if (r.top < top || r.bottom > bottom) el.scrollIntoView({ block: 'center' });
}
