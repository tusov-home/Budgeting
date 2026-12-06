// Bump with every delivered change (MAJOR.MINOR.PATCH, digits only, always increasing),
// put the same value in version.json, and log it in CHANGELOG.md.
//   PATCH: a fix; MINOR: something new; MAJOR: a change people must relearn or a data change.
export const APP_VERSION = '1.1.0';

// One line shown once after an update ("What's new"), with the version it is about.
// Change it only when there is something worth telling: a release that leaves it alone
// shows nothing new, and a phone that skipped the release it describes still gets it once.
export const WHATS_NEW = {
  version: '1.1.0',
  text: 'Tap the month at the top to choose a month (swipes still change the page). Month now starts with a short summary, and once the budget is locked the planning folds away.',
};
