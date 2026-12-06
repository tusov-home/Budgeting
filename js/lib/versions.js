// Comparing app versions (pure, no DOM).
//
// Two schemes exist:
//   old: date + letter, e.g. '2026-12-05 b'
//   new: MAJOR.MINOR.PATCH, e.g. '1.0.0'   (the house standard from Nov 2026)
// Every date version counts as older than every MAJOR.MINOR.PATCH version,
// so a phone running this code sees the switch to '1.0.0' as an update.

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/** Turn a version into something comparable: [scheme, ...parts]. Scheme 0 = date, 1 = semver. */
function parts(version) {
  const v = String(version ?? '').trim();
  const m = v.match(SEMVER);
  if (m) return [1, Number(m[1]), Number(m[2]), Number(m[3])];
  return [0, v];
}

/** True when `remote` is newer than `local`. */
export function isNewerVersion(remote, local) {
  if (!remote) return false;
  const a = parts(remote);
  const b = parts(local);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    // Date versions compare as text: '2026-12-05 b' < '2026-12-06 a'.
    return a[i] > b[i];
  }
  return false;
}
