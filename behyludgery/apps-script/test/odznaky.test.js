// Test Fáze 10 (body, úrovně, odznaky) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/odznaky.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
const { ss, run, g } = M;
const SCHEMA_SLOUPEC = k => run('sloupce_(SCHEMA.clenove).' + k) + 1;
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
['prvni', 'ucast-beh-10', 'km-beh-50', 'serie-4', 'serie-8', 'jubilejni', 'cely-mesic', 'privedl'].forEach(k => assert(ma(jana, k), 'Jana má ' + k));
assert(!ma(jana, 'ucast-beh-1') && !z.odznaky['ucast-beh-1'] && !z.odznaky['ucast-nw-1'], 'za první účast jen jeden uvítací odznak (🌱 První výběh)');
assert(!ma(jana, 'serie-12') && !ma(jana, 'navrat') && !ma(jana, 'km-beh-100'), 'Jana nemá série 12, návrat, 100 km');
// body: 10× (10 + 8 km) = 180, série od 4.: 7 × 5 = 35, odznaky 5+10+20+20+40+10+15+0 = 120, parťák 5 (1. účast) + 20 (3 účasti) → 360
assert(jana.b === 360, 'Jana body 360 – ' + jana.b);
assert(jana.u === 'Středeční pravidelník' && jana.r[2026].p === 360, 'úroveň podle bodů, body za sezónu');
assert(z.pravidla && z.pravidla.ucast === 10 && z.pravidla.partaPrvni === 5 && z.pravidla.parta === 20, 'pravidla bodů pro stránku Jak to funguje');
assert(z.odznaky['serie-4'][3] === 20 && z.odznaky['serie-4'][4] === 4, 'katalog odznaků s bonusem a hodnotou');
assert(ma(petr, 'navrat') && ma(petr, 'jubilejni') && !ma(petr, 'privedl'), 'Petr: návrat a jubilejní');
assert(z.odznaky['serie-4'][1] === '🔥' && z.urovne.length >= 2, 'katalog odznaků a úrovně pro web');

const m = get({ akce: 'moje', clen: 'M001', cas: '2026-10-28T20:00' });   // večer výběhu 200
const h = m.hodnoceni;
assert(h && h.body === 360 && h.dalsi.nazev === 'Ludgeřovická stálice' && h.dalsi.body === 400, 'moje: body a další úroveň');
assert(h.dnes.map(x => x.kod).join() === 'ucast-beh-10,jubilejni,privedl', 'moje: dnes získané odznaky – ' + h.dnes.map(x => x.kod));
assert(h.blizko.length && h.blizko[0].ma <= h.blizko[0].cil && h.blizko.every(x => x.nazev), 'moje: nejbližší odznaky s průběhem');
g('Odznaky', 2, 9).v = false;   // vypnutý odznak (první v listu = ucast-beh-10) se nepočítá
assert(g('Odznaky', 2, 1).v === 'ucast-beh-10' && !get({ akce: 'zebricek', cas: '2026-12-10T09:00' }).lide.find(l => l.j === 'Jana Zkušební').o.includes('ucast-beh-10'), 'vypnutý odznak se nezobrazí');
g('Odznaky', 2, 9).v = true;

/* přivedený s jedinou účastí: +5 hned, 20 až po 3 účastech */
C.getRange(4, 1, 1, 12).setValues([['M003', 'Eva Nová', '', 'běh', 'člen', '', true, '', '', '', false, 'M001']]);
ucast(201, 'M003');
const jana2 = get({ akce: 'zebricek', cas: '2026-12-10T09:00' }).lide.find(l => l.j === 'Jana Zkušební');
assert(jana2.b === 365, 'parťák po 1. účasti +5 bodů – ' + jana2.b);

/* Skrýt v žebříčku: body, odznaky i losování ano, jméno veřejně ne */
const sk = SCHEMA_SLOUPEC('skryt');
const z1 = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
C.getRange(3, sk, 1, 1).setValues([[true]]);   // Petr skrytý
const z2 = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(!z2.lide.find(l => l.j === 'Petr Pokusný'), 'skrytý není v žebříčku');
assert(z2.lide.find(l => l.j === 'Jana Zkušební').b === 365, 'skrytý přivedený se pořád počítá tomu, kdo ho přivedl');
assert(z2.klub.roky[2026].lidi === z1.klub.roky[2026].lidi && z2.klub.roky[2026].km === z1.klub.roky[2026].km, 'skrytý se počítá do klubových čísel');
assert(!get({ akce: 'vybeh', cislo: 200, cas: '2026-12-10T09:00' }).lide.some(l => l.j === 'Petr Pokusný'), 'skrytý není ve výpisu výběhu');
const pp = get({ akce: 'profil', clen: 'M002', cas: '2026-12-10T09:00' });
assert(pp.ok && pp.body > 0 && pp.odznaky.some(o => o.kod === 'navrat'), 'skrytý má svůj profil s body a odznaky');
assert(!get({ akce: 'profil', clen: 'M001', cas: '2026-12-10T09:00' }).parta.some(p => p.jmeno === 'Petr Pokusný'), 'skrytý není v partě ostatních');
nastav('losovani_kvartal_min', '1');
assert(run("kandidatiLosovani_('2026-4', nacistData_(new Date('2026-12-10T09:00:00')))").some(k => k.id === 'M002'), 'skrytý je v osudí');
run("PropertiesService.getScriptProperties().setProperty('losovani_2026-4', JSON.stringify({ vyherci: ['M002'], jmena: ['Petr Pokusný'], pocet: 2 }))");
assert(run("vylosovani_(nacistData_(new Date('2026-12-10T09:00:00')))")['2026-4'].v[0] === 'vylosovaný člen', 'skrytý výherce bez jména');
C.getRange(3, sk, 1, 1).setValues([[false]]);

/* dočasný klíč k fotkám */
assert(get({ akce: 'fotky', klic: 'x' }).kod === 'klic', 'bez klíče fotky nevydá');
run('povolitStazeniFotek()');
const klic = run("PropertiesService.getScriptProperties().getProperty('fotky_klic')");
const sez = get({ akce: 'fotky', klic });
assert(sez.ok && sez.vybehy.length >= 206 && sez.vybehy[0].cislo === 1, 'se správným klíčem seznam výběhů');
assert(get({ akce: 'foto', klic, cislo: 150 }).kod === 'bez_fotky', 'výběh bez odkazu na fotku');
run("PropertiesService.getScriptProperties().setProperty('fotky_klic_do', String(Date.now() - 1))");
assert(get({ akce: 'fotky', klic }).kod === 'klic', 'prošlý klíč neplatí');
