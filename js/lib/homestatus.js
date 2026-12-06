// Home's one sentence about the wallet, in words instead of a percentage. Pure: no DOM.

/**
 * pace: spent ÷ expected by today (1 = exactly on plan), elapsed: days of the month gone,
 * hasData: a check-in or sorted common purchases this month.
 * Returns { level: 'good' | 'warn' | 'bad' | 'none', text }.
 */
export function homeStatus({ pace, elapsed, hasData }) {
  if (elapsed === 0) return { level: 'none', text: "Month hasn't started yet" };
  if (!hasData) return { level: 'none', text: 'No check-in yet' };
  if (pace <= 1) return { level: 'good', text: 'On track' };
  if (pace <= 1.1) return { level: 'warn', text: 'Spending a bit fast' };
  return { level: 'bad', text: 'Spending too fast' };
}
