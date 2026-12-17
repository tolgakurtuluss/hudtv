// Source checks run before every build:
// - every script the TV runs parses as ES5 (webOS 3: Chromium 38 and Node.js 0.12),
// - app, service and CHANGELOG agree on the version,
// - app ID and service ID match everywhere.
'use strict';
var fs = require('fs');
var path = require('path');
var acorn = require('acorn');

var root = path.join(__dirname, '..');
var errors = [];
function read(p) { return fs.readFileSync(path.join(root, p), 'utf8'); }

var es5 = ['shared/hudcore.js', 'shared/chat.js', 'app/app.js', 'app/lib/qrcode.js', 'service/index.js', 'service/hub.js', 'service/phone.js', 'service/youtube.js'];
es5.forEach(function (f) {
  try { acorn.parse(read(f), { ecmaVersion: 5, sourceType: 'script' }); } catch (e) { errors.push(f + ': not ES5 (' + e.message + ')'); }
});
// The phone page script is served as a string; check it too.
try { acorn.parse(require(path.join(root, 'service/phone.js'))._js, { ecmaVersion: 5 }); } catch (e) { errors.push('phone page script: not ES5 (' + e.message + ')'); }

// APIs that ES5 parsing does not catch but Node.js 0.12 / Chromium 38 lack.
var banned = [/\bObject\.assign\b/, /\bArray\.from\b/, /\.includes\(/, /\.startsWith\(/, /\.endsWith\(/, /\bfetch\(/, /\.padStart\(/, /\bnew Map\b/, /\bnew Set\b/, /\bBuffer\.from\b/, /\bBuffer\.alloc\b/];
es5.filter(function (f) { return f.indexOf('lib/') < 0; }).forEach(function (f) {
  // Look at code only, not comments.
  var src = read(f), comments = [];
  acorn.parse(src, { ecmaVersion: 5, onComment: function (b, t, start, end) { comments.push([start, end]); } });
  for (var i = comments.length - 1; i >= 0; i--) src = src.slice(0, comments[i][0]) + src.slice(comments[i][1]);
  banned.forEach(function (re) { if (re.test(src)) errors.push(f + ': uses ' + re + ' (missing on webOS 3)'); });
});

var app = JSON.parse(read('app/appinfo.json'));
var svcPkg = JSON.parse(read('service/package.json'));
var svcJson = JSON.parse(read('service/services.json'));
var pkg = JSON.parse(read('package.json'));
var appJsVer = (/var VERSION = '([^']+)'/.exec(read('app/app.js')) || [])[1];
var changelog = (/^## \[?([0-9.]+)/m.exec(read('CHANGELOG.md')) || [])[1];
[['service/package.json', svcPkg.version], ['package.json', pkg.version], ['app/app.js VERSION', appJsVer], ['CHANGELOG.md newest entry', changelog]].forEach(function (p) {
  if (p[1] !== app.version) errors.push(p[0] + ' has version ' + p[1] + ', appinfo.json has ' + app.version);
});
var svcId = app.id + '.service';
if (svcPkg.name !== svcId) errors.push('service/package.json name must be ' + svcId);
if (svcJson.id !== svcId || svcJson.services[0].name !== svcId) errors.push('service/services.json must use ' + svcId);
if (read('service/index.js').indexOf("new Service('" + svcId + "')") < 0) errors.push('service/index.js must register ' + svcId);
if (read('app/app.js').indexOf("luna://" + svcId + "/") < 0) errors.push('app/app.js must call luna://' + svcId + '/');

if (errors.length) { console.error('check failed:\n - ' + errors.join('\n - ')); process.exit(1); }
console.log('check ok: ' + es5.length + ' ES5 files, version ' + app.version);
