// Bump with every delivered change (MAJOR.MINOR.PATCH, digits only, always increasing),
// put the same value in version.json, and log it in CHANGELOG.md.
//   PATCH: a fix; MINOR: something new; MAJOR: a change people must relearn or a data change.
export const APP_VERSION = '2.0.0';

// One line shown once after an update ("What's new"), with the version it is about.
// Change it only when there is something worth telling: a release that leaves it alone
// shows nothing new, and a phone that skipped the release it describes still gets it once.
export const WHATS_NEW = {
  version: '2.0.0',
  text: 'Calmer app: it opens on Home with one sentence and your one next step; figures are under Details. Four tabs; Big costs is in Month, Settings is the ⚙ at the top.',
};
