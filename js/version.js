// Bump with every delivered change (MAJOR.MINOR.PATCH, digits only, always increasing),
// put the same value in version.json, and log it in CHANGELOG.md.
//   PATCH: a fix; MINOR: something new; MAJOR: a change people must relearn or a data change.
export const APP_VERSION = '1.0.1';

// One line shown once after an update ("What's new"), with the version it is about.
// Change it only when there is something worth telling: a release that leaves it alone
// shows nothing new, and a phone that skipped the release it describes still gets it once.
export const WHATS_NEW = {
  version: '1.0.0',
  text: 'Version numbers now look like 1.0.0. When you and the other person change the same thing, the one whose change was replaced is told. Settings → Hide amounts (H).',
};
