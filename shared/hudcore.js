/* HUDtv core: settings and speedrun timer state.
 * Shared by the TV app (browser) and the JS service (Node.js). Plain ES5 on purpose:
 * webOS 3 runs Chromium 38 and Node.js 0.12, so no let/const, arrows, Object.assign or Array.from.
 */
(function (root) {
  'use strict';

  var COLORS = ['#39ff14', '#ff3b3b', '#00e5ff', '#ffe600', '#ffffff', '#ff4fd8'];

  // Every setting the TV menu and the phone page may change, with its allowed values.
  var SCHEMA = {
    'hdmi': { values: [1, 2, 3, 4], def: 1 },
    'xhair.on': { bool: true, def: true },
    'xhair.style': { values: ['cross', 'dot', 'crossdot', 'circle', 'tee', 'chevron'], def: 'crossdot' },
    'xhair.color': { values: COLORS, def: '#39ff14' },
    'xhair.size': { values: ['s', 'm', 'l', 'xl'], def: 'm' },
    'xhair.opacity': { values: [0.4, 0.6, 0.8, 1], def: 0.8 },
    'timer.on': { bool: true, def: true },
    'timer.pos': { values: ['tr', 'tl', 'tc', 'br', 'bl'], def: 'tr' },
    'timer.ms': { bool: true, def: true },
    'timer.splits': { bool: true, def: true },
    'chat.on': { bool: true, def: false },
    'chat.src': { values: ['twitch', 'youtube'], def: 'twitch' },
    'chat.channel': { str: 100, def: '' },
    'chat.pos': { values: ['bl', 'br', 'tl', 'tr'], def: 'bl' },
    'chat.size': { values: ['s', 'm', 'l'], def: 'm' },
    'chat.bg': { values: [0, 0.35, 0.6, 0.85], def: 0.35 },
    'chat.fade': { values: [0, 15, 30, 60], def: 30 }
  };
  var KEYS = [];
  for (var k in SCHEMA) if (SCHEMA.hasOwnProperty(k)) KEYS.push(k);

  var MAX_SPLITS = 99;

  function getPath(obj, path) {
    var p = path.split('.'), o = obj;
    for (var i = 0; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; }
    return o;
  }
  function setPath(obj, path, v) {
    var p = path.split('.'), o = obj;
    for (var i = 0; i < p.length - 1; i++) { if (typeof o[p[i]] !== 'object' || o[p[i]] === null) o[p[i]] = {}; o = o[p[i]]; }
    o[p[p.length - 1]] = v;
  }

  // Returns the cleaned value, or undefined when the value is not allowed.
  function clean(key, v) {
    var s = SCHEMA[key];
    if (!s) return undefined;
    if (s.bool) return typeof v === 'boolean' ? v : (v === 'true' || v === 1 ? true : (v === 'false' || v === 0 ? false : undefined));
    if (s.str) {
      if (typeof v !== 'string') return undefined;
      v = v.replace(/[\u0000-\u001f\u007f]/g, '').replace(/^\s+|\s+$/g, '');
      return v.length <= s.str ? v : undefined;
    }
    for (var i = 0; i < s.values.length; i++) {
      var a = s.values[i];
      if (a === v || (typeof a === 'number' && typeof v === 'string' && v !== '' && Number(v) === a)) return a;
    }
    return undefined;
  }

  function defaults() {
    var o = {};
    for (var i = 0; i < KEYS.length; i++) setPath(o, KEYS[i], SCHEMA[KEYS[i]].def);
    return o;
  }

  // Builds a full settings object from a saved (possibly old or partial) one.
  function normalizeSettings(saved) {
    var o = defaults();
    for (var i = 0; i < KEYS.length; i++) {
      var v = saved ? clean(KEYS[i], getPath(saved, KEYS[i])) : undefined;
      if (v !== undefined) setPath(o, KEYS[i], v);
    }
    return o;
  }

  function newTimer() { return { running: false, startedAt: 0, acc: 0, splits: [], finished: false }; }
  function normalizeTimer(t) {
    var n = newTimer();
    if (!t || typeof t !== 'object') return n;
    n.running = t.running === true && typeof t.startedAt === 'number';
    n.startedAt = n.running ? t.startedAt : 0;
    n.acc = typeof t.acc === 'number' && t.acc >= 0 ? t.acc : 0;
    n.finished = t.finished === true;
    if (t.splits && t.splits.length) for (var i = 0; i < t.splits.length && i < MAX_SPLITS; i++) if (typeof t.splits[i] === 'number') n.splits.push(t.splits[i]);
    return n;
  }

  function elapsed(timer, now) { return timer.acc + (timer.running ? Math.max(0, now - timer.startedAt) : 0); }

  // A snapshot that a client can keep counting from with its own clock (no shared clock needed).
  function timerView(timer, now) {
    return { elapsed: elapsed(timer, now), running: timer.running, splits: timer.splits.slice(), finished: timer.finished };
  }

  function timerAction(timer, action, now) {
    var e = elapsed(timer, now);
    switch (action) {
      case 'split':    // Start, split, or resume a paused run: one button, like LiveSplit
        if (timer.finished) return false;
        if (!timer.running) { timer.running = true; timer.startedAt = now; return true; }
        if (timer.splits.length >= MAX_SPLITS) return false;
        timer.splits.push(e);
        return true;
      case 'pause':
        if (timer.finished) return false;
        if (timer.running) { timer.acc = e; timer.running = false; timer.startedAt = 0; return true; }
        if (e > 0) { timer.running = true; timer.startedAt = now; return true; }
        return false;
      case 'finish':   // Last split: stops the clock and keeps the time on screen
        if (!timer.running && e === 0) return false;
        if (timer.finished) return false;
        if (timer.splits.length < MAX_SPLITS) timer.splits.push(e);
        timer.acc = e; timer.running = false; timer.startedAt = 0; timer.finished = true;
        return true;
      case 'undo':
        if (!timer.splits.length) return false;
        timer.splits.pop();
        if (timer.finished) { timer.finished = false; timer.running = true; timer.startedAt = now - timer.acc; timer.acc = 0; }
        return true;
      case 'reset':
        if (!timer.running && e === 0 && !timer.splits.length) return false;
        timer.running = false; timer.startedAt = 0; timer.acc = 0; timer.splits = []; timer.finished = false;
        return true;
    }
    return false;
  }

  // Applies one command from the TV menu, the remote or the phone.
  // cmd: { t: 'set', k: 'xhair.on', v: true } | { t: 'timer', a: 'split' | 'pause' | 'finish' | 'undo' | 'reset' }
  // Returns 'settings', 'timer' or '' (nothing changed / not allowed).
  function apply(state, cmd, now) {
    if (!cmd || typeof cmd !== 'object') return '';
    if (cmd.t === 'set') {
      var v = clean(cmd.k, cmd.v);
      if (v === undefined || getPath(state.settings, cmd.k) === v) return '';
      setPath(state.settings, cmd.k, v);
      return 'settings';
    }
    if (cmd.t === 'timer') return timerAction(state.timer, cmd.a, now) ? 'timer' : '';
    return '';
  }

  // Next/previous allowed value of a setting (TV menu left/right).
  function cycle(settings, key, dir) {
    var s = SCHEMA[key], cur = getPath(settings, key);
    if (!s) return cur;
    if (s.bool) return !cur;
    if (!s.values) return cur;
    var i = s.values.indexOf(cur);
    if (i < 0) i = 0;
    return s.values[(i + (dir < 0 ? -1 : 1) + s.values.length) % s.values.length];
  }

  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  // 1:02:03.45 / 2:03.45 / 0:03.45 (ms=false drops the hundredths)
  function fmt(ms, withMs) {
    if (ms < 0) ms = 0;
    var cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    s = s % 60;
    var out = h ? h + ':' + pad(m, 2) + ':' + pad(s, 2) : m + ':' + pad(s, 2);
    return withMs ? out + '.' + pad(cs, 2) : out;
  }

  var HudCore = {
    SCHEMA: SCHEMA, KEYS: KEYS, COLORS: COLORS,
    defaults: defaults, normalizeSettings: normalizeSettings, normalizeTimer: normalizeTimer, newTimer: newTimer,
    clean: clean, apply: apply, cycle: cycle, elapsed: elapsed, timerView: timerView, fmt: fmt, get: getPath
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = HudCore; else root.HudCore = HudCore;
})(this);
