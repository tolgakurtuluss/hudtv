// HUDtv service state: settings, timer, YouTube chat and the phone key, saved on the TV.
// Kept apart from index.js (which needs the TV's webos-service module) so it can be tested anywhere.
// Plain ES5 for Node.js 0.12 (webOS 3) and later.
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var HudCore = require('./hudcore');
var YouTubeChat = require('./youtube').YouTubeChat;

function newKey() { return crypto.randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14); }

// opts: { dirs: [writable dir candidates], log, now(), ytRequest (tests) }
function Hub(opts) {
  var self = this;
  this.log = opts.log || function () {};
  this.now = opts.now || function () { return Date.now(); };
  this.listeners = [];
  this.file = null;
  var saved = this.load(opts.dirs || []);
  this.state = { settings: HudCore.normalizeSettings(saved && saved.settings), timer: HudCore.normalizeTimer(saved && saved.timer) };
  // A run that was going when the TV service stopped continues from where it was saved (time spent off counts, like a wall clock).
  this.key = saved && typeof saved.key === 'string' && saved.key.length >= 10 ? saved.key : newKey();
  this.chat = { status: 'off', detail: '' };
  this.yt = new YouTubeChat({
    log: this.log, request: opts.ytRequest,
    onStatus: function (s, d) { self.chat = { status: s, detail: d }; self.emit({ chat: self.chat }); },
    onMessages: function (list) { self.emit({ messages: list }); }
  });
  this.saveTimer = null;
  if (!saved) this.save();
}

Hub.prototype.load = function (dirs) {
  for (var i = 0; i < dirs.length; i++) {
    var f = path.join(dirs[i], 'hudtv-settings.json');
    try {
      var j = JSON.parse(fs.readFileSync(f, 'utf8'));
      this.file = f;
      return j;
    } catch (e) {}
  }
  // Nothing saved yet: use the first folder we can write to.
  for (var k = 0; k < dirs.length; k++) {
    try {
      fs.writeFileSync(path.join(dirs[k], '.hudtv-write-test'), '1');
      fs.unlinkSync(path.join(dirs[k], '.hudtv-write-test'));
      this.file = path.join(dirs[k], 'hudtv-settings.json');
      break;
    } catch (e) {
      try { fs.mkdirSync(dirs[k]); k--; continue; } catch (e2) {}
    }
  }
  return null;
};

Hub.prototype.save = function () {
  var self = this;
  clearTimeout(this.saveTimer);
  this.saveTimer = setTimeout(function () {
    if (!self.file) return;
    var data = JSON.stringify({ v: 1, key: self.key, settings: self.state.settings, timer: self.state.timer });
    try { fs.writeFileSync(self.file + '.tmp', data); fs.renameSync(self.file + '.tmp', self.file); } catch (e) { self.log('save failed: ' + e.message); }
  }, 400);
};

Hub.prototype.view = function () {
  return { settings: this.state.settings, timer: HudCore.timerView(this.state.timer, this.now()), chat: this.chat, schema: this.schemaValues() };
};

Hub.prototype.schemaValues = function () {
  var o = {};
  for (var k in HudCore.SCHEMA) if (HudCore.SCHEMA.hasOwnProperty(k) && HudCore.SCHEMA[k].values) o[k] = HudCore.SCHEMA[k].values;
  return o;
};

Hub.prototype.on = function (fn) { this.listeners.push(fn); };
Hub.prototype.off = function (fn) { this.listeners = this.listeners.filter(function (f) { return f !== fn; }); };
Hub.prototype.emit = function (payload) {
  for (var i = 0; i < this.listeners.length; i++) { try { this.listeners[i](payload); } catch (e) { this.log('listener: ' + e.message); } }
};

Hub.prototype.apply = function (cmd) {
  var before = this.chatKey();
  var what = HudCore.apply(this.state, cmd, this.now());
  if (what) {
    this.save();
    if (what === 'timer') this.emit({ timer: HudCore.timerView(this.state.timer, this.now()) });
    else this.emit({ settings: this.state.settings });
    if (this.chatKey() !== before) this.syncChat();
  }
  return this.view();
};

// YouTube chat runs in the service; Twitch runs in the app (WebSocket), so the service only reports "off" for it.
Hub.prototype.chatKey = function () {
  var c = this.state.settings.chat;
  return c.on && c.src === 'youtube' && c.channel ? 'yt|' + c.channel : '';
};

Hub.prototype.syncChat = function () {
  var k = this.chatKey();
  if (k === this.runningChat) return;
  this.runningChat = k;
  if (k) { this.log('youtube chat: ' + this.state.settings.chat.channel); this.yt.start(this.state.settings.chat.channel); } else this.yt.stop();
};

Hub.prototype.stopChat = function () { this.runningChat = ''; this.yt.stop(); };

Hub.prototype.checkKey = function (k) {
  if (typeof k !== 'string' || k.length !== this.key.length) return false;
  var d = 0;
  for (var i = 0; i < k.length; i++) d |= k.charCodeAt(i) ^ this.key.charCodeAt(i);
  return d === 0;
};

Hub.prototype.newKey = function () { this.key = newKey(); this.save(); return this.key; };

module.exports = { Hub: Hub };
