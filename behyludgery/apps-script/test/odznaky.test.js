// Test Fáze 10 (body, úrovně, odznaky) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/odznaky.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
run('vygenerovatVybehy("2026-12-09")');
const C = ss.getSheetByName('Členové');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, '', '', '', false, ''],
 ['M002', 'Petr Pokusný', '', 'běh', 'člen', '', true, '', '', '', false, 'M001']].forEach((r, i) => C.getRange(2 + i, 1, 1, 12).setValues([r]));
const U = ss.getSheetByName('Účasti'); let row = 2;
const ucast = (c, clen) => U.getRange(row, 1, 1, 7).setValues([['U' + String(row++).padStart(5, '0'), c, clen, 'běh', 8, false, 'QR']]);
for (let c = 191; c <= 200; c++) ucast(c, 'M001');   // 10 v řadě, 26. 8. – 28. 10. 2026
[180, 191, 200].forEach(c => ucast(c, 'M002'));       // Petr: návrat na 191, 3 účasti → Jana „přivedla parťáka“

const z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
const jana = z.lide.find(l => l.j === 'Jana Zkušební'), petr = z.lide.find(l => l.j === 'Petr Pokusný');
const ma = (l, k) => l.o.includes(k);
['prvni', 'ucast-beh-1', 'ucast-beh-10', 'km-beh-50', 'serie-4', 'serie-8', 'jubilejni', 'cely-mesic', 'privedl'].forEach(k => assert(ma(jana, k), 'Jana má ' + k));
assert(!ma(jana, 'serie-12') && !ma(jana, 'navrat') && !ma(jana, 'km-beh-100'), 'Jana nemá série 12, návrat, 100 km');
// body: 10× (10 + 8 km) = 180, série od 4.: 7 × 5 = 35, odznaky 5+10+10+20+20+40+10+15+0 = 130, parťák 20 → 365
assert(jana.b === 365, 'Jana body 365 – ' + jana.b);
assert(jana.u === 'Středeční pravidelník' && jana.r[2026].p === 365, 'úroveň podle bodů, body za sezónu');
assert(ma(petr, 'navrat') && ma(petr, 'jubilejni') && !ma(petr, 'privedl'), 'Petr: návrat a jubilejní');
assert(z.odznaky['serie-4'][1] === '🔥' && z.urovne.length >= 2, 'katalog odznaků a úrovně pro web');

const m = get({ akce: 'moje', clen: 'M001', cas: '2026-10-28T20:00' });   // večer výběhu 200
const h = m.hodnoceni;
assert(h && h.body === 365 && h.dalsi.nazev === 'Ludgeřovická stálice' && h.dalsi.body === 400, 'moje: body a další úroveň');
assert(h.dnes.map(x => x.kod).join() === 'ucast-beh-10,jubilejni,privedl', 'moje: dnes získané odznaky – ' + h.dnes.map(x => x.kod));
assert(h.blizko.length && h.blizko[0].ma <= h.blizko[0].cil && h.blizko.every(x => x.nazev), 'moje: nejbližší odznaky s průběhem');
g('Odznaky', 2, 9).v = false;   // vypnutý odznak (ucast-beh-1) se nepočítá
assert(!get({ akce: 'zebricek', cas: '2026-12-10T09:00' }).lide.find(l => l.j === 'Jana Zkušební').o.includes('ucast-beh-1'), 'vypnutý odznak se nezobrazí');

/* dočasný klíč k fotkám */
assert(get({ akce: 'fotky', klic: 'x' }).kod === 'klic', 'bez klíče fotky nevydá');
run('povolitStazeniFotek()');
const klic = run("PropertiesService.getScriptProperties().getProperty('fotky_klic')");
const sez = get({ akce: 'fotky', klic });
assert(sez.ok && sez.vybehy.length >= 206 && sez.vybehy[0].cislo === 1, 'se správným klíčem seznam výběhů');
assert(get({ akce: 'foto', klic, cislo: 150 }).kod === 'bez_fotky', 'výběh bez odkazu na fotku');
run("PropertiesService.getScriptProperties().setProperty('fotky_klic_do', String(Date.now() - 1))");
assert(get({ akce: 'fotky', klic }).kod === 'klic', 'prošlý klíč neplatí');
