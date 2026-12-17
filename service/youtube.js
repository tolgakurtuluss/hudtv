// HUDtv: YouTube live chat reader (runs in the TV service; the app cannot call youtube.com because of CORS).
// Reads the same public pages a browser opens, so it needs no API key. YouTube can change these pages at any time.
// Plain ES5 for Node.js 0.12 (webOS 3) and later.
'use strict';
var https = require('https');
var urlLib = require('url');
var Chat = require('./chat');

var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
var MAX_BODY = 4 * 1024 * 1024;

// GET or POST with redirects; cb(err, status, text)
function request(method, url, body, cb, hops) {
  hops = hops || 0;
  var u = urlLib.parse(url);
  if (u.protocol !== 'https:' || !/(^|\.)youtube\.com$/.test(u.hostname)) { cb(new Error('blocked host')); return; }
  var headers = { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', 'Cookie': 'CONSENT=YES+cb; SOCS=CAI' };
  if (body) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(body); }
  var done = false;
  function finish(e, s, t) { if (!done) { done = true; cb(e, s, t); } }
  var req = https.request({ method: method, hostname: u.hostname, path: u.path, headers: headers }, function (res) {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 4) {
      res.resume();
      request(method === 'POST' && res.statusCode !== 307 ? 'GET' : method, urlLib.resolve(url, res.headers.location), method === 'POST' && res.statusCode === 307 ? body : null, finish, hops + 1);
      return;
    }
    var chunks = [], n = 0;
    res.on('data', function (c) { n += c.length; if (n > MAX_BODY) { req.abort(); finish(new Error('too large')); return; } chunks.push(c); });
    res.on('end', function () { finish(null, res.statusCode, Buffer.concat(chunks).toString('utf8')); });
    res.on('error', finish);
  });
  req.setTimeout(12000, function () { req.abort(); finish(new Error('timeout')); });
  req.on('error', finish);
  if (body) req.write(body);
  req.end();
}

// opts: { log, onMessages(list), onStatus(status, detail), request (tests) }
function YouTubeChat(opts) {
  this.opts = opts;
  this.req = opts.request || request;
  this.gen = 0;
  this.timer = null;
  this.status = 'off';
}

YouTubeChat.prototype.setStatus = function (s, d) {
  if (this.status === s && !d) return;
  this.status = s;
  this.opts.onStatus(s, d || '');
};

YouTubeChat.prototype.stop = function () {
  this.gen++;
  clearTimeout(this.timer);
  this.setStatus('off');
};

YouTubeChat.prototype.later = function (gen, ms, fn) {
  var self = this;
  clearTimeout(this.timer);
  this.timer = setTimeout(function () { if (gen === self.gen) fn(); }, ms);
};

YouTubeChat.prototype.start = function (input) {
  var self = this, gen = ++this.gen, target = Chat.youtubeTarget(input), fails = 0;
  clearTimeout(this.timer);
  if (!target) { this.setStatus('badname'); return; }
  this.setStatus('connecting');

  function retry(status, ms) {
    fails++;
    self.setStatus(status);
    self.later(gen, ms || Math.min(60000, 5000 * fails), resolve);
  }

  function resolve() {
    if (target.video) { openChat(target.video); return; }
    var page = target.handle ? 'https://www.youtube.com/' + target.handle + '/live' : 'https://www.youtube.com/channel/' + target.channel + '/live';
    self.req('GET', page, null, function (err, status, html) {
      if (gen !== self.gen) return;
      if (err || status !== 200) { self.opts.log('youtube: channel page ' + (err ? err.message : status)); retry(status === 404 ? 'badname' : 'error', status === 404 ? 120000 : 0); return; }
      var id = Chat.liveVideoFromPage(html);
      if (!id) { retry('notlive', 60000); return; }
      openChat(id);
    });
  }

  function openChat(id) {
    self.req('GET', 'https://www.youtube.com/live_chat?is_popout=1&v=' + id, null, function (err, status, html) {
      if (gen !== self.gen) return;
      if (err || status !== 200) { self.opts.log('youtube: live_chat ' + (err ? err.message : status)); retry('error'); return; }
      var cfg = Chat.liveChatConfig(html);
      if (cfg.error) { self.opts.log('youtube: ' + cfg.error + ' ' + (cfg.detail || '')); retry(cfg.error === 'replay' ? 'notlive' : 'nochat', 60000); return; }
      fails = 0;
      self.setStatus('live', id);
      poll(cfg, cfg.continuation, 0);
    });
  }

  function poll(cfg, token, polls) {
    var body = JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: cfg.clientVersion, hl: 'en', gl: 'US' } }, continuation: token });
    var url = 'https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?prettyPrint=false' + (cfg.apiKey ? '&key=' + encodeURIComponent(cfg.apiKey) : '');
    self.req('POST', url, body, function (err, status, text) {
      if (gen !== self.gen) return;
      var j = null;
      if (!err && status === 200) { try { j = JSON.parse(text); } catch (e) {} }
      if (!j) { self.opts.log('youtube: poll ' + (err ? err.message : status)); retry('error'); return; }
      var r = Chat.parseLiveChat(j);
      if (!r.continuation) { self.opts.log('youtube: chat ended'); retry('notlive', 30000); return; }
      fails = 0;
      if (self.status !== 'live') self.setStatus('live');
      if (r.messages.length) self.opts.onMessages(r.messages.slice(-30));
      var wait = Math.max(1500, Math.min(8000, r.timeoutMs || 4000));
      self.later(gen, wait, function () { poll(cfg, r.continuation, polls + 1); });
    });
  }

  resolve();
};

module.exports = { YouTubeChat: YouTubeChat, request: request };
