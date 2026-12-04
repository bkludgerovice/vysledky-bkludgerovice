// Test Fáze 9 (žebříčky, série, klubové statistiky) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/statistiky.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const vr = c => { for (let r = 2; r < 300; r++) if (g('Výběhy', r, 1).v === c) return r; };

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
run('vygenerovatVybehy("2026-12-09")');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, 'jana@example.org'],
 ['M002', 'Petr Pokusný', '', 'NW', 'člen', '', true, ''],
 ['H001', 'Jana Zkusebni', '', 'běh', 'sloučen', 'M001', true, ''],
 ['H002', 'Neschválený Host', '', 'běh', 'host_čeká', '', true, '']].forEach((r, i) => ss.getSheetByName('Členové').getRange(2 + i, 1, 1, 8).setValues([r]));

// účasti: Jana 202,203,204(zrušen),205,206 → série 4 (zrušený nepřeruší); Petr 205 NW; H001 = Jana na 201 (2025? ne, 201 = 4. 11. 2026)
const U = ss.getSheetByName('Účasti');
[['U00001', 201, 'H001', 'běh', 10, false, 'fotka'], ['U00002', 202, 'M001', 'běh', 8, true, 'QR'],
 ['U00003', 203, 'M001', 'běh', 9.5, false, 'QR'], ['U00004', 205, 'M001', 'běh', 8, true, 'QR'],
 ['U00005', 206, 'M001', 'běh', 11, false, 'QR'], ['U00006', 205, 'M002', 'NW', 6, true, 'QR'],
 ['U00007', 206, 'H002', 'běh', 8, true, 'QR'], ['U00008', 206, 'M001', 'běh', 8, true, 'QR'],   // duplicita
 ['U00009', 150, 'M002', 'NW', 7, false, 'fotka']]   // 150 = 2025
  .forEach((r, i) => U.getRange(2 + i, 1, 1, 7).setValues([r]));
g('Výběhy', vr(204), 3).v = 'zrušen';
g('Výběhy', vr(205), 6).v = 20; g('Výběhy', vr(205), 9).v = 7;   // 205: 20 lidí z fotky, trasa 7 km

let z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(z.ok && z.rok === 2026, 'žebříček načten');
assert(!JSON.stringify(z).includes('@'), 'žádné e-maily');
const jana = z.lide.find(l => l.j === 'Jana Zkušební'), petr = z.lide.find(l => l.j === 'Petr Pokusný');
assert(!z.lide.some(l => /Neschválený|Zkusebni/.test(l.j)), 'neschválený host a sloučené ID nejsou v žebříčku zvlášť');
assert(jana.r[2026].b[0] === 5 && jana.r[2026].b[1] === 46.5, 'Jana 2026: 5 účastí (vč. sloučeného hosta, bez duplicity), 46,5 km – ' + JSON.stringify(jana.r[2026]));
assert(jana.r[2026].b[2] === 16, 'z toho odhadem 16 km');
assert(jana.s === 5 && jana.sMax === 5, 'série 5: 201, 202, 203, (204 zrušen), 205, 206 – ' + jana.s + '/' + jana.sMax);
assert(petr.r[2025].w[0] === 1 && petr.r[2026].w[0] === 1 && petr.s === 0, 'Petr: NW 2025 i 2026, aktuální série 0');
assert(z.klub.roky[2026].lidi === 2 && z.klub.celkem.lidi === 2, 'pojmenovaní lidé: 2');
const p205 = z.prubeh.find(x => x[0] === 205);
assert(p205[2] === 20 && p205[3] === 8 + 6 + 18 * 7, 'výběh 205: 20 lidí, km = 8 + 6 + 18 nepojmenovaných × 7 = ' + p205[3]);
assert(!z.prubeh.some(x => x[0] === 204) && !z.prubeh.some(x => x[0] === 207), 'zrušený a budoucí výběh se nepočítá');
assert(z.klub.celkem.rekord.cislo === 205 && z.vyzva && z.vyzva.km === 5000 && z.losovaniMin === 20, 'rekord, klubová výzva, losování');

let m = get({ akce: 'moje', clen: 'M001', cas: '2026-12-10T09:00' });
assert(m.souhrn.serie === jana.s && m.parta.length === 1 && m.parta[0].jmeno === 'Petr Pokusný' && m.parta[0].spolu === 1, 'moje: série a parta (bez neschváleného hosta)');

/* virtuální cesta */
assert(z.cesta && z.cesta.id === 'maratony' && z.cesta.od === 2027, 'cesta: výchozí okruh Evropou od 2027 – ' + JSON.stringify(z.cesta));
let c = get({ akce: 'cesta', cas: '2026-12-10T09:00' });
assert(c.ok && c.km === 0 && c.rok === 2026 && !JSON.stringify(c).includes('lide'), 'cesta 2026: před startem 0 km, bez seznamu lidí');
run('nacistNastaveni = (function (f) { return function () { var o = f(); o.klubova_cesta_od = "2026"; return o; }; })(nacistNastaveni)');
c = get({ akce: 'cesta', cas: '2026-12-10T09:00' });
assert(c.km === z.klub.roky[2026].km && c.km > 0, 'cesta od 2026: km klubu v sezóně = ' + c.km);

/* losování o sezónní cenu */
run('nacistNastaveni = (function (f) { return function () { var o = f(); o.losovani_min_ucasti = "2"; return o; }; })(nacistNastaveni)');
let kand = run('kandidatiLosovani_(2026, nacistData_(new Date(2026, 11, 10)))');
assert(kand.length === 1 && kand[0].id === 'M001' && kand[0].n === 5, 'losování 2026 (min 2): v osudí jen Jana s 5 účastmi – ' + JSON.stringify(kand));
assert(run('kandidatiLosovani_(2025, nacistData_(new Date(2026, 11, 10)))').length === 0, 'losování 2025: Petr má jen 1 účast → nikdo');
run('nacistNastaveni = (function (f) { return function () { var o = f(); o.losovani_min_ucasti = "1"; return o; }; })(nacistNastaveni)');
kand = run('kandidatiLosovani_(2026, nacistData_(new Date(2026, 11, 10)))');
assert(kand.length === 2 && !kand.some(x => x.id === 'H002'), 'min 1: Jana a Petr, neschválený host ne');
assert(run('vybratVyherce_(' + JSON.stringify(kand) + ', 0.99)').id === kand[1].id && run('vybratVyherce_(' + JSON.stringify(kand) + ', 0)').id === kand[0].id, 'výběr podle náhody');
const vyhra = run('vybratVyherce_(' + JSON.stringify(kand) + ')');
assert(kand.some(x => x.id === vyhra.id), 'náhodný výherce je z osudí');
M.props.set('losovani_2026', JSON.stringify({ id: 'H001', jmeno: 'x', pocet: 2, datum: '' }));
M.props.set('losovani_2025', JSON.stringify({ id: 'H002', jmeno: 'y', pocet: 1, datum: '' }));
run('smazatMezipameti_()');
z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(z.losovani['2026'] && z.losovani['2026'].j === 'Jana Zkušební' && !z.losovani['2025'], 'žebříček: výherce přes sloučené ID, neschválený host se neukáže – ' + JSON.stringify(z.losovani));
