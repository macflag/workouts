// Lets the app open with no signal. The network always goes first; the saved copy is only used when the network
// fails or is very slow, so a change to plan.js shows the next time the app is opened with signal.
// A new file the app needs has to be added to FILES.
'use strict';
var CACHE = 'workouts-app'; // other apps share this web address and its storage: only ever open this one
var FILES = ['./', 'plan.js', 'music.js', 'manifest.json', 'icon.png'];
var SLOW = 4000; // ms to wait for the network
var HOME = new URL('./', self.location.href);
var useSaved = 0; // the page just came from the saved copy: until this time its other files do too, so they match

/* All files or none, so the saved copy is never half old and half new. */
function save() {
  return caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(new URL(f, HOME), { cache: 'no-cache' }); }));
  });
}
function saved(file) {
  return caches.open(CACHE).then(function (c) { return c.match(new URL(file, HOME)); }).then(function (r) { return r && give(r); });
}
/* Waits for the whole file, because on a bad signal it can start and then hang. Marked "check again next time":
   GitHub says to keep files for 10 minutes, and the browser would then reuse them without asking here. */
function give(r) {
  return r.arrayBuffer().then(function (body) {
    return new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type'), 'Cache-Control': 'no-cache' } });
  });
}

/* Which of this app's files a request is for, or null to leave it to the browser: Spotify, other apps, and the page
   with anything after a "?", which is how Spotify's sign-in code arrives. */
function fileFor(req) {
  var u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== HOME.origin || u.pathname.indexOf(HOME.pathname) !== 0) return null;
  var f = u.pathname.slice(HOME.pathname.length);
  if (f === '' || f === 'index.html') return u.search ? null : './';
  return FILES.indexOf(f) > 0 ? f : null;
}

self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(save()); });

self.addEventListener('fetch', function (e) {
  var file = fileFor(e.request), page = file === './';
  if (!file) return;
  if (page) useSaved = 0;
  else if (Date.now() < useSaved) {
    e.respondWith(saved(file).then(function (r) { return r || fetch(e.request); }));
    return;
  }
  var net = fetch(e.request.url, { cache: 'no-cache', redirect: page ? 'manual' : 'follow' }).then(function (r) {
    if (r.type === 'opaqueredirect') return r; // the app has moved: let the browser follow
    if (!r.ok) throw r;
    return give(r);
  });
  e.respondWith(new Promise(function (done) {
    function fallBack(last) {
      saved(file).catch(function () {}).then(function (r) {
        if (r && page) useSaved = Date.now() + 10000;
        if (r || last) done(r || last);
      });
    }
    var timer = setTimeout(fallBack, SLOW);
    net.then(function (r) { clearTimeout(timer); done(r); }, function (err) { clearTimeout(timer); fallBack(err instanceof Response ? err : Response.error()); });
  }));
  if (page) e.waitUntil(net.then(save).catch(function () {}));
});
