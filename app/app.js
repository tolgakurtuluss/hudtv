// HUDtv TV app: shows the HDMI picture inside the app and draws a crosshair, a speedrun timer and live chat over it.
// The game picture never leaves this app while playing (switching to the TV's own HDMI screen can stay black).
// Plain ES5 for Chromium 38 (webOS 3) and later.
(function () {
  'use strict';
  var VERSION = '0.1.0';
  var SVC = 'luna://com.tk.hudtv.service/';
  var K = { OK: 13, BACK: 461, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, PLAY: 415, PAUSE: 19, PLAYPAUSE: 10252, ZERO: 48 };
  var Core = window.HudCore, Chat = window.HudChat;

  // ---------- Text ----------
  var STR = {
    en: {
      hint: 'OK: menu · Red: start/split · Green: pause · 0: crosshair', start: 'Timer started', split: 'Split {0}', paused: 'Paused', resumed: 'Resumed', finished: 'Finished',
      resetQ: 'Press Yellow again to reset the timer', reset: 'Timer reset', undo: 'Split removed', exitQ: 'Press Back again to leave HUDtv', noSvc: 'The HUDtv service did not answer. Settings stay on this TV only.',
      secX: 'Crosshair', secT: 'Speedrun timer', secC: 'Chat', secG: 'TV', show: 'Show', style: 'Style', color: 'Color', size: 'Size', opacity: 'Opacity',
      pos: 'Position', ms: 'Hundredths', splits: 'Splits', startSplit: 'Start / split', pause: 'Pause / resume', finish: 'Finish', undoSplit: 'Undo last split', resetT: 'Reset',
      src: 'Source', channel: 'Channel', textSize: 'Text size', bg: 'Background', fade: 'Hide after', never: 'Never', sec: '{0} s', none: 'None',
      hdmi: 'HDMI input', phone: 'Phone remote', phoneNew: 'New phone link', keys: 'Remote keys', exit: 'Leave HUDtv', on: 'On', off: 'Off', open: 'Open',
      menuHint: '▲▼ choose · ◀▶ change · OK · Back: close', typeHint: 'Type the channel and press OK',
      phoneTitle: 'phone remote', phoneText: 'Scan the code with your phone. The page controls the timer, crosshair and chat. Phone and TV must be on the same Wi-Fi.', phoneNoIp: 'The TV has no network address. Connect it to your Wi-Fi first.', phoneFoot: 'OK or Back: close · The link works until you make a new one.', phoneNewDone: 'New link made. Old phone links stop working.',
      keysTitle: 'remote keys', kRed: 'Start / split', kGreen: 'Pause / resume', kYellow: 'Reset (press twice)', kBlue: 'Chat on/off', k0: 'Crosshair on/off', k14: 'HDMI input', kOk: 'Menu', kBack: 'Leave (press twice)', kPlay: '▶ / ❚❚ keys also start and pause',
      tw: 'Twitch', yt: 'YouTube', chatNoName: 'Chat: set a channel in the menu or on the phone', chatBadTw: 'Not a Twitch channel name',
      st: { off: '', connecting: 'connecting…', live: 'connected', notlive: 'not live right now', nochat: 'this stream has no live chat', badname: 'channel not found', error: 'connection problem, retrying' },
      styles: { cross: 'Cross', dot: 'Dot', crossdot: 'Cross + dot', circle: 'Circle', tee: 'T', chevron: 'Chevron' },
      posT: { tr: 'Top right', tl: 'Top left', tc: 'Top middle', br: 'Bottom right', bl: 'Bottom left' }, posC: { bl: 'Bottom left', br: 'Bottom right', tl: 'Top left', tr: 'Top right' }
    },
    tr: {
      hint: 'OK: menü · Kırmızı: başlat/ara · Yeşil: duraklat · 0: nişangâh', start: 'Sayaç başladı', split: '{0}. ara', paused: 'Duraklatıldı', resumed: 'Devam ediyor', finished: 'Bitti',
      resetQ: 'Sayacı sıfırlamak için Sarı\'ya bir daha bas', reset: 'Sayaç sıfırlandı', undo: 'Ara geri alındı', exitQ: 'HUDtv\'den çıkmak için Geri\'ye bir daha bas', noSvc: 'HUDtv servisi yanıt vermedi. Ayarlar yalnızca bu ekranda tutuluyor.',
      secX: 'Nişangâh', secT: 'Speedrun sayacı', secC: 'Sohbet', secG: 'TV', show: 'Göster', style: 'Biçim', color: 'Renk', size: 'Boyut', opacity: 'Saydamlık',
      pos: 'Konum', ms: 'Salise', splits: 'Aralar', startSplit: 'Başlat / ara', pause: 'Duraklat / devam', finish: 'Bitir', undoSplit: 'Son arayı geri al', resetT: 'Sıfırla',
      src: 'Kaynak', channel: 'Kanal', textSize: 'Yazı boyu', bg: 'Arka plan', fade: 'Gizle', never: 'Hiç', sec: '{0} sn', none: 'Yok',
      hdmi: 'HDMI girişi', phone: 'Telefon kumandası', phoneNew: 'Yeni telefon bağlantısı', keys: 'Kumanda tuşları', exit: 'HUDtv\'den çık', on: 'Açık', off: 'Kapalı', open: 'Aç',
      menuHint: '▲▼ seç · ◀▶ değiştir · OK · Geri: kapat', typeHint: 'Kanalı yaz ve OK\'e bas',
      phoneTitle: 'telefon kumandası', phoneText: 'Kodu telefonla okut. Açılan sayfadan sayacı, nişangâhı ve sohbeti yönetebilirsin. Telefon ve TV aynı Wi-Fi\'da olmalı.', phoneNoIp: 'TV\'nin ağ adresi yok. Önce TV\'yi Wi-Fi\'a bağla.', phoneFoot: 'OK ya da Geri: kapat · Bağlantı, yenisini yapana kadar çalışır.', phoneNewDone: 'Yeni bağlantı hazır. Eski telefon bağlantıları artık çalışmaz.',
      keysTitle: 'kumanda tuşları', kRed: 'Başlat / ara', kGreen: 'Duraklat / devam', kYellow: 'Sıfırla (iki kez bas)', kBlue: 'Sohbet aç/kapat', k0: 'Nişangâh aç/kapat', k14: 'HDMI girişi', kOk: 'Menü', kBack: 'Çık (iki kez bas)', kPlay: '▶ / ❚❚ tuşları da başlatır ve duraklatır',
      tw: 'Twitch', yt: 'YouTube', chatNoName: 'Sohbet: menüden ya da telefondan bir kanal gir', chatBadTw: 'Geçerli bir Twitch kanal adı değil',
      st: { off: '', connecting: 'bağlanıyor…', live: 'bağlandı', notlive: 'şu an yayında değil', nochat: 'bu yayında canlı sohbet yok', badname: 'kanal bulunamadı', error: 'bağlantı sorunu, yeniden deneniyor' },
      styles: { cross: 'Artı', dot: 'Nokta', crossdot: 'Artı + nokta', circle: 'Halka', tee: 'T', chevron: 'Ok ucu' },
      posT: { tr: 'Sağ üst', tl: 'Sol üst', tc: 'Üst orta', br: 'Sağ alt', bl: 'Sol alt' }, posC: { bl: 'Sol alt', br: 'Sağ alt', tl: 'Sol üst', tr: 'Sağ üst' }
    }
  };
  var lang = /^tr/i.test(navigator.language || '') ? 'tr' : 'en';
  var T = STR[lang];
  function f(s, a) { return String(s).replace('{0}', a); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- Luna ----------
  var bridges = {};
  var hasLuna = typeof window.PalmServiceBridge !== 'undefined';
  function luna(name, uri, params, cb) {
    if (!hasLuna) { if (cb) setTimeout(function () { cb({ returnValue: false, errorText: 'no luna' }); }, 0); return; }
    if (bridges[name]) { try { bridges[name].cancel(); } catch (e) {} }
    var b = new window.PalmServiceBridge();
    bridges[name] = b;
    b.onservicecallback = function (r) { var o; try { o = JSON.parse(r); } catch (e) { o = {}; } if (cb) cb(o); };
    b.call(uri, JSON.stringify(params || {}));
  }

  // ---------- State ----------
  // The service owns the timer and settings (so the phone and the TV agree). Commands are applied here at once too,
  // so a key press shows without waiting; the service's answer then replaces the local copy.
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('hudtv.' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('hudtv.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var state = { settings: Core.normalizeSettings(store.get('settings')), timer: Core.normalizeTimer(store.get('timer')) };
  var serviceOk = false, chatStatus = { status: 'off', detail: '' };

  function now() { return Date.now(); }
  function timerFromView(v) {
    var t = Core.newTimer(), n = now();
    t.running = !!v.running; t.finished = !!v.finished; t.splits = (v.splits || []).slice();
    if (t.running) t.startedAt = n - v.elapsed; else t.acc = v.elapsed;
    return t;
  }
  function takeState(s) {
    if (!s) return;
    if (s.settings) { state.settings = Core.normalizeSettings(s.settings); store.set('settings', state.settings); applySettings(); }
    if (s.timer) { state.timer = timerFromView(s.timer); store.set('timer', state.timer); renderTimer(true); }
    if (s.chat) { chatStatus = s.chat; renderChatStatus(); }
  }

  function cmd(c) {
    var what = Core.apply(state, c, now());
    if (what === 'settings') { store.set('settings', state.settings); applySettings(); }
    if (what === 'timer') { store.set('timer', state.timer); renderTimer(true); }
    if (serviceOk) luna('cmd' + (c.t === 'timer' ? 't' : c.k), SVC + 'cmd', c, function (r) { if (r && r.state) takeState(r.state); });
    return what;
  }
  function set(k, v) { return cmd({ t: 'set', k: k, v: v }); }
  function S(k) { return Core.get(state.settings, k); }

  // ---------- HDMI ----------
  var port = state.settings.hdmi;
  function showHdmi(p) {
    port = p;
    var host = $('hdmi');
    host.innerHTML = '';
    var v = document.createElement('video');
    v.autoplay = true;
    var s = document.createElement('source');
    s.setAttribute('type', 'service/webos-external');
    s.setAttribute('src', 'ext://hdmi:' + p);
    v.appendChild(s);
    host.appendChild(v);
  }
  function releaseHdmi() { $('hdmi').innerHTML = ''; }
  function pickInput(cb) {
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; cb(state.settings.hdmi); } }, 2000);
    luna('pick', SVC + 'pickInput', {}, function (r) { if (done) return; done = true; clearTimeout(t); cb(r && r.port >= 1 && r.port <= 4 ? r.port : state.settings.hdmi); });
  }

  // Keep the TV from starting its screen saver while a game is on.
  function blockScreenSaver() {
    luna('ss', 'luna://com.webos.service.tvpower/power/registerScreenSaverRequest', { subscribe: true, clientName: 'com.tk.hudtv' }, function (r) {
      if (r && r.timestamp) luna('ssr', 'luna://com.webos.service.tvpower/power/responseScreenSaverRequest', { clientName: 'com.tk.hudtv', ack: false, timestamp: r.timestamp });
    });
  }

  // ---------- Toast ----------
  var toastTimer = null;
  function toast(text, ms) {
    var el = $('toast');
    el.textContent = text;
    el.className = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'hide'; }, ms || 2200);
  }

  // ---------- Crosshair ----------
  var SIZE = { s: 0.7, m: 1, l: 1.4, xl: 1.9 };
  function xhairSvg(st, color, sizeKey, opacity) {
    var c = 960, m = 540, k = SIZE[sizeKey] || 1, w = Math.max(2, Math.round(3 * k)), g = Math.round(6 * k), L = Math.round(16 * k), parts = [];
    function line(x1, y1, x2, y2) { parts.push('L' + [x1, y1, x2, y2].join(',')); }
    function dot(r) { parts.push('D' + r); }
    function ring(r) { parts.push('R' + r); }
    if (st === 'cross' || st === 'crossdot' || st === 'tee') {
      if (st !== 'tee') line(c, m - g - L, c, m - g);
      line(c, m + g, c, m + g + L); line(c - g - L, m, c - g, m); line(c + g, m, c + g + L, m);
    }
    if (st === 'dot') dot(Math.max(3, Math.round(4 * k)));
    if (st === 'crossdot' || st === 'tee') dot(Math.max(2, Math.round(2.2 * k)));
    if (st === 'circle') { ring(Math.round(15 * k)); dot(Math.max(2, Math.round(2 * k))); }
    if (st === 'chevron') parts.push('V' + Math.round(13 * k));
    function draw(stroke, sw, fill, extra) {
      var out = '';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], kind = p.charAt(0), v = p.slice(1);
        if (kind === 'L') { var a = v.split(','); out += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + a[2] + '" y2="' + a[3] + '" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="square"/>'; }
        if (kind === 'D') out += '<circle cx="' + c + '" cy="' + m + '" r="' + (+v + extra) + '" fill="' + fill + '"/>';
        if (kind === 'R') out += '<circle cx="' + c + '" cy="' + m + '" r="' + v + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '"/>';
        if (kind === 'V') out += '<polyline points="' + (c - v) + ',' + (m + +v) + ' ' + c + ',' + m + ' ' + (c + +v) + ',' + (m + +v) + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="miter"/>';
      }
      return out;
    }
    // A thin dark outline first, so the mark stays visible on bright and dark scenes.
    return '<g opacity="' + opacity + '">' + draw('rgba(0,0,0,.75)', w + 3, 'rgba(0,0,0,.75)', 1.5) + draw(color, w, color, 0) + '</g>';
  }
  function renderXhair() {
    $('xhair').innerHTML = S('xhair.on') ? xhairSvg(S('xhair.style'), S('xhair.color'), S('xhair.size'), S('xhair.opacity')) : '';
  }

  // ---------- Timer ----------
  var lastTimerText = '';
  function renderTimer(force) {
    var el = $('timer'), t = state.timer;
    if (!S('timer.on')) { if (el.className.indexOf('hide') < 0) el.className = 'hide'; return; }
    var e = Core.elapsed(t, now()), cls = S('timer.pos') + (t.finished ? ' fin' : t.running ? ' run' : e > 0 ? ' pause' : '');
    if (el.className !== cls) el.className = cls;
    var txt = Core.fmt(e, S('timer.ms'));
    if (txt !== lastTimerText || force) {
      lastTimerText = txt;
      var dotAt = txt.lastIndexOf('.');
      $('tmain').innerHTML = dotAt > 0 ? esc(txt.slice(0, dotAt)) + '<small>.' + esc(txt.slice(dotAt + 1)) + '</small>' : esc(txt);
    }
    if (force) {
      var sp = t.splits, h = '';
      if (S('timer.splits')) {
        for (var i = Math.max(0, sp.length - 4); i < sp.length; i++) {
          h += '<div>' + (i + 1) + '. ' + esc(Core.fmt(sp[i], S('timer.ms'))) + '<span class="seg">+' + esc(Core.fmt(sp[i] - (i ? sp[i - 1] : 0), S('timer.ms'))) + '</span></div>';
        }
      }
      $('tsplits').innerHTML = h;
    }
  }
  setInterval(function () { renderTimer(false); }, 50);

  function timerKey(a) {
    var before = state.timer.splits.length, wasRunning = state.timer.running, e0 = Core.elapsed(state.timer, now());
    if (cmd({ t: 'timer', a: a }) !== 'timer') return;
    if (!S('timer.on')) set('timer.on', true);
    if (a === 'split') toast(!wasRunning ? (e0 > 0 ? T.resumed : T.start) : f(T.split, before + 1), 1400);
    if (a === 'pause') toast(state.timer.running ? T.resumed : T.paused, 1400);
    if (a === 'finish') toast(T.finished, 1800);
    if (a === 'undo') toast(T.undo, 1400);
    if (a === 'reset') toast(T.reset, 1400);
  }

  // ---------- Chat ----------
  var chatMsgs = 0;
  function addChat(m) {
    var list = $('chatlist');
    var d = document.createElement('div');
    d.className = 'msg';
    var h = '';
    if (m.paid) h += '<span class="paid">' + esc(m.paid) + '</span>';
    h += '<span class="who" style="color:' + (m.color && /^#[0-9a-fA-F]{6}$/.test(m.color) ? m.color : nameColor(m.name)) + '">' + esc(m.name) + '</span>';
    var body = '';
    for (var i = 0; i < m.parts.length; i++) {
      var p = m.parts[i];
      if (p.img && /^https:\/\/[^"'<>\s]+$/.test(p.img)) body += '<img src="' + esc(p.img) + '" alt="' + esc(p.alt || '') + '">';
      else if (p.t) body += esc(p.t);
    }
    h += m.action ? '<span class="act">' + body + '</span>' : body;
    d.innerHTML = h;
    list.appendChild(d);
    chatMsgs++;
    while (list.childNodes.length > 14) list.removeChild(list.firstChild);
    var fade = S('chat.fade');
    if (fade > 0) {
      setTimeout(function () { d.className = 'msg gone'; }, fade * 1000);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, fade * 1000 + 1400);
    }
  }
  var PALETTE = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac', '#63e6be', '#a9e34b'];
  function nameColor(n) { var x = 0; for (var i = 0; i < n.length; i++) x = (x * 31 + n.charCodeAt(i)) | 0; return PALETTE[Math.abs(x) % PALETTE.length]; }

  function renderChatStatus() {
    var src = S('chat.src'), ch = S('chat.channel'), st = src === 'twitch' ? twitch.status : chatStatus.status, el = $('chatst');
    if (!ch) { el.textContent = T.chatNoName; return; }
    if (src === 'twitch' && !Chat.twitchChannel(ch)) { el.textContent = T.chatBadTw; return; }
    var label = (src === 'twitch' ? 'Twitch #' + Chat.twitchChannel(ch) : 'YouTube ' + ch);
    // Once connected and messages arrive, the status line steps aside.
    el.textContent = st === 'live' && chatMsgs ? '' : label + (T.st[st] ? ' · ' + T.st[st] : '');
  }

  // Twitch: anonymous read-only IRC over WebSocket (no account or key needed).
  var twitch = { ws: null, status: 'off', channel: '', retry: 0, timer: null };
  function twitchStop() {
    clearTimeout(twitch.timer);
    twitch.channel = '';
    if (twitch.ws) { var w = twitch.ws; twitch.ws = null; try { w.onclose = null; w.close(); } catch (e) {} }
    twitch.status = 'off';
  }
  function twitchStart(ch) {
    twitchStop();
    twitch.channel = ch;
    twitch.status = 'connecting';
    renderChatStatus();
    var ws;
    try { ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443'); } catch (e) { twitchRetry(); return; }
    twitch.ws = ws;
    ws.onopen = function () {
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send('PASS SCHMOOPIIE');
      ws.send('NICK justinfan' + (10000 + Math.floor(Math.random() * 80000)));
      ws.send('JOIN #' + ch);
    };
    ws.onmessage = function (ev) {
      var lines = String(ev.data).split('\r\n');
      for (var i = 0; i < lines.length; i++) {
        var p = Chat.parseTwitch(lines[i]);
        if (!p) continue;
        if (p.type === 'ping') ws.send('PONG :' + p.arg);
        else if (p.type === 'joined') { twitch.retry = 0; if (twitch.status !== 'live') { twitch.status = 'live'; renderChatStatus(); } }
        else if (p.type === 'msg') { twitch.status = 'live'; addChat(p); renderChatStatus(); }
      }
    };
    ws.onclose = function () { if (twitch.ws === ws) { twitch.ws = null; twitchRetry(); } };
    ws.onerror = function () {};
  }
  function twitchRetry() {
    var ch = twitch.channel;
    twitch.status = 'error';
    renderChatStatus();
    twitch.retry = Math.min(twitch.retry + 1, 6);
    clearTimeout(twitch.timer);
    twitch.timer = setTimeout(function () { if (twitch.channel === ch) twitchStart(ch); }, 2000 * twitch.retry);
  }

  var chatKey = '';
  function syncChat() {
    var on = S('chat.on'), src = S('chat.src'), ch = S('chat.channel');
    var el = $('chat');
    el.className = on ? S('chat.pos') + ' ' + S('chat.size') : 'hide';
    el.style.backgroundColor = 'rgba(8,10,14,' + S('chat.bg') + ')';
    var k = on ? src + '|' + ch : '';
    if (k !== chatKey) {
      chatKey = k;
      $('chatlist').innerHTML = '';
      chatMsgs = 0;
      var tch = Chat.twitchChannel(ch);
      if (on && src === 'twitch' && tch) twitchStart(tch); else twitchStop();
    }
    renderChatStatus();
  }

  function applySettings() {
    if (state.settings.hdmi !== port && $('hdmi').firstChild) showHdmi(state.settings.hdmi);
    renderXhair();
    renderTimer(true);
    syncChat();
    if (menu.open) renderMenu();
  }

  // ---------- Menu ----------
  var menu = { open: false, i: 0, rows: [] };
  function pct(v) { return Math.round(v * 100) + '%'; }
  function rowSet(label, key, show) { return { label: label, key: key, value: function () { return show(S(key)); } }; }
  function onOff(v) { return v ? T.on : T.off; }
  function buildRows() {
    var r = [];
    r.push({ sec: T.secX });
    r.push(rowSet(T.show, 'xhair.on', onOff));
    r.push(rowSet(T.style, 'xhair.style', function (v) { return T.styles[v] || v; }));
    r.push({ label: T.color, key: 'xhair.color', value: function () { return '<span class="sw" style="background:' + S('xhair.color') + '"></span>'; }, html: true });
    r.push(rowSet(T.size, 'xhair.size', function (v) { return v.toUpperCase(); }));
    r.push(rowSet(T.opacity, 'xhair.opacity', pct));
    r.push({ sec: T.secT });
    r.push(rowSet(T.show, 'timer.on', onOff));
    r.push(rowSet(T.pos, 'timer.pos', function (v) { return T.posT[v]; }));
    r.push(rowSet(T.ms, 'timer.ms', onOff));
    r.push(rowSet(T.splits, 'timer.splits', onOff));
    r.push({ label: T.startSplit, act: function () { timerKey('split'); } });
    r.push({ label: T.pause, act: function () { timerKey('pause'); } });
    r.push({ label: T.finish, act: function () { timerKey('finish'); } });
    r.push({ label: T.undoSplit, act: function () { timerKey('undo'); } });
    r.push({ label: T.resetT, act: function () { timerKey('reset'); } });
    r.push({ sec: T.secC });
    r.push(rowSet(T.show, 'chat.on', onOff));
    r.push(rowSet(T.src, 'chat.src', function (v) { return v === 'twitch' ? T.tw : T.yt; }));
    r.push({ label: T.channel, act: editChannel, value: function () { return esc(S('chat.channel') || '—'); }, html: true });
    r.push(rowSet(T.pos, 'chat.pos', function (v) { return T.posC[v]; }));
    r.push(rowSet(T.textSize, 'chat.size', function (v) { return v.toUpperCase(); }));
    r.push(rowSet(T.bg, 'chat.bg', function (v) { return v ? pct(v) : T.none; }));
    r.push(rowSet(T.fade, 'chat.fade', function (v) { return v ? f(T.sec, v) : T.never; }));
    r.push({ sec: T.secG });
    r.push(rowSet(T.hdmi, 'hdmi', function (v) { return 'HDMI ' + v; }));
    r.push({ label: T.phone, act: function () { showPhone(false); } });
    r.push({ label: T.phoneNew, act: function () { showPhone(true); } });
    r.push({ label: T.keys, act: function () { toggleMenu(false); showHelp(true); } });
    r.push({ label: T.exit, act: function () { toggleMenu(false); exitApp(); } });
    return r;
  }
  function focusable() { var o = []; for (var i = 0; i < menu.rows.length; i++) if (!menu.rows[i].sec) o.push(i); return o; }
  function renderMenu() {
    var h = '', foc = focusable(), sel = foc[menu.i];
    // Keep the focused row in view: show a window of rows around it.
    var start = 0, maxRows = 21;
    if (menu.rows.length > maxRows) start = Math.max(0, Math.min(menu.rows.length - maxRows, sel - 10));
    for (var i = start; i < Math.min(menu.rows.length, start + maxRows); i++) {
      var r = menu.rows[i];
      if (r.sec) { h += '<div class="sec">' + esc(r.sec) + '</div>'; continue; }
      var v = r.value ? r.value() : '';
      h += '<div class="row' + (i === sel ? ' focus' : '') + (r.act && !r.key ? ' act' : '') + '" data-i="' + i + '">' + esc(r.label) + '<span class="v">' + (r.html ? v : esc(v)) + '</span></div>';
    }
    $('mlist').innerHTML = h;
    $('mhint').textContent = T.menuHint;
  }
  function toggleMenu(on) {
    menu.open = on;
    if (on) { menu.rows = buildRows(); if (menu.i >= focusable().length) menu.i = 0; renderMenu(); }
    $('menu').className = on ? '' : 'hide';
  }
  function menuKey(k) {
    var foc = focusable(), r = menu.rows[foc[menu.i]];
    if (k === K.UP) menu.i = (menu.i - 1 + foc.length) % foc.length;
    else if (k === K.DOWN) menu.i = (menu.i + 1) % foc.length;
    else if ((k === K.LEFT || k === K.RIGHT) && r.key) set(r.key, Core.cycle(state.settings, r.key, k === K.LEFT ? -1 : 1));
    else if (k === K.OK) { if (r.act) r.act(); else if (r.key) set(r.key, Core.cycle(state.settings, r.key, 1)); }
    else if (k === K.BACK) { toggleMenu(false); return; }
    else return;
    if (menu.open) renderMenu();
  }
  // Magic Remote pointer: click a row.
  $('mlist').addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== this && !el.getAttribute('data-i')) el = el.parentNode;
    if (!el || el === this) return;
    var idx = +el.getAttribute('data-i'), foc = focusable();
    menu.i = Math.max(0, foc.indexOf(idx));
    menuKey(K.OK);
  });

  // Channel name: a text field that brings up the TV's keyboard.
  var editing = false;
  function editChannel() {
    var inp = $('chin');
    inp.value = S('chat.channel');
    inp.className = 'show';
    inp.placeholder = T.typeHint;
    editing = true;
    toast(T.typeHint, 4000);
    setTimeout(function () { inp.focus(); }, 50);
  }
  function endEdit(save) {
    var inp = $('chin');
    if (!editing) return;
    editing = false;
    inp.className = '';
    inp.blur();
    if (save) { set('chat.channel', inp.value); if (!S('chat.on')) set('chat.on', true); }
    if (menu.open) renderMenu();
  }
  $('chin').addEventListener('keydown', function (e) {
    if (e.keyCode === K.OK) { endEdit(true); e.preventDefault(); e.stopPropagation(); }
    else if (e.keyCode === K.BACK) { endEdit(false); e.preventDefault(); e.stopPropagation(); }
  });
  $('chin').addEventListener('blur', function () { if (editing) endEdit(true); });

  // ---------- Cards ----------
  var card = '';
  function closeCards() { $('help').className = 'card hide'; $('qrcard').className = 'card hide'; card = ''; }
  var helpTimer = null;
  function showHelp(stay) {
    function row(icon, text) { return '<div><span>' + icon + '</span><span>' + esc(text) + '</span></div>'; }
    function dotc(c) { return '<span class="kd" style="background:' + c + '"></span>'; }
    function kc(t) { return '<span class="kc">' + t + '</span>'; }
    $('help').innerHTML = '<h2>HUD<b>tv</b> · ' + esc(T.keysTitle) + '</h2><div class="keys">' +
      row(dotc('#e53935'), T.kRed) + row(dotc('#43a047'), T.kGreen) + row(dotc('#fdd835'), T.kYellow) + row(dotc('#1e88e5'), T.kBlue) +
      row(kc('0'), T.k0) + row(kc('1–4'), T.k14) + row(kc('OK'), T.kOk) + row(kc('↩'), T.kBack) + '</div><div class="foot">' + esc(T.kPlay) + '</div>';
    $('help').className = 'card';
    card = 'help';
    clearTimeout(helpTimer);
    if (!stay) helpTimer = setTimeout(function () { if (card === 'help') closeCards(); }, 9000);
  }
  function showPhone(fresh) {
    toggleMenu(false);
    $('qrtitle').textContent = '· ' + T.phoneTitle;
    $('qr').innerHTML = '';
    $('qrtext').textContent = '…';
    $('qrurl').textContent = '';
    $('qrfoot').textContent = T.phoneFoot;
    $('qrcard').className = 'card';
    card = 'qr';
    luna('phone', SVC + 'phoneInfo', fresh ? { newKey: true } : {}, function (r) {
      if (!r || !r.url) { $('qrtext').textContent = r && r.returnValue === false ? T.noSvc : T.phoneNoIp; $('qr').style.display = 'none'; return; }
      $('qr').style.display = '';
      try { var q = window.qrcode(0, 'M'); q.addData(r.url); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); } catch (e) {}
      $('qrtext').textContent = T.phoneText;
      $('qrurl').textContent = r.url;
      if (fresh) toast(T.phoneNewDone, 4000);
    });
  }

  // ---------- Leaving ----------
  function exitApp() {
    releaseHdmi();
    twitchStop();
    luna('exit', SVC + 'showInput', { port: port }, function () {});
    // If the HDMI screen does not come up (no service), close the app anyway.
    setTimeout(function () { try { window.close(); } catch (e) {} }, 2500);
  }

  // ---------- Keys ----------
  var pending = { yellow: 0, back: 0 };
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (editing) return;
    if (card) {
      if (k === K.OK || k === K.BACK) { closeCards(); e.preventDefault(); return; }
      if (card === 'help') closeCards(); else return;   // the key help steps aside for any other key
    }
    if (menu.open) { menuKey(k); if (k === K.BACK || k === K.OK || (k >= 37 && k <= 40)) e.preventDefault(); return; }
    var t = now();
    if (k === K.RED || k === K.PLAY) timerKey('split');
    else if (k === K.GREEN || k === K.PAUSE || k === K.PLAYPAUSE) timerKey('pause');
    else if (k === K.YELLOW) {
      if (t - pending.yellow < 3000) { pending.yellow = 0; timerKey('reset'); }
      else if (state.timer.running || Core.elapsed(state.timer, t) > 0 || state.timer.splits.length) { pending.yellow = t; toast(T.resetQ, 3000); }
    } else if (k === K.BLUE) { set('chat.on', !S('chat.on')); }
    else if (k === K.ZERO) { set('xhair.on', !S('xhair.on')); }
    else if (k >= 49 && k <= 52) { set('hdmi', k - 48); showHdmi(k - 48); toast('HDMI ' + (k - 48), 1500); }
    else if (k === K.OK) toggleMenu(true);
    else if (k === K.BACK) {
      if (t - pending.back < 3000) { pending.back = 0; exitApp(); } else { pending.back = t; toast(T.exitQ, 3000); }
    } else return;
    e.preventDefault();
  });

  // ---------- Start ----------
  function subscribe() {
    var answered = false;
    var t = setTimeout(function () { if (!answered && !serviceOk) toast(T.noSvc, 6000); }, 5000);
    luna('sub', SVC + 'subscribe', { subscribe: true }, function (r) {
      answered = true;
      clearTimeout(t);
      if (!r || r.returnValue === false) { serviceOk = false; setTimeout(subscribe, 5000); return; }
      serviceOk = true;
      if (r.state) { takeState(r.state); if (!firstState) { firstState = true; if (!started) { clearTimeout(startWait); start(); } } }
      if (r.settings) takeState({ settings: r.settings });
      if (r.timer) takeState({ timer: r.timer });
      if (r.chat) { chatStatus = r.chat; renderChatStatus(); }
      if (r.messages && S('chat.on') && S('chat.src') === 'youtube') { for (var i = 0; i < r.messages.length; i++) addChat(r.messages[i]); renderChatStatus(); }
    });
  }

  // Show the HDMI picture once the saved settings are in (or after a short wait), on the input that has a device.
  var started = false, firstState = false, startWait = null;
  function start() {
    started = true;
    pickInput(function (p) {
      if (p !== state.settings.hdmi) set('hdmi', p);
      showHdmi(p);
    });
    blockScreenSaver();
  }
  function startWhenReady() {
    started = false;
    clearTimeout(startWait);
    if (firstState) { start(); return; }
    startWait = setTimeout(function () { if (!started) start(); }, 2500);
  }

  $('mver').textContent = 'v' + VERSION;
  applySettings();
  subscribe();
  startWhenReady();
  showHelp(false);

  var lastResume = 0;
  function resumed() {
    if (now() - lastResume < 1500) return;
    lastResume = now();
    if (!$('hdmi').firstChild) startWhenReady();
    if (!serviceOk) subscribe();
  }
  document.addEventListener('webOSRelaunch', resumed);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) resumed(); });
})();
