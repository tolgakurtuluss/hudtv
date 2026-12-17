// HUDtv: phone remote. A small HTTP server on the TV (port 8893) that serves a control page
// for the speedrun timer, crosshair and chat. The TV shows the address as a QR code with a secret key in it.
// Plain ES5 for Node.js 0.12 (webOS 3) and later.
'use strict';
var http = require('http');
var urlLib = require('url');

var PORT = 8893;

var L10N = {
  en: { title: 'HUDtv remote', split: 'Start / Split', pause: 'Pause', finish: 'Finish', undo: 'Undo split', reset: 'Reset', resetQ: 'Reset the timer?',
    xhair: 'Crosshair', timer: 'Timer', chat: 'Chat', show: 'Show', style: 'Style', color: 'Color', size: 'Size', pos: 'Position',
    source: 'Source', channel: 'Twitch channel or YouTube link / @handle', save: 'Save', hdmi: 'HDMI input', offline: 'Can\'t reach the TV. Is HUDtv open?',
    badKey: 'This link is old. Scan the QR code on the TV again (OK › Phone remote).',
    st: { off: 'Off', connecting: 'Connecting…', live: 'Connected', notlive: 'Not live right now', nochat: 'This stream has no live chat', badname: 'Channel not found', error: 'Connection problem, retrying' } },
  tr: { title: 'HUDtv kumanda', split: 'Başlat / Ara', pause: 'Duraklat', finish: 'Bitir', undo: 'Arayı geri al', reset: 'Sıfırla', resetQ: 'Sayaç sıfırlansın mı?',
    xhair: 'Nişangâh', timer: 'Sayaç', chat: 'Sohbet', show: 'Göster', style: 'Biçim', color: 'Renk', size: 'Boyut', pos: 'Konum',
    source: 'Kaynak', channel: 'Twitch kanalı ya da YouTube bağlantısı / @kanal', save: 'Kaydet', hdmi: 'HDMI girişi', offline: 'TV\'ye ulaşılamıyor. HUDtv açık mı?',
    badKey: 'Bu bağlantı eski. TV\'deki QR kodu yeniden okut (OK › Telefon kumandası).',
    st: { off: 'Kapalı', connecting: 'Bağlanıyor…', live: 'Bağlandı', notlive: 'Şu an yayında değil', nochat: 'Bu yayında canlı sohbet yok', badname: 'Kanal bulunamadı', error: 'Bağlantı sorunu, yeniden deneniyor' } }
};

function lang(req) {
  var al = String(req.headers['accept-language'] || '').toLowerCase();
  return /^\s*tr/.test(al) || (al.indexOf('tr') >= 0 && al.indexOf('en') < 0) ? 'tr' : 'en';
}

function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]; }); }

function page(L, key) {
  var css = '*{box-sizing:border-box}body{margin:0;background:#0b0d10;color:#f2f4f7;font:16px/1.4 -apple-system,"Segoe UI",Roboto,sans-serif;padding:14px;max-width:560px;margin:0 auto}' +
    'h1{font-size:18px;margin:4px 0 12px;color:#9aa4b2;font-weight:600}h2{font-size:14px;text-transform:uppercase;letter-spacing:.08em;color:#9aa4b2;margin:22px 0 8px}' +
    '.card{background:#151a21;border:1px solid #232a34;border-radius:18px;padding:14px;margin-bottom:12px}' +
    '#time{font:700 54px/1 ui-monospace,Menlo,Consolas,monospace;text-align:center;padding:10px 0 4px;letter-spacing:-.02em}#time.run{color:#39ff14}#time.pause{color:#ffb020}#time.fin{color:#00e5ff}' +
    '#splits{font:14px ui-monospace,monospace;color:#9aa4b2;text-align:center;min-height:20px}' +
    '.row{display:flex;flex-wrap:wrap;margin:-4px}.row>*{margin:4px}' +
    'button{font:600 16px inherit;font-family:inherit;border:0;border-radius:14px;padding:14px 12px;background:#232a34;color:#f2f4f7;flex:1 1 30%}' +
    'button.big{flex-basis:100%;padding:22px;font-size:22px;background:#2563eb}button.on{background:#2563eb}button:active{opacity:.7}' +
    '.chip{flex:0 0 auto;padding:10px 14px;font-size:15px}.sw{flex:0 0 44px;height:44px;padding:0;border:3px solid transparent}.sw.on{border-color:#fff}' +
    'input{width:100%;font:16px inherit;font-family:inherit;padding:13px;border-radius:12px;border:1px solid #2b3440;background:#0b0d10;color:#f2f4f7}' +
    '#st{font-size:14px;color:#9aa4b2;margin-top:8px}#off{display:none;background:#3b1219;color:#fecaca;border-radius:12px;padding:10px;margin-bottom:10px}';
  return '<!doctype html><html lang="' + L.code + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark">' +
    '<title>' + esc(L.title) + '</title><style>' + css + '</style></head><body><h1>' + esc(L.title) + '</h1><div id="off">' + esc(L.offline) + '</div>' +
    '<div class="card"><div id="time">0:00.00</div><div id="splits"></div><div class="row" style="margin-top:8px">' +
    '<button class="big" data-t="split">' + esc(L.split) + '</button><button data-t="pause">' + esc(L.pause) + '</button><button data-t="finish">' + esc(L.finish) + '</button>' +
    '<button data-t="undo">' + esc(L.undo) + '</button><button data-t="reset">' + esc(L.reset) + '</button></div></div>' +
    '<h2>' + esc(L.xhair) + '</h2><div class="card" id="xh"></div><h2>' + esc(L.timer) + '</h2><div class="card" id="tm"></div>' +
    '<h2>' + esc(L.chat) + '</h2><div class="card" id="ch"></div><h2>' + esc(L.hdmi) + '</h2><div class="card" id="hd"></div>' +
    '<script>var KEY=' + JSON.stringify(key) + ',L=' + JSON.stringify(L).replace(/</g, '\\u003c') + ';</script><script src="/phone.js"></script></body></html>';
}

// The phone page script (ES5, also fine for old phone browsers).
var PHONE_JS = [
  '(function(){',
  'var S=null,got=0,dirty=false;',
  'function $(i){return document.getElementById(i)}',
  'function pad(n){return(n<10?"0":"")+n}',
  'function fmt(ms){if(ms<0)ms=0;var cs=Math.floor(ms/10)%100,s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60;s=s%60;return(h?h+":"+pad(m)+":"+pad(s):m+":"+pad(s))+"."+pad(cs)}',
  'function api(path,body,cb){var x=new XMLHttpRequest();x.open(body?"POST":"GET",path+(path.indexOf("?")<0?"?":"&")+"k="+encodeURIComponent(KEY));',
  ' x.timeout=5000;x.onload=function(){if(x.status===403){$("off").textContent=L.badKey;$("off").style.display="block";return}var j=null;try{j=JSON.parse(x.responseText)}catch(e){}if(j&&j.state){$("off").style.display="none";S=j.state;got=Date.now();render()}if(cb)cb(j)};',
  ' x.onerror=x.ontimeout=function(){$("off").textContent=L.offline;$("off").style.display="block"};',
  ' if(body)x.setRequestHeader("Content-Type","application/json");x.send(body?JSON.stringify(body):null)}',
  'function set(k,v){api("/api/cmd",{t:"set",k:k,v:v})}',
  'function chips(label,key,vals,names){var cur=get(key),h="<div style=\\"margin:6px 0 4px;color:#9aa4b2;font-size:14px\\">"+label+"</div><div class=\\"row\\">";',
  ' for(var i=0;i<vals.length;i++){h+="<button class=\\"chip"+(vals[i]===cur?" on":"")+"\\" data-k=\\""+key+"\\" data-v=\\""+i+"\\">"+(names?names[i]:vals[i])+"</button>"}return h+"</div>"}',
  'function toggle(key){var on=get(key);return "<div class=\\"row\\"><button class=\\""+(on?"on":"")+"\\" data-k=\\""+key+"\\" data-tog=\\"1\\">"+L.show+": "+(on?"✓":"✗")+"</button></div>"}',
  'function get(k){var p=k.split("."),o=S.settings;for(var i=0;i<p.length;i++)o=o[p[i]];return o}',
  'var V=null;',
  'function render(){if(!S)return;V=S.schema;',
  ' var c=S.settings;',
  ' var sw="<div style=\\"margin:6px 0 4px;color:#9aa4b2;font-size:14px\\">"+L.color+"</div><div class=\\"row\\">";',
  ' for(var i=0;i<V["xhair.color"].length;i++){var col=V["xhair.color"][i];sw+="<button class=\\"sw"+(col===c.xhair.color?" on":"")+"\\" style=\\"background:"+col+"\\" data-k=\\"xhair.color\\" data-v=\\""+i+"\\"></button>"}sw+="</div>";',
  ' if(!dirty){',
  ' $("xh").innerHTML=toggle("xhair.on")+chips(L.style,"xhair.style",V["xhair.style"])+sw+chips(L.size,"xhair.size",V["xhair.size"],["S","M","L","XL"]);',
  ' $("tm").innerHTML=toggle("timer.on")+chips(L.pos,"timer.pos",V["timer.pos"],["↗","↖","↑","↘","↙"]);',
  ' var st=S.chat&&S.chat.status;',
  ' $("ch").innerHTML=toggle("chat.on")+chips(L.source,"chat.src",V["chat.src"],["Twitch","YouTube"])+chips(L.pos,"chat.pos",V["chat.pos"],["↙","↘","↖","↗"])+',
  '  "<div style=\\"margin:10px 0 4px;color:#9aa4b2;font-size:14px\\">"+L.channel+"</div><input id=\\"chn\\" autocapitalize=\\"off\\" autocomplete=\\"off\\" spellcheck=\\"false\\"><div class=\\"row\\" style=\\"margin-top:6px\\"><button id=\\"chs\\">"+L.save+"</button></div><div id=\\"st\\">"+(c.chat.on?(L.st[st]||st||""):L.st.off)+"</div>";',
  ' $("chn").value=c.chat.channel;$("chn").oninput=function(){dirty=true};',
  ' $("hd").innerHTML=chips("","hdmi",V.hdmi,["HDMI 1","HDMI 2","HDMI 3","HDMI 4"]);',
  ' }',
  ' $("chs")&&($("chs").onclick=function(){dirty=false;set("chat.channel",$("chn").value);if(!c.chat.on)set("chat.on",true)});',
  '}',
  'document.addEventListener("click",function(e){var b=e.target;while(b&&b.tagName!=="BUTTON")b=b.parentNode;if(!b||!S)return;',
  ' var t=b.getAttribute("data-t");if(t){if(t==="reset"&&!confirm(L.resetQ))return;api("/api/cmd",{t:"timer",a:t});return}',
  ' var k=b.getAttribute("data-k");if(!k)return;if(b.getAttribute("data-tog")){set(k,!get(k));return}set(k,V[k][+b.getAttribute("data-v")])});',
  'function tick(){if(S){var t=S.timer,ms=t.elapsed+(t.running?Date.now()-got:0),el=$("time");el.textContent=fmt(ms);el.className=t.finished?"fin":t.running?"run":(ms>0?"pause":"");',
  ' var sp=t.splits,h="";for(var i=Math.max(0,sp.length-3);i<sp.length;i++)h+=(h?"  ·  ":"")+(i+1)+": "+fmt(sp[i]);$("splits").textContent=h}}',
  'setInterval(tick,50);api("/api/state");setInterval(function(){if(!document.hidden)api("/api/state")},1500);',
  '})();'
].join('\n');

// opts: { log, checkKey(k), getState(), apply(cmd) → state, port }
function createPhoneServer(opts) {
  var fails = [];
  function locked() { var now = Date.now(); fails = fails.filter(function (t) { return now - t < 600000; }); return fails.length >= 30; }
  function send(res, code, type, body) {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    res.end(body);
  }
  function json(res, code, obj) { send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj)); }

  var server = http.createServer(function (req, res) {
    var u = urlLib.parse(req.url, true), L = L10N[lang(req)];
    L.code = lang(req);
    if (u.pathname === '/phone.js') { send(res, 200, 'application/javascript; charset=utf-8', PHONE_JS); return; }
    if (u.pathname === '/favicon.ico') { send(res, 404, 'text/plain', ''); return; }
    var key = String(u.query.k || '');
    if (locked() || !opts.checkKey(key)) {
      if (!locked()) fails.push(Date.now());
      if (u.pathname.indexOf('/api/') === 0) json(res, 403, { error: 'key' });
      else send(res, 403, 'text/html; charset=utf-8', '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#0b0d10;color:#fecaca;font:17px sans-serif;padding:24px">' + esc(L.badKey));
      return;
    }
    if (u.pathname === '/' && req.method === 'GET') { send(res, 200, 'text/html; charset=utf-8', page(L, key)); return; }
    if (u.pathname === '/api/state' && req.method === 'GET') { json(res, 200, { state: opts.getState() }); return; }
    if (u.pathname === '/api/cmd' && req.method === 'POST') {
      var body = '', tooBig = false;
      req.on('data', function (c) { body += c; if (body.length > 4096) { tooBig = true; req.destroy(); } });
      req.on('end', function () {
        if (tooBig) return;
        var cmd = null;
        try { cmd = JSON.parse(body); } catch (e) {}
        if (!cmd) { json(res, 400, { error: 'json' }); return; }
        json(res, 200, { state: opts.apply(cmd) });
      });
      return;
    }
    json(res, 404, { error: 'not found' });
  });
  server.on('error', function (e) { opts.log('phone server: ' + e.message); });
  server.listen(opts.port || PORT, '0.0.0.0', function () { opts.log('phone server on ' + (opts.port || PORT)); });
  return server;
}

module.exports = { createPhoneServer: createPhoneServer, PORT: PORT, _page: page, _js: PHONE_JS };
