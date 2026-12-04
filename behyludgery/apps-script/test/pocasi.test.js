// Test počasí (Pocasi.gs), odznaku „Ani pes by nevyšel“ a úrovní nad Legendou – bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/pocasi.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs']);
const { ss, run, g, ctx, fetche } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const radekNast = k => { for (let r = 2; r < 120; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) return r; return 0; };
const nastav = (k, v) => { const r = radekNast(k); if (!r) throw k; g('Nastavení', r, 3).v = v; };

run('zalozitStrukturu()');
assert(ss.getSheetByName('Počasí'), 'list Počasí založen');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
run('vygenerovatVybehy("2026-12-09")');

/* ---------- úrovně nad Legendou: doplní se do existující tabulky, nic nepřepíšou ---------- */
const N = ss.getSheetByName('Nastavení');
nastav('Legenda #BehyLudgery', '3000');          // Davidova vlastní hodnota
nastav('Nesmrtelný středař', '');                 // simulace staré tabulky: nové řádky ještě nemá
['Nesmrtelný středař', 'Ludgeřovická ikona', 'Strážce středy'].forEach(k => { const r = radekNast(k); N.getRange(r, 1, 1, 4).setValues([['', '', '', '']]); });
// mezery po smazaných řádcích nevadí, posledniRadek_ najde konec
run('zalozitStrukturu()');
assert(g('Nastavení', radekNast('Legenda #BehyLudgery'), 3).v === '3000', 'Legenda zůstala na Davidově hodnotě 3000');
assert(g('Nastavení', radekNast('Nesmrtelný středař'), 3).v === '4000' && g('Nastavení', radekNast('Ludgeřovická ikona'), 3).v === '6500' &&
  g('Nastavení', radekNast('Strážce středy'), 3).v === '10000', 'nové úrovně doplněny (4000 / 6500 / 10000)');
run('zalozitStrukturu()');
assert(run("vychoziNastaveni().filter(function(r){return r[0]==='Úrovně'}).length") === 9 &&
  run('nacistUrovne_().length') === 9, 'opakované spuštění nic nezdvojí – 9 úrovní');
const u1 = run('urovenPodleBodu_(nacistUrovne_(), 3200)');
assert(u1.nazev === 'Legenda #BehyLudgery' && u1.dalsi.nazev === 'Nesmrtelný středař' && u1.dalsi.body === 4000, 'nad Legendou je vidět postup k Nesmrtelnému středaři');
const u2 = run('urovenPodleBodu_(nacistUrovne_(), 7000)');
assert(u2.nazev === 'Ludgeřovická ikona' && u2.dalsi.nazev === 'Strážce středy', '7000 bodů = Ludgeřovická ikona, další Strážce středy');
assert(run('urovenPodleBodu_(nacistUrovne_(), 12000)').dalsi === null, 'nad 10000 nejvyšší úroveň (bez další)');

/* ---------- Open-Meteo napodobenina ---------- */
// Déšť ve 18:00 u výběhů 200–204, mráz u 190, jinak sucho a 5 °C. 206 (9. 12.) z předpovědi prší.
const destive = { '2026-10-28': 1, '2026-11-04': 1, '2026-11-11': 1, '2026-11-18': 1, '2026-11-25': 1, '2026-12-09': 1 };
const mraz = { '2026-08-19': 1 };   // výběh 190
let archivPrsi206 = false;
run('vygenerovatVybehy("2026-12-16")');
ctx.odpovedUrl = url => {
  const q = new URL(url), od = q.searchParams.get('start_date'), doD = q.searchParams.get('end_date');
  const archiv = url.startsWith('https://archive-api.open-meteo.com/');
  const h = { time: [], temperature_2m: [], precipitation: [], weather_code: [], is_day: [] };
  for (let d = new Date(od + 'T12:00:00Z'); d <= new Date(doD + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    const den = d.toISOString().slice(0, 10);
    for (let x = 0; x < 24; x++) {
      const prsi = destive[den] && (den !== '2026-12-09' || !archiv || archivPrsi206);
      h.time.push(den + 'T' + String(x).padStart(2, '0') + ':00');
      h.temperature_2m.push(mraz[den] ? -3.4 : 5.2);
      h.precipitation.push(prsi && x === 18 ? 1.2 : 0);
      h.weather_code.push(prsi && (x === 17 || x === 18) ? 61 : 3);
      h.is_day.push(x < 16 ? 1 : 0);
    }
  }
  return { kod: 200, text: JSON.stringify({ hourly: h }) };
};
const P = ss.getSheetByName('Počasí');
const radekPocasi = c => { for (let r = 2; r < 400; r++) if (g('Počasí', r, 1) && g('Počasí', r, 1).v === c) return r; return 0; };

// před koncem výběhu se dnešní nestahuje
g('Výběhy', 1 + 150, 3).v = 'zrušen';   // výběh 150 zrušen → počasí se nestahuje
let t = run('aktualizovatPocasi_(new Date(2026, 11, 9, 18, 0))');
assert(/zapsáno 204 /.test(t) && !radekPocasi(206), 'v 18:00 se stáhne historie bez dnešního výběhu a bez zrušeného – ' + t);
assert(fetche.length === 1 && fetche[0].includes('archive-api') && fetche[0].includes('start_date=2023-01-04') && !/forecast/.test(fetche.join()),
  'celá historie jedním dotazem do archivu (bez klíče)');
assert(!fetche[0].includes('apikey') && fetche[0].includes('latitude=49.89') && fetche[0].includes('timezone=Europe%2FPrague'), 'dotaz na Ludgeřovice v pražském čase');
assert(!radekPocasi(150), 'zrušený výběh bez počasí');

t = run('aktualizovatPocasi_(new Date(2026, 11, 9, 21, 0))');
assert(/zapsáno 1 /.test(t) && fetche.length === 2 && fetche[1].includes('api.open-meteo.com/v1/forecast'), 'večer se dnešní výběh stáhne z předpovědi – ' + t);
let r = radekPocasi(206);
assert(g('Počasí', r, 9).v === 'předpověď' && g('Počasí', r, 7).v === true && g('Počasí', r, 6).v === '🌧️', '206: předpověď, déšť → nepřízeň, ikona 🌧️');
r = radekPocasi(200);
assert(g('Počasí', r, 3).v === 5.2 && g('Počasí', r, 4).v === 1.2 && g('Počasí', r, 5).v === 61 && g('Počasí', r, 9).v === 'archiv', '200: teplota, srážky, kód, archiv');
r = radekPocasi(190);
assert(g('Počasí', r, 3).v === -3.4 && g('Počasí', r, 7).v === true && g('Počasí', r, 6).v === '☁️', '190: mráz → nepřízeň');
assert(g('Počasí', radekPocasi(199), 7).v === false, '199: sucho a 5 °C → v pohodě');
assert(run('aktualizovatPocasi_(new Date(2026, 11, 10, 2, 0))') === 'Počasí: vše aktuální.' && fetche.length === 2, 'podruhé se nic nestahuje');

// hranice z Nastavení
nastav('pocasi_srazky_mm', '2'); nastav('pocasi_teplota_pod', '-5');
assert(!run('jeNepriznivy_(-3.4, 1.2, nastaveniPocasi_(nacistNastaveni()))') && run('jeNepriznivy_(-6, 0, nastaveniPocasi_(nacistNastaveni()))'), 'hranice jdou změnit v Nastavení');
nastav('pocasi_srazky_mm', '0,5'); nastav('pocasi_teplota_pod', '0');
assert(run('jeNepriznivy_(3, 0.5, nastaveniPocasi_(nacistNastaveni()))'), 'desetinná čárka v Nastavení funguje');

/* ---------- odznak Ani pes by nevyšel ---------- */
const C = ss.getSheetByName('Členové');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, ''], ['M002', 'Petr Pokusný', '', 'běh', 'člen', '', true, ''], ['M003', 'Eva Testovací', '', 'běh', 'člen', '', true, '']]
  .forEach((x, i) => C.getRange(2 + i, 1, 1, 8).setValues([x]));
const U = ss.getSheetByName('Účasti'); let row = 2;
const ucast = (c, clen) => U.getRange(row, 1, 1, 7).setValues([['U' + String(row++).padStart(5, '0'), c, clen, 'běh', 8, false, 'QR']]);
[190, 199, 200, 201, 202, 203].forEach(c => ucast(c, 'M001'));   // 1 mráz + 4 déšť = 5 nepříznivých
[199, 200].forEach(c => ucast(c, 'M002'));                        // 1 nepříznivý
ucast(200, 'M003');
run('smazatMezipameti_()');
let z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
const lid = j => z.lide.find(l => l.j === j);
assert(lid('Jana Zkušební').o.includes('pes-1') && lid('Jana Zkušební').o.includes('pes-5') && !lid('Jana Zkušební').o.includes('pes-10'), 'Jana: bronz i stříbro, zlato ne');
assert(lid('Petr Pokusný').o.includes('pes-1') && !lid('Petr Pokusný').o.includes('pes-5'), 'Petr: bronz');
assert(z.odznaky['pes-1'][0] === 'Ani pes by nevyšel – bronz' && z.odznaky['pes-10'][1] === '🐕', 'katalog odznaků pro web');
let m = get({ akce: 'moje', clen: 'M003', cas: '2026-12-10T09:00' });
const pes5 = m.hodnoceni.blizko.find(x => x.kod === 'pes-5');
assert(pes5 && pes5.ma === 1 && pes5.cil === 5, 'Na dosah: Ani pes by nevyšel 1 / 5');

// trenér přepíše: 200 nebyl nepříznivý → Petr bronz ztratí, Jana stříbro ztratí
g('Počasí', radekPocasi(200), 8).v = 'ne';
run('smazatMezipameti_()');
z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(!lid('Petr Pokusný').o.includes('pes-1') && !lid('Jana Zkušební').o.includes('pes-5'), 'ruční „ne“ od trenéra má přednost');
g('Počasí', radekPocasi(199), 8).v = 'ano';
run('smazatMezipameti_()');
z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(lid('Petr Pokusný').o.includes('pes-1') && lid('Jana Zkušební').o.includes('pes-5'), 'ruční „ano“ od trenéra má přednost');

// přepočet ruční přepis nemaže; předpověď se po týdnu nahradí archivem
archivPrsi206 = false;
run('vygenerovatVybehy("2026-12-16")');
t = run('aktualizovatPocasi_(new Date(2026, 11, 17, 21, 0))');
r = radekPocasi(206);
assert(g('Počasí', r, 9).v === 'archiv' && g('Počasí', r, 7).v === false, '206 po týdnu z archivu (už bez deště) – ' + t);
assert(g('Počasí', radekPocasi(200), 8).v === 'ne' && g('Počasí', radekPocasi(199), 8).v === 'ano', 'ruční přepis trenéra zůstal');
assert(radekPocasi(207) && g('Počasí', radekPocasi(207), 9).v === 'předpověď', 'nový výběh 207 z předpovědi');

/* ---------- web: ikonka u výběhu ---------- */
run('smazatMezipameti_()');
const pv = get({ akce: 'vybehy', cas: '2026-12-10T09:00' }).vybehy;
const v190 = pv.find(x => x[0] === 190), v206 = pv.find(x => x[0] === 206);
assert(JSON.stringify(v190[5]) === '["☁️",-3,1]' && v206[5][2] === 0, 'přehled výběhů: [ikona, °C, nepřízeň] – ' + JSON.stringify(v190[5]));
assert(get({ akce: 'vybeh', cislo: 200, cas: '2026-12-10T09:00' }).pocasi[0] === '🌧️', 'detail výběhu má počasí');
const prof = get({ akce: 'profil', clen: 'M001', cas: '2026-12-10T09:00' });
assert(prof.ucasti.find(x => x.cislo === 190).pocasi[1] === -3, 'profil: počasí u účasti');
assert(!JSON.stringify(pv).includes('@'), 'žádné e-maily');

/* ---------- vypnutí a chyba sítě ---------- */
nastav('pocasi_zapnuto', 'ne');
assert(/vypnuté/.test(run('aktualizovatPocasi_(new Date(2026, 11, 24, 21, 0))')), 'vypnuto v Nastavení → nic');
nastav('pocasi_zapnuto', 'ano');
ctx.odpovedUrl = () => ({ kod: 500, text: 'chyba' });
g('Počasí', radekPocasi(205), 3).v = '';   // chybějící počasí → přepočet ho zkusí stáhnout
t = run('prepocitatUcasti()');
assert(/Přepočet hotový/.test(t) && /Počasí se nepodařilo stáhnout/.test(t), 'výpadek Open-Meteo přepočet nezastaví – ' + t);

/* ---------- záloha bez listu Počasí (starší záloha) ---------- */
run('var Z = nacistZalohu_({ getSheetByName: function (n) { return n === "Počasí" ? null : SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); } })');
assert(run('Z.listy.pocasi') === undefined, 'starší záloha bez Počasí jde načíst');
const predObnovou = radekPocasi(206);
run('zapsatData_(SpreadsheetApp.getActiveSpreadsheet(), Z)');
assert(radekPocasi(206) === predObnovou && g('Počasí', radekPocasi(200), 8).v === 'ne', 'obnova ze starší zálohy list Počasí nechá být');
