var fs=require('fs');var src=fs.readFileSync(process.argv[2],'utf8');
var qrcode=(new Function(src+';return qrcode;'))();
var q=qrcode(0,'M');q.addData('http://192.168.1.20:8893/?k=Example1234abc');q.make();
var n=q.getModuleCount(),rows=[];for(var r=0;r<n;r++){var s='';for(var c=0;c<n;c++)s+=q.isDark(r,c)?'1':'0';rows.push(s)}
fs.writeFileSync('qr.txt',rows.join('\n'));console.log(n);
