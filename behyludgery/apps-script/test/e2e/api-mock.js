// #BehyLudgery – napodobenina nasazeného Apps Scriptu pro end-to-end testy.
// Spustí skutečné .gs soubory nad napodobeninou Googlu (../mock.js) a vystaví doGet/doPost přes HTTP,
// jako by to byla adresa …/exec. Navíc /__cas?t=2026-12-09T17:05 nastaví „teď“ (pražský čas).
const http = require('http'), path = require('path'), fs = require('fs');
const nacist = require('../mock.js');

// Všechny .gs jako v Apps Scriptu (pořadí nevadí – funkce se volají až za běhu).
const SOUBORY = fs.readdirSync(path.join(__dirname, '..', '..')).filter(f => f.endsWith('.gs')).sort();
// Souřadnice „kontejneru“ jen pro test (skutečné jsou jen v tabulce).
const START = { sirka: 50.0, delka: 18.0 };

function pripravit(soubory) {
  const M = nacist(soubory || SOUBORY);
  const { ss, run, g, ctx } = M;
  // Drive: nahrané soubory jen v paměti
  const soubory_ = new Map();
  const slozka = { getId: () => 'SLOZKA-FOTEK', getName: () => 'fotky', getUrl: () => 'https://drive.google.com/drive/folders/SLOZKA-FOTEK',
    createFile(blob) { const id = 'DRIVE' + String(soubory_.size + 1).padStart(20, '0'); soubory_.set(id, blob);   // skutečná ID mají 20+ znaků
      return { getId: () => id, getUrl: () => 'https://drive.google.com/file/d/' + id + '/view', setTrashed() {} }; },
    getFiles: () => ({ hasNext: () => false }), getFolders: () => ({ hasNext: () => false }) };
  const puvodniSlozka = ctx.DriveApp.getFolderById;
  ctx.DriveApp.getFolderById = id => id === 'SLOZKA-FOTEK' ? slozka : puvodniSlozka(id);
  ctx.DriveApp.createFolder = () => slozka;
  ctx.DriveApp.getFileById = id => { const b = soubory_.get(id) || soubory_.get('*'); if (!b) throw new Error('soubor nenalezen');
    return { getId: () => id, getBlob: () => b, getMimeType: () => b.mime, getThumbnailLink: () => '' }; };
  ctx.Utilities.base64Decode = s => Array.from(Buffer.from(String(s), 'base64')).map(b => b > 127 ? b - 256 : b);
  ctx.Utilities.newBlob = (data, mime, name) => ({ mime, name, data, getBytes: () => data, getContentType: () => mime, getName: () => name,
    getDataAsString: () => Buffer.from(data.map(x => x < 0 ? x + 256 : x)).toString() });
  ctx.ScriptApp = ctx.ScriptApp || { getProjectTriggers: () => [], getOAuthToken: () => 'x', getService: () => ({ getUrl: () => 'http://api' }) };
  const nastav = (k, v) => { for (let r = 2; r < 120; r++) { const b = g('Nastavení', r, 2); if (b && b.v === k) { g('Nastavení', r, 3).v = v; return; } } throw new Error('Nastavení: ' + k); };

  run('zalozitStrukturu()');
  nastav('km_beh_vychozi', '8');
  nastav('poloha_sirka', String(START.sirka)); nastav('poloha_delka', String(START.delka));
  run('vygenerovatVybehy("2026-12-03")');
  const cl = ss.getSheetByName('Členové');
  [['M001', 'Jan Novák', '', 'běh', 'člen', '', true, ''], ['M002', 'Eva Svobodová', '', 'NW', 'člen', '', true, ''],
   ['M003', 'Petr Starý', '', 'běh', 'člen', '', true, '']].forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([r]));
  M.props.set('trener_klic', 'TRENER-TEST');
  M.props.set('slozka_fotek', 'SLOZKA-FOTEK');
  M.nastav = nastav;
  M.drive = soubory_;
  // „Teď“ pro server: ted_() i casZParametru_() bez parametru cas (GET stav, moje, profil…).
  run('var casPuvodni_ = casZParametru_; var casTest_ = null;' +
      'casZParametru_ = function (p) { return p && p.cas ? casPuvodni_(p) : casTest_ ? casPuvodni_({ cas: casTest_ }) : new Date(); };' +
      'ted_ = function () { return casTest_ ? casPuvodni_({ cas: casTest_ }) : new Date(); };');
  M.setCas = s => run('casTest_ = ' + JSON.stringify(s || null));
  return M;
}

function spustit(port, M) {
  M = M || pripravit();
  const log = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };
    if (u.pathname === '/__cas') { M.setCas(u.searchParams.get('t')); res.writeHead(200, cors); return res.end('{"ok":true}'); }
    if (req.method === 'OPTIONS') { // Apps Script preflight neumí – stránky ho nesmí vyvolat
      log.push({ akce: 'PREFLIGHT', chyba: true }); res.writeHead(405); return res.end();
    }
    let telo = '';
    req.on('data', c => telo += c);
    req.on('end', () => {
      let out;
      try {
        if (req.method === 'POST') {
          const ct = req.headers['content-type'] || '';
          if (ct && !/^text\/plain/.test(ct)) log.push({ akce: 'POST s Content-Type ' + ct, chyba: true });
          out = M.run('doPost(' + JSON.stringify({ postData: { contents: telo } }) + ')').text;
          let a = ''; try { a = JSON.parse(telo).akce; } catch (e) {}
          log.push({ metoda: 'POST', akce: a, odpoved: JSON.parse(out) });
        } else {
          const p = Object.fromEntries(u.searchParams);
          out = M.run('doGet(' + JSON.stringify({ parameter: p }) + ')').text;
          log.push({ metoda: 'GET', akce: p.akce, odpoved: JSON.parse(out) });
        }
      } catch (e) { out = JSON.stringify({ ok: false, kod: 'mock', zprava: String(e) }); log.push({ chyba: true, zprava: String(e) }); }
      res.writeHead(200, cors); res.end(out);
    });
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({ server, M, log, url: 'http://127.0.0.1:' + server.address().port + '/exec' })));
}

module.exports = { pripravit, spustit, START, SOUBORY };
if (require.main === module) spustit(+process.argv[2] || 8790).then(s => console.log('API napodobenina:', s.url));
