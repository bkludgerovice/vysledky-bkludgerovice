// Statický server pro end-to-end testy: kořen repozitáře jako vysledky.bkludgerovice.cz.
// config.js se podá s adresou napodobeného API. Stránky běží na http://localhost:PORT
// (localhost je pro service worker „bezpečný“ jako https).
const http = require('http'), fs = require('fs'), path = require('path');
const KOREN = path.join(__dirname, '..', '..', '..', '..');
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

function spustit(port, apiUrl, opt) {
  opt = opt || {};
  const pozadavky = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    pozadavky.push(u.pathname + u.search);
    let p = decodeURIComponent(u.pathname);
    if (opt.prepsat && opt.prepsat[p] !== undefined) { const x = opt.prepsat[p]; res.writeHead(200, { 'Content-Type': p.endsWith('/') ? TYPY['.html'] : TYPY[path.extname(p)] || 'text/plain' }); return res.end(x); }
    let f = path.join(KOREN, p);
    if (!f.startsWith(KOREN)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' + u.search }); return res.end(); }
      f = path.join(f, 'index.html');
    }
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
    let telo = fs.readFileSync(f);
    if (p === '/behyludgery/config.js') telo = Buffer.from(String(telo).replace(/https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec/, apiUrl));
    res.writeHead(200, { 'Content-Type': TYPY[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(telo);
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({ server, pozadavky, url: 'http://localhost:' + server.address().port })));
}
module.exports = { spustit, KOREN };
