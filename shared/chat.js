/* HUDtv chat parsing: Twitch IRC lines (used by the TV app) and YouTube live chat pages (used by the service).
 * Plain ES5 (Chromium 38 / Node.js 0.12). No network code here, so it can be tested without a TV.
 * A chat message is { name, color, mod, parts: [ { t: 'text' } | { img: 'https://…', alt: ':name:' } ] }.
 */
(function (root) {
  'use strict';

  var MAX_TEXT = 300;

  // Split a string into code points (Twitch emote positions count code points, not UTF-16 units).
  function codePoints(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { out.push(s.charAt(i) + s.charAt(i + 1)); i++; } else out.push(s.charAt(i));
    }
    return out;
  }

  function unescapeTag(v) {
    return String(v || '').replace(/\\(.)/g, function (m, c) { return c === 's' ? ' ' : c === ':' ? ';' : c === 'r' ? '\r' : c === 'n' ? '\n' : c; });
  }

  // Twitch channel names: 3–25 letters, digits or underscores. Accepts "#name", "twitch.tv/name" or a full URL.
  function twitchChannel(input) {
    var s = String(input || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    var m = /twitch\.tv\/([a-z0-9_]+)/.exec(s);
    if (m) s = m[1];
    s = s.replace(/^[#@]/, '');
    return /^[a-z0-9_]{3,25}$/.test(s) ? s : '';
  }

  // One IRC line from wss://irc-ws.chat.twitch.tv → { type: 'msg' | 'ping' | 'joined' | 'notice', … } or null.
  function parseTwitch(line) {
    if (!line) return null;
    var tags = {}, rest = line;
    if (rest.charAt(0) === '@') {
      var sp = rest.indexOf(' ');
      var raw = rest.slice(1, sp).split(';');
      for (var i = 0; i < raw.length; i++) { var eq = raw[i].indexOf('='); if (eq > 0) tags[raw[i].slice(0, eq)] = unescapeTag(raw[i].slice(eq + 1)); }
      rest = rest.slice(sp + 1);
    }
    var prefix = '';
    if (rest.charAt(0) === ':') { var sp2 = rest.indexOf(' '); prefix = rest.slice(1, sp2); rest = rest.slice(sp2 + 1); }
    var trail = '', ti = rest.indexOf(' :');
    if (ti >= 0) { trail = rest.slice(ti + 2); rest = rest.slice(0, ti); }
    var params = rest.split(' '), cmd = params[0];
    if (cmd === 'PING') return { type: 'ping', arg: trail || params[1] || 'tmi.twitch.tv' };
    if (cmd === '366' || cmd === 'ROOMSTATE') return { type: 'joined' };
    if (cmd === 'NOTICE') return { type: 'notice', text: trail };
    if (cmd !== 'PRIVMSG') return null;

    var text = trail, action = false;
    if (text.charAt(0) === '\u0001' && text.indexOf('\u0001ACTION ') === 0) { text = text.slice(8).replace(/\u0001$/, ''); action = true; }
    var name = tags['display-name'] || prefix.split('!')[0] || '?';
    var badges = tags.badges || '';
    var parts = [], cps = codePoints(text), marks = [];
    if (tags.emotes) {
      var groups = tags.emotes.split('/');
      for (var g = 0; g < groups.length; g++) {
        var c = groups[g].indexOf(':');
        if (c < 0) continue;
        var id = groups[g].slice(0, c), ranges = groups[g].slice(c + 1).split(',');
        if (!/^[A-Za-z0-9_]+$/.test(id)) continue;
        for (var r = 0; r < ranges.length; r++) {
          var ab = ranges[r].split('-'), a = +ab[0], b = +ab[1];
          if (a >= 0 && b >= a && b < cps.length) marks.push({ a: a, b: b, id: id });
        }
      }
      marks.sort(function (x, y) { return x.a - y.a; });
    }
    var pos = 0, buf = '';
    for (var m = 0; m < marks.length; m++) {
      if (marks[m].a < pos) continue;
      buf = cps.slice(pos, marks[m].a).join('');
      if (buf) parts.push({ t: buf });
      parts.push({ img: 'https://static-cdn.jtvnw.net/emoticons/v2/' + marks[m].id + '/default/dark/1.0', alt: cps.slice(marks[m].a, marks[m].b + 1).join('') });
      pos = marks[m].b + 1;
    }
    buf = cps.slice(pos).join('');
    if (buf) parts.push({ t: buf });
    return {
      type: 'msg', src: 'twitch', id: tags.id || '', name: name, action: action,
      color: /^#[0-9a-fA-F]{6}$/.test(tags.color || '') ? tags.color : '',
      mod: /(^|,)(broadcaster|moderator)\//.test(badges),
      parts: limitParts(parts)
    };
  }

  function limitParts(parts) {
    var n = 0, out = [];
    for (var i = 0; i < parts.length && i < 60; i++) {
      if (parts[i].t) {
        var t = parts[i].t;
        if (n + t.length > MAX_TEXT) { out.push({ t: t.slice(0, Math.max(0, MAX_TEXT - n)) + '…' }); break; }
        n += t.length;
      }
      out.push(parts[i]);
    }
    return out;
  }

  // ---- YouTube ----

  // What the user typed → { video: 'ID' } or { handle: '@name' } or { channel: 'UC…' } or null.
  function youtubeTarget(input) {
    var s = String(input || '').replace(/^\s+|\s+$/g, '');
    if (!s) return null;
    var m = /(?:[?&]v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(s);
    if (m) return { video: m[1] };
    m = /(?:youtube\.com\/)?(@[A-Za-z0-9._-]{3,30})/.exec(s);
    if (m) return { handle: m[1] };
    m = /(?:channel\/)?(UC[A-Za-z0-9_-]{22})/.exec(s);
    if (m) return { channel: m[1] };
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { video: s };
    return null;
  }

  // From the HTML of a "…/live" channel page: the video ID of the stream running now, or ''.
  function liveVideoFromPage(html) {
    var m = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})"/.exec(html);
    if (m) return m[1];
    m = /"liveStreamability"[\s\S]{0,300}?"videoId":"([A-Za-z0-9_-]{11})"/.exec(html);
    return m ? m[1] : '';
  }

  function extractJsonAfter(html, marker) {
    var i = html.indexOf(marker);
    if (i < 0) return null;
    i = html.indexOf('{', i);
    if (i < 0) return null;
    var depth = 0, inStr = false, esc = false;
    for (var j = i; j < html.length; j++) {
      var c = html.charAt(j);
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) { try { return JSON.parse(html.slice(i, j + 1)); } catch (e) { return null; } } }
    }
    return null;
  }

  function continuationOf(list) {
    if (!list || !list.length) return null;
    var c = list[0], d = c.invalidationContinuationData || c.timedContinuationData || c.reloadContinuationData || c.liveChatReplayContinuationData;
    return d && d.continuation ? { token: d.continuation, timeoutMs: d.timeoutMs || 0, replay: !!c.liveChatReplayContinuationData } : null;
  }

  // From the HTML of www.youtube.com/live_chat?v=ID: what the chat requests need, or { error }.
  function liveChatConfig(html) {
    var key = /"INNERTUBE_API_KEY":"([^"]+)"/.exec(html);
    var ver = /"INNERTUBE_CLIENT_VERSION":"([^"]+)"/.exec(html) || /"clientVersion":"([^"]+)"/.exec(html);
    var data = extractJsonAfter(html, 'ytInitialData');
    var renderer = data && data.contents && data.contents.liveChatRenderer;
    if (!renderer) {
      var msg = data && data.contents && data.contents.messageRenderer;
      return { error: 'nochat', detail: msg && msg.text && msg.text.runs ? runsText(msg.text.runs) : '' };
    }
    var cont = continuationOf(renderer.continuations);
    if (!cont) return { error: 'nochat' };
    if (cont.replay || renderer.isReplay) return { error: 'replay' };
    return { apiKey: key ? key[1] : '', clientVersion: ver ? ver[1] : '2.20250101.00.00', continuation: cont.token, timeoutMs: cont.timeoutMs };
  }

  function runsText(runs) {
    var s = '';
    for (var i = 0; i < runs.length; i++) s += runs[i].text || '';
    return s;
  }

  function ytRuns(runs) {
    var parts = [];
    for (var i = 0; runs && i < runs.length; i++) {
      var r = runs[i];
      if (r.text) parts.push({ t: r.text });
      else if (r.emoji) {
        var th = r.emoji.image && r.emoji.image.thumbnails, url = th && th.length ? th[0].url : '';
        var alt = (r.emoji.shortcuts && r.emoji.shortcuts[0]) || r.emoji.emojiId || '';
        if (url && /^https:\/\//.test(url)) parts.push({ img: url, alt: alt }); else if (alt) parts.push({ t: alt });
      }
    }
    return limitParts(parts);
  }

  function ytMessage(item) {
    var r = item.liveChatTextMessageRenderer || item.liveChatPaidMessageRenderer;
    if (!r) return null;
    var badges = r.authorBadges || [], mod = false, owner = false;
    for (var i = 0; i < badges.length; i++) {
      var ic = badges[i].liveChatAuthorBadgeRenderer && badges[i].liveChatAuthorBadgeRenderer.icon;
      if (ic && ic.iconType === 'MODERATOR') mod = true;
      if (ic && ic.iconType === 'OWNER') owner = true;
    }
    var parts = ytRuns(r.message && r.message.runs);
    var paid = item.liveChatPaidMessageRenderer && r.purchaseAmountText ? (r.purchaseAmountText.simpleText || '') : '';
    if (!parts.length && !paid) return null;
    return {
      type: 'msg', src: 'youtube', id: r.id || '', name: (r.authorName && r.authorName.simpleText) || '?',
      color: owner ? '#ffd600' : mod ? '#5e84f1' : '', mod: mod || owner, paid: paid, parts: parts
    };
  }

  // A get_live_chat response → { messages, continuation, timeoutMs } (continuation null = chat ended).
  function parseLiveChat(json) {
    var lc = json && json.continuationContents && json.continuationContents.liveChatContinuation;
    if (!lc) return { messages: [], continuation: null, timeoutMs: 0 };
    var out = [], acts = lc.actions || [];
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i].addChatItemAction;
      if (!a || !a.item) continue;
      var m = ytMessage(a.item);
      if (m) out.push(m);
    }
    var c = continuationOf(lc.continuations);
    return { messages: out, continuation: c ? c.token : null, timeoutMs: c ? c.timeoutMs : 0 };
  }

  var Chat = {
    codePoints: codePoints, twitchChannel: twitchChannel, parseTwitch: parseTwitch,
    youtubeTarget: youtubeTarget, liveVideoFromPage: liveVideoFromPage, liveChatConfig: liveChatConfig, parseLiveChat: parseLiveChat,
    extractJsonAfter: extractJsonAfter
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Chat; else root.HudChat = Chat;
})(this);
