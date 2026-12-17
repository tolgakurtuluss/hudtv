// HUDtv tests without a TV. Plain ES5 so it also runs on Node.js 0.12 (the webOS 3 runtime).
// Run with: npm test (copies shared/ into app/ and service/ first).
'use strict';
var assert = require('assert');
var path = require('path');
var fs = require('fs');
var os = require('os');
var http = require('http');

var root = path.join(__dirname, '..');
var Core = require(path.join(root, 'shared/hudcore.js'));
var Chat = require(path.join(root, 'shared/chat.js'));
var Hub = require(path.join(root, 'service/hub.js')).Hub;
var YouTubeChat = require(path.join(root, 'service/youtube.js')).YouTubeChat;
var phone = require(path.join(root, 'service/phone.js'));

var tests = [], asyncTests = [];
function test(name, fn) { tests.push([name, fn]); }
function atest(name, fn) { asyncTests.push([name, fn]); }

// ---------- settings ----------
test('defaults are complete and valid', function () {
  var d = Core.defaults();
  Core.KEYS.forEach(function (k) { assert.notStrictEqual(Core.clean(k, Core.get(d, k)), undefined, k); });
});
test('normalize drops bad values and keeps good ones', function () {
  var s = Core.normalizeSettings({ xhair: { style: 'dot', size: 'huge', color: 'javascript:alert(1)' }, chat: { channel: '  shroud  ' }, hdmi: '3', junk: 1 });
  assert.strictEqual(s.xhair.style, 'dot');
  assert.strictEqual(s.xhair.size, 'm');
  assert.strictEqual(s.xhair.color, '#39ff14');
  assert.strictEqual(s.chat.channel, 'shroud');
  assert.strictEqual(s.hdmi, 3);
  assert.strictEqual(s.junk, undefined);
});
test('set command validates', function () {
  var st = { settings: Core.defaults(), timer: Core.newTimer() };
  assert.strictEqual(Core.apply(st, { t: 'set', k: 'xhair.on', v: false }, 0), 'settings');
  assert.strictEqual(Core.apply(st, { t: 'set', k: 'xhair.on', v: false }, 0), '');
  assert.strictEqual(Core.apply(st, { t: 'set', k: 'timer.pos', v: 'middle' }, 0), '');
  assert.strictEqual(Core.apply(st, { t: 'set', k: '__proto__.x', v: 1 }, 0), '');
  assert.strictEqual(Core.apply(st, { t: 'set', k: 'chat.channel', v: new Array(200).join('a') }, 0), '');
  assert.strictEqual(Core.apply(st, { t: 'set', k: 'chat.bg', v: '0.6' }, 0), 'settings');
  assert.strictEqual(st.settings.chat.bg, 0.6);
});
test('cycle walks through values both ways', function () {
  var s = Core.defaults();
  assert.strictEqual(Core.cycle(s, 'hdmi', 1), 2);
  assert.strictEqual(Core.cycle(s, 'hdmi', -1), 4);
  assert.strictEqual(Core.cycle(s, 'xhair.on', 1), false);
});

// ---------- timer ----------
test('timer: start, split, pause, resume, finish, undo, reset', function () {
  var st = { settings: Core.defaults(), timer: Core.newTimer() };
  function a(x, t) { return Core.apply(st, { t: 'timer', a: x }, t); }
  assert.strictEqual(a('pause', 0), '', 'pause before start does nothing');
  assert.strictEqual(a('split', 1000), 'timer');            // start
  assert.strictEqual(Core.elapsed(st.timer, 3500), 2500);
  a('split', 3500);                                          // split 1 at 2.5 s
  a('pause', 5000);                                          // paused at 4 s
  assert.strictEqual(Core.elapsed(st.timer, 9000), 4000);
  a('pause', 10000);                                         // resume
  assert.strictEqual(Core.elapsed(st.timer, 11000), 5000);
  a('split', 11000);                                         // split 2 at 5 s
  a('finish', 12000);                                        // finish at 6 s
  assert.deepEqual(st.timer.splits, [2500, 5000, 6000]);
  assert.strictEqual(Core.elapsed(st.timer, 99999), 6000);
  assert.strictEqual(a('split', 13000), '', 'no splits after finish');
  a('undo', 14000);                                          // back to running at 6 s
  assert.strictEqual(st.timer.running, true);
  assert.strictEqual(Core.elapsed(st.timer, 15000), 7000);
  a('reset', 16000);
  assert.strictEqual(Core.elapsed(st.timer, 20000), 0);
  assert.strictEqual(st.timer.splits.length, 0);
});
test('timer view lets a client keep counting', function () {
  var t = Core.newTimer();
  Core.apply({ settings: Core.defaults(), timer: t }, { t: 'timer', a: 'split' }, 100);
  var v = Core.timerView(t, 600);
  assert.strictEqual(v.elapsed, 500);
  assert.strictEqual(v.running, true);
});
test('format', function () {
  assert.strictEqual(Core.fmt(0, true), '0:00.00');
  assert.strictEqual(Core.fmt(65432, true), '1:05.43');
  assert.strictEqual(Core.fmt(3723450, true), '1:02:03.45');
  assert.strictEqual(Core.fmt(3723450, false), '1:02:03');
});
test('saved timer is normalized', function () {
  var t = Core.normalizeTimer({ running: true, startedAt: 'x', acc: -5, splits: [1, 'a', 3] });
  assert.strictEqual(t.running, false);
  assert.strictEqual(t.acc, 0);
  assert.deepEqual(t.splits, [1, 3]);
});

// ---------- Twitch ----------
test('twitch channel names', function () {
  assert.strictEqual(Chat.twitchChannel('#Shroud'), 'shroud');
  assert.strictEqual(Chat.twitchChannel('https://www.twitch.tv/xQc'), 'xqc');
  assert.strictEqual(Chat.twitchChannel('a b'), '');
  assert.strictEqual(Chat.twitchChannel('ab'), '');
});
test('twitch PRIVMSG with tags and emotes', function () {
  var line = '@badge-info=;badges=moderator/1;color=#1E90FF;display-name=Ayşe\\sK;emotes=25:0-4,12-16;id=abc :ayse!ayse@ayse.tmi.twitch.tv PRIVMSG #shroud :Kappa hello Kappa';
  var m = Chat.parseTwitch(line);
  assert.strictEqual(m.type, 'msg');
  assert.strictEqual(m.name, 'Ayşe K');
  assert.strictEqual(m.color, '#1E90FF');
  assert.strictEqual(m.mod, true);
  assert.strictEqual(m.parts.length, 3);
  assert.strictEqual(m.parts[0].img, 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0');
  assert.strictEqual(m.parts[1].t, ' hello ');
  assert.strictEqual(m.parts[2].alt, 'Kappa');
});
test('twitch emote positions count code points (emoji before an emote)', function () {
  var m = Chat.parseTwitch('@color=;display-name=x;emotes=25:4-8 :x!x@x PRIVMSG #c :\ud83d\ude00 a Kappa');
  assert.strictEqual(m.parts[0].t, '\ud83d\ude00 a ');
  assert.strictEqual(m.parts[1].alt, 'Kappa');
});
test('twitch PING, join, action, bad emote tags', function () {
  assert.deepEqual(Chat.parseTwitch('PING :tmi.twitch.tv'), { type: 'ping', arg: 'tmi.twitch.tv' });
  assert.strictEqual(Chat.parseTwitch(':justinfan1.tmi.twitch.tv 366 justinfan1 #c :End of /NAMES list').type, 'joined');
  var a = Chat.parseTwitch(':x!x@x PRIVMSG #c :\u0001ACTION waves\u0001');
  assert.strictEqual(a.action, true);
  assert.strictEqual(a.parts[0].t, 'waves');
  var b = Chat.parseTwitch('@emotes=25:0-999;display-name=y :y!y@y PRIVMSG #c :hi');
  assert.strictEqual(b.parts.length, 1);
  assert.strictEqual(Chat.parseTwitch(':tmi.twitch.tv 001 justinfan1 :Welcome'), null);
});
test('long messages are cut', function () {
  var m = Chat.parseTwitch(':x!x@x PRIVMSG #c :' + new Array(500).join('a'));
  assert.ok(m.parts[0].t.length <= 301);
});

// ---------- YouTube ----------
function ytPage(renderer) {
  return '<html><script>ytcfg.set({"INNERTUBE_API_KEY":"KEY123","INNERTUBE_CLIENT_VERSION":"2.20251201.01.00"});</script>' +
    '<script>window["ytInitialData"] = ' + JSON.stringify({ contents: renderer }) + ';</script></html>';
}
test('youtube targets', function () {
  assert.deepEqual(Chat.youtubeTarget('https://www.youtube.com/watch?v=jfKfPfyJRdk&t=3'), { video: 'jfKfPfyJRdk' });
  assert.deepEqual(Chat.youtubeTarget('https://youtu.be/jfKfPfyJRdk'), { video: 'jfKfPfyJRdk' });
  assert.deepEqual(Chat.youtubeTarget('youtube.com/live/jfKfPfyJRdk?si=x'), { video: 'jfKfPfyJRdk' });
  assert.deepEqual(Chat.youtubeTarget('@LofiGirl'), { handle: '@LofiGirl' });
  assert.deepEqual(Chat.youtubeTarget('https://www.youtube.com/@LofiGirl/live'), { handle: '@LofiGirl' });
  assert.deepEqual(Chat.youtubeTarget('jfKfPfyJRdk'), { video: 'jfKfPfyJRdk' });
  assert.strictEqual(Chat.youtubeTarget(''), null);
});
test('youtube live page → video id', function () {
  assert.strictEqual(Chat.liveVideoFromPage('<link rel="canonical" href="https://www.youtube.com/watch?v=jfKfPfyJRdk">'), 'jfKfPfyJRdk');
  assert.strictEqual(Chat.liveVideoFromPage('<link rel="canonical" href="https://www.youtube.com/@LofiGirl">'), '');
});
test('youtube live_chat page config', function () {
  var cfg = Chat.liveChatConfig(ytPage({ liveChatRenderer: { continuations: [{ invalidationContinuationData: { continuation: 'C0', timeoutMs: 5000 } }] } }));
  assert.strictEqual(cfg.apiKey, 'KEY123');
  assert.strictEqual(cfg.clientVersion, '2.20251201.01.00');
  assert.strictEqual(cfg.continuation, 'C0');
  assert.strictEqual(Chat.liveChatConfig(ytPage({ messageRenderer: { text: { runs: [{ text: 'Chat is disabled' }] } } })).error, 'nochat');
  assert.strictEqual(Chat.liveChatConfig(ytPage({ liveChatRenderer: { isReplay: true, continuations: [{ liveChatReplayContinuationData: { continuation: 'R' } }] } })).error, 'replay');
  // braces inside strings must not confuse the JSON cut
  var tricky = Chat.liveChatConfig(ytPage({ liveChatRenderer: { x: '}{"', continuations: [{ timedContinuationData: { continuation: 'C1', timeoutMs: 1 } }] } }));
  assert.strictEqual(tricky.continuation, 'C1');
});
var YT_POLL = {
  continuationContents: { liveChatContinuation: {
    continuations: [{ invalidationContinuationData: { continuation: 'C2', timeoutMs: 3000 } }],
    actions: [
      { addChatItemAction: { item: { liveChatTextMessageRenderer: { id: '1', authorName: { simpleText: 'Mert' }, message: { runs: [{ text: 'gg ' }, { emoji: { emojiId: '😀', shortcuts: [':grinning:'], image: { thumbnails: [{ url: 'https://yt3.ggpht.com/e.png' }] } } }] },
        authorBadges: [{ liveChatAuthorBadgeRenderer: { icon: { iconType: 'MODERATOR' } } }] } } } },
      { addChatItemAction: { item: { liveChatPaidMessageRenderer: { id: '2', authorName: { simpleText: 'Ece' }, purchaseAmountText: { simpleText: '₺50,00' }, message: { runs: [{ text: 'helal' }] } } } } },
      { addChatItemAction: { item: { liveChatViewerEngagementMessageRenderer: {} } } },
      { markChatItemAsDeletedAction: {} }
    ] } }
};
test('youtube poll response', function () {
  var r = Chat.parseLiveChat(YT_POLL);
  assert.strictEqual(r.continuation, 'C2');
  assert.strictEqual(r.timeoutMs, 3000);
  assert.strictEqual(r.messages.length, 2);
  assert.strictEqual(r.messages[0].name, 'Mert');
  assert.strictEqual(r.messages[0].mod, true);
  assert.strictEqual(r.messages[0].parts[1].img, 'https://yt3.ggpht.com/e.png');
  assert.strictEqual(r.messages[1].paid, '₺50,00');
  assert.strictEqual(Chat.parseLiveChat({}).continuation, null);
});

// ---------- service hub ----------
function tmpDir() { var d = path.join(os.tmpdir(), 'hudtv-test-' + process.pid + '-' + Math.floor(Math.random() * 1e9)); fs.mkdirSync(d); return d; }
atest('hub saves settings, timer and key, and reloads them', function (done) {
  var dir = tmpDir(), t = 1000;
  var hub = new Hub({ dirs: ['/nonexistent-dir/x', dir], now: function () { return t; } });
  assert.strictEqual(hub.file, path.join(dir, 'hudtv-settings.json'));
  var events = [];
  hub.on(function (e) { events.push(e); });
  hub.apply({ t: 'set', k: 'xhair.style', v: 'circle' });
  hub.apply({ t: 'timer', a: 'split' });
  t = 4000;
  assert.strictEqual(hub.view().timer.elapsed, 3000);
  assert.ok(events[0].settings && events[1].timer);
  setTimeout(function () {
    var hub2 = new Hub({ dirs: [dir], now: function () { return 5000; } });
    assert.strictEqual(hub2.state.settings.xhair.style, 'circle');
    assert.strictEqual(hub2.view().timer.elapsed, 4000);
    assert.strictEqual(hub2.key, hub.key);
    assert.ok(hub2.checkKey(hub.key));
    assert.ok(!hub2.checkKey(hub.key.slice(1) + 'x'));
    assert.ok(!hub2.checkKey(''));
    done();
  }, 600);
});

function fakeYouTube(pages) {
  var calls = [];
  function req(method, url, body, cb) {
    calls.push(method + ' ' + url);
    for (var k in pages) if (pages.hasOwnProperty(k) && url.indexOf(k) >= 0) { var p = pages[k]; setTimeout(function () { cb(null, 200, typeof p === 'function' ? p() : p); }, 1); return; }
    setTimeout(function () { cb(null, 404, ''); }, 1);
  }
  req.calls = calls;
  return req;
}
atest('youtube chat: @handle → live video → messages', function (done) {
  var req = fakeYouTube({
    '/@LofiGirl/live': '<link rel="canonical" href="https://www.youtube.com/watch?v=jfKfPfyJRdk">',
    '/live_chat?is_popout=1&v=jfKfPfyJRdk': ytPage({ liveChatRenderer: { continuations: [{ invalidationContinuationData: { continuation: 'C0', timeoutMs: 5000 } }] } }),
    'get_live_chat': JSON.stringify(YT_POLL)
  });
  var statuses = [];
  var yt = new YouTubeChat({ request: req, log: function () {}, onStatus: function (s) { statuses.push(s); }, onMessages: function (list) {
    assert.strictEqual(list.length, 2);
    assert.ok(req.calls[2].indexOf('POST https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?prettyPrint=false&key=KEY123') === 0);
    assert.deepEqual(statuses, ['connecting', 'live']);
    yt.stop();
    done();
  } });
  yt.start('@LofiGirl');
});
atest('youtube chat: channel not live is reported', function (done) {
  var req = fakeYouTube({ '/@quiet/live': '<link rel="canonical" href="https://www.youtube.com/@quiet">' });
  var yt = new YouTubeChat({ request: req, log: function () {}, onMessages: function () {}, onStatus: function (s) {
    if (s === 'notlive') { yt.stop(); done(); }
  } });
  yt.start('@quiet');
});
atest('youtube chat: hub starts and stops it with the settings', function (done) {
  var req = fakeYouTube({});
  var hub = new Hub({ dirs: [tmpDir()], ytRequest: req });
  hub.apply({ t: 'set', k: 'chat.src', v: 'youtube' });
  hub.apply({ t: 'set', k: 'chat.channel', v: 'jfKfPfyJRdk' });
  assert.strictEqual(hub.runningChat, undefined, 'chat still off');
  hub.apply({ t: 'set', k: 'chat.on', v: true });
  assert.strictEqual(hub.runningChat, 'yt|jfKfPfyJRdk');
  assert.strictEqual(hub.chat.status, 'connecting');
  hub.apply({ t: 'set', k: 'chat.src', v: 'twitch' });
  assert.strictEqual(hub.chat.status, 'off');
  done();
});

// ---------- phone server ----------
function call(port, method, p, body, cb) {
  var req = http.request({ host: '127.0.0.1', port: port, method: method, path: p, headers: { 'Accept-Language': 'tr-TR,tr;q=0.9', 'Content-Type': 'application/json' } }, function (res) {
    var s = '';
    res.on('data', function (c) { s += c; });
    res.on('end', function () { cb(res.statusCode, s); });
  });
  req.on('error', function (e) { cb(0, e.message); });
  if (body) req.write(body);
  req.end();
}
atest('phone server: key required, commands applied', function (done) {
  var hub = new Hub({ dirs: [tmpDir()] });
  var port = 18893 + Math.floor(Math.random() * 1000);
  var srv = phone.createPhoneServer({ port: port, log: function () {}, checkKey: function (k) { return hub.checkKey(k); }, getState: function () { return hub.view(); }, apply: function (c) { return hub.apply(c); } });
  setTimeout(function () {
    call(port, 'GET', '/?k=wrong', null, function (code, body) {
      assert.strictEqual(code, 403);
      assert.ok(body.indexOf('QR') >= 0);
      call(port, 'GET', '/?k=' + hub.key, null, function (code2, html) {
        assert.strictEqual(code2, 200);
        assert.ok(html.indexOf('Başlat / Ara') >= 0, 'Turkish page');
        call(port, 'POST', '/api/cmd?k=' + hub.key, JSON.stringify({ t: 'timer', a: 'split' }), function (code3, js) {
          assert.strictEqual(code3, 200);
          assert.strictEqual(JSON.parse(js).state.timer.running, true);
          call(port, 'POST', '/api/cmd?k=' + hub.key, '{bad', function (code4) {
            assert.strictEqual(code4, 400);
            call(port, 'GET', '/phone.js', null, function (code5, src) {
              assert.strictEqual(code5, 200);
              assert.ok(src.length > 500);
              srv.close();
              done();
            });
          });
        });
      });
    });
  }, 100);
});

// ---------- run ----------
var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log('ok   ' + t[0]); } catch (e) { failed++; console.log('FAIL ' + t[0] + '\n     ' + (e && e.stack || e)); }
});
(function next(i) {
  if (i >= asyncTests.length) {
    console.log((tests.length + asyncTests.length - failed) + '/' + (tests.length + asyncTests.length) + ' passed (node ' + process.version + ')');
    process.exit(failed ? 1 : 0);
  }
  var t = asyncTests[i], finished = false;
  var timer = setTimeout(function () { if (!finished) { finished = true; failed++; console.log('FAIL ' + t[0] + ' (timeout)'); next(i + 1); } }, 5000);
  try {
    t[1](function () { if (finished) return; finished = true; clearTimeout(timer); console.log('ok   ' + t[0]); next(i + 1); });
  } catch (e) { if (!finished) { finished = true; clearTimeout(timer); failed++; console.log('FAIL ' + t[0] + '\n     ' + (e && e.stack || e)); next(i + 1); } }
})(0);
