// Test počítání lidí na společných fotkách (LidiNaFotkach.gs + přepočet v Kilometry.gs) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/lidi.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'FotkyDrive.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs', 'LidiNaFotkach.gs']);
const { ss, run, g, ctx, props } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 120; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const v = (list, r, c) => (g(list, r, c) || {}).v;

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8');
run('vygenerovatVybehy("2026-12-09")');
const C = run('cisloVybehuProDatum(new Date(2026, 11, 9))');
const VR = run('najitVybeh_(' + C + ').radek');

// Struktura: nové sloupce za vzorci
assert(v('Fotky', 1, 8) === 'Co je na fotce' && v('Fotky', 1, 9) === 'Lidí na fotce (AI)' && v('Fotky', 1, 10) === 'Počítání – stav', 'Fotky: sloupce H–J (druh, lidi, stav)');
assert(g('Výběhy', 1, 14).f && g('Výběhy', 1, 15).f && v('Výběhy', 1, 16) === 'Odhad z fotek – běh' && v('Výběhy', 1, 17) === 'Odhad z fotek – NW' && v('Výběhy', 1, 18) === 'Počet ručně', 'Výběhy: vzorce zůstaly, odhady a Počet ručně za nimi');
assert(v('Výběhy', VR, 18) === false, 'Počet ručně je zaškrtávátko (výchozí nezaškrtnuto)');
assert(/Struktura je v pořádku/.test(run('zalozitStrukturu()')), 'druhé spuštění struktury nic nemění');

// Členové a zápisy: 3 běh (z toho 1 fotograf), 1 NW
const cl = ss.getSheetByName('Členové');
[['M001', 'Jan Novák'], ['M002', 'Eva Svobodová'], ['M003', 'Petr Fotograf'], ['M004', 'Iva Holá']]
  .forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([[r[0], r[1], '', i === 3 ? 'NW' : 'běh', 'člen', '', true, '']]));
const U = ss.getSheetByName('Účasti');
while (/UKÁZKOVÝ/.test(U.getRange(2, 9).getValue() || '')) U.deleteRow(2);
[['M001', 'běh', ''], ['M002', 'běh', ''], ['M003', 'běh', 'Fotograf – není na fotce (doplnil trenér)'], ['M004', 'NW', '']]
  .forEach((r, i) => U.getRange(2 + i, 1, 1, 9).setValues([['', C, r[0], r[1], '', '', 'QR', '', r[2]]]));

// Nahrání fotky přes web s volbou „Co je na fotce“ (Drive napodobený)
ctx.Utilities.base64Decode = s => Buffer.from(s, 'base64');
ctx.Utilities.newBlob = () => ({});
let soubor = 0;
ctx.DriveApp.createFolder = () => ({ getId: () => 'SLOZKA_F', createFile: () => ({ getUrl: () => 'https://drive.google.com/file/d/FOTKA' + (++soubor) + 'XXXXXXXXXXXXXXXXXXXX/view' }) });
const jpeg = '/9j/' + 'A'.repeat(100);
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: C, data: jpeg, druh: 'běh' }).ok, 'nahrání fotky běžců');
assert(post({ akce: 'nahratFotku', clen: 'M004', cislo: C, data: jpeg, druh: 'NW' }).ok, 'nahrání fotky NW');
assert(post({ akce: 'nahratFotku', clen: 'M002', cislo: C, data: jpeg, druh: 'běh' }).ok, 'druhá fotka běžců');
assert(post({ akce: 'nahratFotku', clen: 'M002', cislo: C, data: jpeg, druh: 'nesmysl' }).ok, 'neznámý druh se nevyplní');
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: C, data: jpeg }).ok, 'fotka bez druhu (starý web)');
assert(v('Fotky', 2, 8) === 'běh' && v('Fotky', 3, 8) === 'NW' && v('Fotky', 4, 8) === 'běh' && !v('Fotky', 5, 8) && !v('Fotky', 6, 8), 'druh uložen do sloupce H');

// Bez klíče: nic se neposílá
run('obrazekProPocitani_ = function (id) { return "IMG-" + id; }');
const pred = M.fetche.length;
assert(/chybí gemini_klic/.test(run('spocitatLidiNaFotkach_()')) && M.fetche.length === pred, 'bez klíče hlášení a žádný dotaz');

// S klíčem: Gemini odpovídá podle fotky
props.set('gemini_klic', 'TESTKLIC');
const odpovedi = { FOTKA1: 9, FOTKA2: 4, FOTKA3: 7 };
let dotazy = [];
ctx.odpovedUrl = (url, opt) => {
  if (url.indexOf('generativelanguage') < 0) return { kod: 200, text: '{"hourly":{}}' };
  const telo = JSON.parse(opt.payload), img = telo.contents[0].parts[1].inline_data.data;
  dotazy.push({ url, opt, img });
  const k = Object.keys(odpovedi).find(x => img.indexOf(x) >= 0);
  if (odpovedi[k] === 'chyba') return { kod: 500, text: '{"error":{"message":"Internal"}}' };
  return { kod: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"lidi": ' + odpovedi[k] + '}' }] } }] }) };
};
let t = run('spocitatLidiNaFotkach_()');
assert(/spočítáno 3\./.test(t), 'spočítány 3 společné fotky: ' + t);
assert(dotazy.length === 3 && dotazy.every(d => d.opt.headers['x-goog-api-key'] === 'TESTKLIC' && /models\/gemini-flash-latest:generateContent$/.test(d.url)), 'klíč v hlavičce (ne v URL), výchozí model');
assert(!dotazy.some(d => d.url.indexOf('TESTKLIC') >= 0), 'klíč není v adrese');
assert(v('Fotky', 2, 9) === 9 && v('Fotky', 3, 9) === 4 && v('Fotky', 4, 9) === 7 && /^Gemini /.test(v('Fotky', 2, 10)), 'počty zapsané u fotek');
assert(v('Fotky', 5, 9) === '' || v('Fotky', 5, 9) === undefined, 'fotka bez druhu se nepočítá');
dotazy = [];
assert(run('spocitatLidiNaFotkach_()') === '' && dotazy.length === 0, 'spočítaná fotka se znovu neposílá');

// Přepočet: běh = max(zápisy 3, 9 z fotky + fotograf) = 10, NW = max(1, 4) = 4, celkem 14
run('prepocitatUcasti_()');
const rv = c => v('Výběhy', VR, c);
assert(rv(16) === 9 && rv(17) === 4, 'odhady z fotek ve Výběhách (víc fotek běhu = nejvyšší)');
assert(rv(7) === 10 && rv(8) === 4 && rv(6) === 14, 'počty: běh 10 (9 + fotograf), NW 4, celkem 14');

// Skrytá fotka se nepočítá; počty ale jen rostou
g('Fotky', 2, 5).v = 'skryto';
run('prepocitatUcasti_()');
assert(rv(16) === 7 && rv(6) === 14, 'skrytá fotka: odhad 7, počet se nesnížil');

// AI napočítá míň než zápisy → platí zápisy
const C2 = C - 1, VR2 = run('najitVybeh_(' + C2 + ').radek');
[['M001', 'běh'], ['M002', 'běh'], ['M003', 'běh']].forEach((r, i) => U.getRange(6 + i, 1, 1, 9).setValues([['', C2, r[0], r[1], '', '', 'QR', '', '']]));
assert(post({ akce: 'nahratFotku', clen: 'M003', cislo: C2, data: jpeg, druh: 'běh' }).ok, 'fotka k předchozímu výběhu');
odpovedi.FOTKA6 = 2;
run('spocitatLidiNaFotkach_()'); run('prepocitatUcasti_()');
assert(v('Výběhy', VR2, 16) === 2 && v('Výběhy', VR2, 7) === 3 && v('Výběhy', VR2, 6) === 3, 'AI 2 < zápisy 3 → počet 3');

// Počet ručně: přepočet nesahá
g('Výběhy', VR, 18).v = true; g('Výběhy', VR, 6).v = 12; g('Výběhy', VR, 7).v = 8;
g('Fotky', 4, 9).v = 20;   // admin ručně přepsal počet na fotce
run('prepocitatUcasti_()');
assert(rv(6) === 12 && rv(7) === 8 && rv(16) === 20, 'Počet ručně: počty zůstaly, odhad se jen ukáže');
g('Výběhy', VR, 18).v = false;
run('prepocitatUcasti_()');
assert(rv(7) === 21 && rv(6) === 25, 'po odškrtnutí: ručně přepsaný počet na fotce (20) + fotograf');

// Chyby: 3 pokusy, pak konec
assert(post({ akce: 'nahratFotku', clen: 'M004', cislo: C2, data: jpeg, druh: 'NW' }).ok, 'další fotka NW');
odpovedi.FOTKA7 = 'chyba';
t = run('spocitatLidiNaFotkach_()');
assert(/chyb 1 \(Gemini HTTP 500: Internal\)/.test(t) && /^Chyba \(pokus 1\/3\)/.test(v('Fotky', 8, 10)), 'chyba zapsaná: ' + v('Fotky', 8, 10));
run('spocitatLidiNaFotkach_()'); run('spocitatLidiNaFotkach_()');
dotazy = [];
assert(run('spocitatLidiNaFotkach_()') === '' && dotazy.length === 0 && /pokus 3\/3/.test(v('Fotky', 8, 10)), 'po 3 chybách se už nezkouší');
g('Fotky', 8, 10).v = ''; odpovedi.FOTKA7 = 5;
run('spocitatLidiNaFotkach_()');
assert(v('Fotky', 8, 9) === 5, 'smazaný stav = zkusit znovu');

// Nesmyslná odpověď
assert(post({ akce: 'nahratFotku', clen: 'M004', cislo: C, data: jpeg, druh: 'NW' }).ok, 'ještě jedna fotka');
odpovedi.FOTKA8 = '"hodně"';
run('spocitatLidiNaFotkach_()');
assert(/nevrátil počet/.test(v('Fotky', 9, 10)) && (v('Fotky', 9, 9) === '' || v('Fotky', 9, 9) === undefined), 'odpověď bez čísla = chyba, nic nezapsáno');

// Vypnuto v Nastavení
nastav('gemini_pocitat', 'ne'); g('Fotky', 9, 10).v = ''; dotazy = [];
assert(run('spocitatLidiNaFotkach_()') === '' && dotazy.length === 0, 'gemini_pocitat = ne → nic');

// Noční přepočet volá počítání (chyba ho nezastaví)
nastav('gemini_pocitat', 'ano'); odpovedi.FOTKA8 = 6;
t = run('prepocitatUcasti()');
assert(/Lidi na fotkách: spočítáno 1/.test(t) && /Přepočet hotový/.test(t), 'prepocitatUcasti spočítá fotky a přepočítá');
run('obrazekProPocitani_ = function () { throw new Error("Drive nedostupný"); }');
assert(post({ akce: 'nahratFotku', clen: 'M004', cislo: C, data: jpeg, druh: 'NW' }).ok, 'fotka, kterou nejde stáhnout');
t = run('prepocitatUcasti()');
assert(/Drive nedostupný/.test(t) && /Přepočet hotový/.test(t), 'chyba stažení přepočet nezastaví');


// Hlavní fotka z Disku (Výběhy, Odkaz na fotku) = fotka běžců, jen od gemini_od_vybehu
assert(v('Výběhy', 1, 19) === 'Lidí na hlavní fotce (AI)' && v('Výběhy', 1, 20) === 'Hlavní fotka – stav', 'Výběhy: sloupce S–T pro hlavní fotku');
run('obrazekProPocitani_ = function (id) { return "IMG-" + id; }');
const VR100 = run('najitVybeh_(100).radek');
[[VR, 'HLAVNI206'], [VR2, 'HLAVNI205'], [VR100, 'HLAVNI100']].forEach(x => { g('Výběhy', x[0], 12).v = 'https://drive.google.com/file/d/' + x[1] + 'XXXXXXXXXXXXXXXX/view'; });
nastav('gemini_od_vybehu', String(C));
odpovedi.HLAVNI206 = 30; dotazy = [];
run('spocitatLidiNaFotkach_()');
const hlavni = dotazy.filter(d => /HLAVNI/.test(d.img)).map(d => d.img.match(/HLAVNI\d+/)[0]);
assert(hlavni.length === 1 && hlavni[0] === 'HLAVNI206', 'spočítána jen hlavní fotka od gemini_od_vybehu: ' + hlavni.join(','));
assert(rv(19) === 30 && /^Gemini /.test(rv(20)), 'počet z hlavní fotky zapsán ve Výběhách');
run('prepocitatUcasti_()');
assert(rv(16) === 30 && rv(17) === 6 && rv(7) === 31, 'odhad běh = hlavní fotka 30, běh 30 + fotograf');
g('Výběhy', VR, 19).v = 15; g('Výběhy', VR, 6).v = ''; g('Výběhy', VR, 7).v = ''; g('Výběhy', VR, 8).v = '';
run('prepocitatUcasti_()');
assert(rv(16) === 15 && rv(7) === 16 && rv(8) === 6 && rv(6) === 22, 'hlavní fotka má přednost i před webovou fotkou běžců s víc lidmi (20) – nic se nesčítá');
dotazy = [];
run('spocitatLidiNaFotkach_()');
assert(!dotazy.some(d => /HLAVNI/.test(d.img)), 'spočítaná hlavní fotka se znovu neposílá');

// Typ obrázku (originál z Disku, když Drive ještě nemá náhled – OneDrive synchronizace)
assert(run('mimeZBase64_("/9j/4AAQ")') === 'image/jpeg' && run('mimeZBase64_("iVBORw0KGgo")') === 'image/png' &&
  run('mimeZBase64_("UklGRiQAAABXRUJQ")') === 'image/webp' && run('mimeZBase64_("AAAAGGZ0eXBoZWljLi4uLg==")') === 'image/heic', 'typ obrázku JPEG / PNG / WEBP / HEIC');
