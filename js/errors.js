// Safety net for unexpected errors (mobile.md §4). A plain script, loaded BEFORE the app's
// modules, so it also catches an app file that fails to load.
//
// When something breaks: the data is untouched (every change is already saved), a banner
// says so and offers Reload, and the error goes into a small log on this phone only
// (localStorage "hb.errors", last 20). Nothing is sent anywhere; Settings → Error log
// lets you copy it to paste into a chat or an issue.
(function () {
  'use strict';
  var KEY = 'hb.errors';
  var MAX = 20;
  // Harmless browser noise, not our bugs.
  var IGNORE = [/ResizeObserver loop/i];

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }

  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); } catch (e) { /* storage full: skip the log */ }
  }

  function version() {
    var el = document.querySelector('meta[name="app-version"]');
    return (window.HB_VERSION || (el && el.content) || '');
  }

  function record(message, stack) {
    message = String(message || 'Unknown error');
    for (var i = 0; i < IGNORE.length; i++) if (IGNORE[i].test(message)) return;
    var list = read();
    list.push({
      at: new Date().toISOString(),
      message: message.slice(0, 300),
      stack: String(stack || '').split('\n').slice(0, 6).join('\n'),
      page: location.hash || '#',
      version: version(),
    });
    write(list);
    show();
  }

  function show() {
    var banner = document.getElementById('error-banner');
    if (banner) banner.hidden = false;
  }

  function copyText() {
    return read().map(function (e) {
      return e.at + ' · ' + (e.version || '?') + ' · ' + e.page + '\n' + e.message + (e.stack ? '\n' + e.stack : '');
    }).join('\n\n') + '\n\n' + navigator.userAgent;
  }

  window.addEventListener('error', function (e) {
    // A script or module that failed to load (target is the element), or a code error.
    var t = e.target;
    if (t && t !== window && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      record('Could not load ' + (t.src || t.href), '');
      return;
    }
    record(e.message, e.error && e.error.stack);
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    record(r && r.message ? r.message : r, r && r.stack);
  });

  document.addEventListener('DOMContentLoaded', function () {
    var banner = document.getElementById('error-banner');
    if (!banner) return;
    banner.addEventListener('click', function (e) {
      var act = e.target && e.target.dataset ? e.target.dataset.err : null;
      if (act === 'reload') location.reload();
      if (act === 'hide') banner.hidden = true;
      if (act === 'copy' && navigator.clipboard) {
        navigator.clipboard.writeText(copyText()).then(function () { e.target.textContent = 'Copied'; }, function () { e.target.textContent = 'Could not copy'; });
      }
    });
  });

  // For Settings → Error log.
  window.hbErrors = {
    list: read,
    copyText: copyText,
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
  };
}());
