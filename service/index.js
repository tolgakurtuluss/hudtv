// HUDtv JS service (com.tk.hudtv.service): keeps the timer and settings, reads YouTube chat,
// serves the phone remote and talks to the TV system on behalf of the app.
// Plain ES5 for Node.js 0.12 (webOS 3) and later.
'use strict';
var path = require('path');
var fs = require('fs');
var Service = require('webos-service');
var Hub = require('./hub').Hub;
var phone = require('./phone');

var service = new Service('com.tk.hudtv.service');
var LOG_FILE = '/tmp/hudtv.log';

function log(msg) {
  var line = new Date().toISOString() + ' ' + msg;
  console.log('[hudtv] ' + msg);
  try { fs.appendFileSync(LOG_FILE, line + '\n'); } catch (e) {}
}

function lunaCall(uri, params, cb) {
  var done = false;
  var t = setTimeout(function () { if (!done) { done = true; cb({ returnValue: false, errorText: 'timeout' }); } }, 4000);
  try {
    service.call(uri, params || {}, function (m) { if (done) return; done = true; clearTimeout(t); cb((m && m.payload) || {}); });
  } catch (e) { if (!done) { done = true; clearTimeout(t); cb({ returnValue: false, errorText: e.message }); } }
}

var hub = new Hub({ dirs: [__dirname, '/media/developer/temp/hudtv', '/tmp/hudtv'], log: log });
log('service up, node ' + process.version + ', settings ' + (hub.file || 'not saved'));

var subscribers = [];
var phoneServer = null;
var keepAlive = null;
var idleTimer = null;

function push(payload) {
  for (var i = 0; i < subscribers.length; i++) {
    try { subscribers[i].respond(merge({ returnValue: true, subscribed: true }, payload)); } catch (e) { log('push: ' + e.message); }
  }
}
function merge(a, b) { for (var k in b) if (b.hasOwnProperty(k)) a[k] = b[k]; return a; }
hub.on(push);

service.register('subscribe', function (message) {
  clearTimeout(idleTimer);
  if (message.isSubscription) subscribers.push(message);
  if (!phoneServer) phoneServer = phone.createPhoneServer({ log: log, checkKey: function (k) { return hub.checkKey(k); }, getState: function () { return hub.view(); }, apply: function (c) { return hub.apply(c); } });
  if (!keepAlive) {
    try { service.activityManager.create('hudtv-keepalive', function (a) { keepAlive = a; }); } catch (e) { log('keepalive: ' + e.message); }
  }
  message.respond(merge({ returnValue: true, subscribed: !!message.isSubscription, node: process.version }, { state: hub.view() }));
  hub.syncChat();
}, function (message) {
  subscribers = subscribers.filter(function (m) { return m !== message; });
  if (subscribers.length) return;
  // App closed: stop polling YouTube and let the service end. A short grace period covers app relaunches.
  idleTimer = setTimeout(function () {
    if (subscribers.length) return;
    hub.stopChat();
    if (phoneServer) { try { phoneServer.close(); } catch (e) {} phoneServer = null; }
    if (keepAlive) { try { service.activityManager.complete(keepAlive, function () {}); } catch (e) {} keepAlive = null; }
    log('no app subscribed, idle');
  }, 15000);
});

service.register('cmd', function (message) {
  message.respond({ returnValue: true, state: hub.apply(message.payload || {}) });
});

function ipOf(status) {
  var list = [status && status.wired, status && status.wifi];
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].state === 'connected' && list[i].ipAddress) return list[i].ipAddress;
  return '';
}

service.register('phoneInfo', function (message) {
  if (message.payload && message.payload.newKey) hub.newKey();
  lunaCall('luna://com.palm.connectionmanager/getStatus', {}, function (r) {
    var ip = ipOf(r);
    message.respond({ returnValue: true, ip: ip, port: phone.PORT, url: ip ? 'http://' + ip + ':' + phone.PORT + '/?k=' + hub.key : '' });
  });
});

// Which HDMI input has a device on it. Best effort: the input service and its answer differ between webOS versions.
service.register('pickInput', function (message) {
  var saved = hub.state.settings.hdmi;
  lunaCall('luna://com.webos.service.eim/getAllInputStatus', {}, function (r) {
    var found = [];
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 4) return;
      if (o.length !== undefined) { for (var i = 0; i < o.length; i++) walk(o[i], depth + 1); return; }
      var id = String(o.id || o.inputId || o.deviceId || ''), m = /HDMI_?(\d)/i.exec(id);
      if (m && (o.connected === true || o.connectedState === true || o.activate === true || o.signalDetection === true)) found.push(+m[1]);
      for (var k in o) if (o.hasOwnProperty(k) && typeof o[k] === 'object') walk(o[k], depth + 1);
    })(r, 0);
    var port = found.indexOf(saved) >= 0 ? saved : (found.length ? found[0] : saved);
    log('inputs: ' + (r && r.returnValue === false ? 'no answer (' + (r.errorText || '') + ')' : (found.join(',') || 'none connected')) + ' -> HDMI ' + port);
    message.respond({ returnValue: true, port: port, connected: found });
  });
});

// Leaving the app: open the TV's own HDMI screen ourselves (falling back to it on its own can stay black).
service.register('showInput', function (message) {
  var p = Number(message.payload && message.payload.port) || hub.state.settings.hdmi || 1;
  lunaCall('luna://com.webos.applicationManager/launch', { id: 'com.webos.app.hdmi' + p }, function (r) { message.respond({ returnValue: true, result: r }); });
});

service.register('log', function (message) {
  var text = '';
  try { text = fs.readFileSync(LOG_FILE, 'utf8').split('\n').slice(-80).join('\n'); } catch (e) {}
  message.respond({ returnValue: true, log: text, file: hub.file || '', dir: path.resolve(__dirname) });
});
