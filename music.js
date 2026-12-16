// Spotify remote: shows what is playing, plays / pauses / skips, and gets out of the way of the timer.
// Uses Spotify's Web API with the PKCE sign-in, so there is no secret here. The client ID is not one.
window.MUSIC = (function () {
  'use strict';
  var CLIENT_ID = 'f98ee0b93fcc4df5a8b9abf634173e57'; // from developer.spotify.com/dashboard
  var HOME = location.origin + location.pathname.replace(/index\.html$/, '');
  var SCOPE = 'user-read-playback-state user-modify-playback-state';
  var KEY = 'workouts.spotify';
  var T = {};                       // { at, exp, rt } tokens, or { v, state } while signing in
  try { T = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch (e) {} }

  var M = { playing: false, title: '', artist: '', device: null, seen: 0, note: '', held: false, blocked: false, log: [], change: function () {} };
  var waitUntil = 0;
  var seq = 0; // goes up with every command, so a slow answer to an older question is ignored

  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function rand(n) { return b64(crypto.getRandomValues(new Uint8Array(n)).buffer); }

  /* ---------- Sign in ---------- */
  M.ready = function () { return !!CLIENT_ID; };
  M.connected = function () { return !!T.rt; };
  M.pending = function () { return !!T.v; };
  M.login = async function () {
    T = { v: rand(48), state: rand(12) }; save();
    var hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(T.v));
    location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: CLIENT_ID, response_type: 'code', redirect_uri: HOME, scope: SCOPE,
      state: T.state, code_challenge_method: 'S256', code_challenge: b64(hash)
    });
  };
  M.logout = function () { T = {}; save(); M.playing = false; M.title = ''; M.held = false; M.change(); };

  async function token(body) {
    var r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams(Object.assign({ client_id: CLIENT_ID }, body)) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) { var e = new Error(j.error_description || j.error || 'Spotify said no (' + r.status + ')'); e.code = j.error; throw e; }
    T = { at: j.access_token, exp: Date.now() + j.expires_in * 1000, rt: j.refresh_token || T.rt }; save();
  }
  M.useCode = function (code) { return token({ grant_type: 'authorization_code', code: code.trim(), redirect_uri: HOME, code_verifier: T.v }); };

  /* Back from Spotify's page. Returns null (nothing to do), 'ok', 'copy' (opened outside the app) or an error text. */
  M.arrive = async function () {
    var q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return null;
    history.replaceState(null, '', HOME);
    if (q.has('error')) { T = {}; save(); return 'Spotify wasn’t connected.'; }
    if (!T.v) { M.code = q.get('code'); return 'copy'; }
    if (q.get('state') !== T.state) return 'That sign-in didn’t match. Try connecting again.';
    try { await M.useCode(q.get('code')); return 'ok'; } catch (e) { return 'Spotify wasn’t connected: ' + e.message; }
  };

  var refreshing = null;
  function fresh(early) {
    if (T.at && T.exp - Date.now() > (early || 30) * 1000) return Promise.resolve();
    refreshing = refreshing || token({ grant_type: 'refresh_token', refresh_token: T.rt }).catch(function (e) {
      if (e.code === 'invalid_grant') { M.logout(); M.note = 'Spotify needs connecting again'; M.change(); }
      throw e;
    }).finally(function () { refreshing = null; });
    return refreshing;
  }

  async function api(method, path, body, again) {
    if (!T.rt) throw new Error('not connected');
    if (Date.now() < waitUntil) { var w = new Error('waiting'); w.status = 429; throw w; }
    await fresh();
    var t0 = Date.now();
    var r = await fetch('https://api.spotify.com/v1/me/player' + path, {
      method: method, headers: Object.assign({ Authorization: 'Bearer ' + T.at }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined
    });
    M.log.push((path.split('?')[0].slice(1) || 'status') + ' ' + r.status + ' ' + (Date.now() - t0) + 'ms'); M.log = M.log.slice(-14);
    if (r.status === 401 && !again) { T.exp = 0; return api(method, path, body, true); }
    if (r.status === 204 || r.status === 202) return null;
    var text = await r.text(), j = null;
    try { j = JSON.parse(text); } catch (e) {}
    if (r.ok) return j;
    if (r.status === 429) {
      waitUntil = Date.now() + (parseInt(r.headers.get('Retry-After'), 10) || 30) * 1000;
      M.blocked = true; M.note = 'Spotify is limiting the app. Beeps play over the music for now.'; M.change();
    }
    var err = new Error(j && j.error && j.error.message || 'Spotify error ' + r.status); err.status = r.status; throw err;
  }
  function quiet(p) { return p.catch(function () {}); }

  /* ---------- What is playing ---------- */
  M.poll = async function () {
    if (!T.rt) return;
    if (M.blocked && Date.now() > waitUntil) { M.blocked = false; M.note = ''; }
    var mine = seq, s;
    try { s = await api('GET', ''); } catch (e) { return; }
    if (mine !== seq || M.held) return; // something newer happened while we asked
    M.seen = Date.now(); M.log.push(s ? (s.is_playing ? 'playing' : 'paused') : 'no player');
    if (s && s.item) {
      M.playing = !!s.is_playing; M.title = s.item.name; if (M.playing && !M.blocked) M.note = '';
      M.artist = (s.item.artists || []).map(function (a) { return a.name; }).join(', ') || (s.item.show && s.item.show.name) || '';
      if (s.device && s.device.id) M.device = s.device.id;
    } else { M.playing = !!(s && s.is_playing); if (!s) { M.title = ''; M.artist = ''; } }
    M.change();
    quiet(fresh(300)); // renew early, so a beep never waits on it
  };

  async function play() {
    var q = M.device ? '?device_id=' + encodeURIComponent(M.device) : '';
    try { await api('PUT', '/play' + q); }
    catch (e) {
      if (e.status !== 404) throw e;
      var l = await api('GET', '/devices'), d = l && l.devices || [], pick = d.find(function (x) { return x.type === 'Smartphone'; }) || d[0];
      if (!pick) { e.nodevice = true; throw e; }
      M.device = pick.id; await api('PUT', '/play?device_id=' + encodeURIComponent(pick.id));
    }
  }

  /* ---------- Buttons ---------- */
  M.toggle = async function () {
    var was = M.playing; seq++; M.held = false; M.playing = !was; M.note = ''; M.change();
    try { if (was) await api('PUT', '/pause'); else await play(); }
    catch (e) { M.playing = was; M.note = e.nodevice ? 'Open Spotify, press play once, then come back' : e.status === 403 ? 'Spotify didn’t allow that' : e.status === 429 ? M.note : 'Couldn’t reach Spotify'; M.change(); }
    setTimeout(M.poll, 1500);
  };
  M.skip = function (dir) { seq++; quiet(api('POST', dir > 0 ? '/next' : '/previous')).then(function () { M.playing = true; setTimeout(M.poll, 700); }); };

  /* ---------- Out of the timer's way ---------- */
  /* An iPhone puts Spotify to sleep a few seconds after it stops, and a sleeping Spotify can't be started from here.
     So: stop it for about a second, ask for it back at once, and keep asking while it is still awake. */
  M.hold = function (ask) { // ask = tell Spotify to pause; otherwise the phone's sound is being taken over anyway
    if (!T.rt || !M.playing || M.blocked || M.held) return false;
    M.held = true; seq++; M.change(); if (ask) quiet(api('PUT', '/pause')); return true;
  };
  M.release = function () {
    if (!M.held) return;
    M.held = false; seq++; M.change();
    var mine = seq, tries = 0;
    (function again() {
      tries++;
      play().catch(function () {}).then(function () {
        setTimeout(async function () {
          if (mine !== seq) return;
          await M.poll();
          if (mine !== seq || M.playing) return;
          if (tries < 4) return again();
          M.note = 'Spotify didn’t restart. Press play in Spotify.'; M.change();
        }, 700);
      });
    })();
  };
  return M;
})();
