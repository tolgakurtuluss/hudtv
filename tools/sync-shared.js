// Copies the shared ES5 modules into the app and the service (both are packaged on their own).
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
['hudcore.js', 'chat.js'].forEach(function (f) {
  var src = fs.readFileSync(path.join(root, 'shared', f));
  ['app', 'service'].forEach(function (d) { fs.writeFileSync(path.join(root, d, f), src); });
});
