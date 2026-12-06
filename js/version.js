// Bump with every delivered change (MAJOR.MINOR.PATCH, digits only, always increasing),
// put the same value in version.json, and log it in CHANGELOG.md.
//   PATCH: a fix; MINOR: something new; MAJOR: a change people must relearn or a data change.
export const APP_VERSION = '1.0.0';

// One line shown once after the app updates to this version ("What's new"). Keep it short;
// leave it '' for a release with nothing worth telling.
export const WHATS_NEW = 'Version numbers now look like 1.0.0. When you and the other person change the same thing, the one whose change was replaced is told. Settings → Hide amounts (H).';
