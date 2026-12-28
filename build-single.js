const fs = require('fs');
const path = require('path');
const dir = 'E:/UClaw/U-Claw/data/.openclaw/workspace/lottery3d-site';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const chart = fs.readFileSync(path.join(dir, 'lib/chart.umd.min.js'), 'utf8');
const app = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8');
const data = fs.readFileSync(path.join(dir, 'lottery3d-data.json'), 'utf8');
let out = html
  .replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
  .replace('<script src="lib/chart.umd.min.js"></script>', '')
  .replace('<script src="app.js"></script>',
    '<script>' + chart + '</script>' +
    '<script>window.__EMBED_DATA__=' + data + ';</script>' +
    '<script>' + app + '</script>');
fs.writeFileSync(path.join(dir, 'single.html'), out);
console.log('single.html', fs.statSync(path.join(dir, 'single.html')).size);
