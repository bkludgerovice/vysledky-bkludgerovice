// Test Fáze 12r: kvartální losování přes účasti NEBO body, lístky, list Ceny, kartička v profilu. Smyšlená jména.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/losovani.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 90; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };

run('zalozitStrukturu()');
assert(ss.getSheetByName('Ceny') && g('Ceny', 1, 1).v === 'Kvartál' && g('Ceny', 1, 8).v === 'Vylosováno', 'list Ceny založen (Kvartál … Vylosováno za vzorcem)');
assert(run('nacistNastaveni()').losovani_kvartal_min_body === '150', 'Nastavení: losovani_kvartal_min_body = 150');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
nastav('losovani_od', '2026'); nastav('losovani_kvartal_min', '3'); nastav('losovani_kvartal_min_body', '60');
run('vygenerovatVybehy("2026-12-09")');   // 206 = 9. 12. 2026
[['M001', 'Alena Zkušební', '', 'běh', 'člen', '', true, ''],
 ['M002', 'Bohdan Pokusný', '', 'běh', 'člen', '', true, ''],
 ['M003', 'Cyril Vzorový', '', 'NW', 'člen', '', true, ''],
 ['M004', 'Dana Skrytá', '', 'běh', 'člen', '', true, ''],
 ['M005', 'Emil Málokdy', '', 'běh', 'člen', '', true, '']].forEach((r, i) => ss.getSheetByName('Členové').getRange(2 + i, 1, 1, 8).setValues([r]));
g('Členové', 5, 15).v = true;   // Dana: Skrýt v žebříčku
g('Členové', 3, 12).v = 'M001'; g('Členové', 2, 12).v = '';   // Bohdana přivedla Alena (+5 b. Aleně v den Bohdanovy 1. účasti)
const U = ss.getSheetByName('Účasti'); let i = 0;
const ucast = (v, c, km, akt) => U.getRange(2 + i, 1, 1, 7).setValues([['U' + String(++i).padStart(5, '0'), v, c, akt || 'běh', km, false, 'QR']]);
// Alena: 3 účasti v Q4 po 5 km (30 b. + 15 km + odznak + 5 za parťáka) → jen účasti = 1 lístek
[204, 205, 206].forEach(v => ucast(v, 'M001', 5));
// Bohdan: 2 účasti v Q4, ale dlouhé (2 × 10 + 2 × 25 km + odznaky) → jen body = 1 lístek
[205, 206].forEach(v => ucast(v, 'M002', 25));
// Cyril: série 194–197 přes hranici kvartálu (197 = 7. 10. je 4. v řadě → +5 do Q4), pak 204–206 → 4 účasti v Q4 = obě podmínky, 2 lístky
[194, 195, 196, 197, 204, 205, 206].forEach(v => ucast(v, 'M003', 10, 'NW'));
// Dana (skrytá): 3 účasti → v osudí
[203, 204, 205].forEach(v => ucast(v, 'M004', 4));
// Emil: 1 účast → mimo
ucast(206, 'M005', 5);

const ted = new Date(2026, 11, 10, 9);
let d = run('nacistData_(new Date(2026, 11, 10, 9))');
const hod = run('hodnoceni_(nacistData_(new Date(2026, 11, 10, 9))).lide');
// bonusy za odznaky v kvartálu (podle výběhu, kdy odznak přišel)
const kat = run('katalogOdznaku_(nacistOdznaky_())');
const datumQ = c => run('kvartalProDatum_(datumVybehu(' + c + ')).klic');
const bonus = (id, q) => hod[id].odznaky.filter(o => datumQ(o.cislo) === q).reduce((s, o) => s + (kat[o.kod][3] || 0), 0);
assert(hod.M001.kvartaly['2026-4'] === 3 * 10 + 15 + bonus('M001', '2026-4') + 5 && hod.M002.kvartaly['2026-4'] === 2 * 10 + 50 + bonus('M002', '2026-4'),
  'body za kvartál = účast + km + odznaky (+ parťák): Alena ' + hod.M001.kvartaly['2026-4'] + ', Bohdan ' + hod.M002.kvartaly['2026-4']);
assert(datumQ(196) === '2026-3' && datumQ(197) === '2026-4', '196 = září, 197 = říjen');
assert(hod.M003.kvartaly['2026-3'] === 3 * 20 + bonus('M003', '2026-3') && hod.M003.kvartaly['2026-4'] === 4 * 20 + 5 + bonus('M003', '2026-4'),
  'série přes hranici kvartálu: bonus +5 za 4. středu v řadě jde do Q4 – ' + JSON.stringify(hod.M003.kvartaly));
assert(Object.values(hod).every(h => Object.values(h.kvartaly).reduce((a, b) => a + b, 0) === h.body), 'součet kvartálů = body celkem');

let kand = run('kandidatiLosovani_("2026-4", nacistData_(new Date(2026, 11, 10, 9)))');
const k = id => kand.find(x => x.id === id);
assert(kand.length === 4 && !k('M005'), 'v osudí 4 lidé, Emil s 1 účastí ne – ' + JSON.stringify(kand));
assert(k('M001').l === 1 && k('M002').l === 1 && k('M003').l === 2 && k('M004').l === 1, 'lístky: účasti 1, body 1, obě 2, skrytá 1');
assert(run('pocetListku_(' + JSON.stringify(kand) + ')') === 5, 'celkem 5 lístků');

/* vážený výběr: Cyril (2 lístky) zabírá 2/5 osudí – pořadí podle jména: Alena, Bohdan, Cyril, Cyril, Dana */
const vyber = r => run('vybratVyherce_(' + JSON.stringify(kand) + ', ' + r + ')').id;
assert(vyber(0) === 'M001' && vyber(0.25) === 'M002' && vyber(0.45) === 'M003' && vyber(0.75) === 'M003' && vyber(0.85) === 'M004', 'lístky = vyšší šance (2 lístky = 2/5)');
const tri = run('vybratVyherce2_(' + JSON.stringify(kand) + ', 3, [0.5, 0.5, 0.5])');
assert(tri.length === 3 && new Set(tri.map(x => x.id)).size === 3 && tri[0].id === 'M003', 'po výhře jdou z osudí všechny lístky výherce – ' + tri.map(x => x.id));

/* list Ceny: 3 ceny pro 2026-4 (jedna jako „datum“, druhá bez pořadí), jedna pro jiný kvartál */
const C = ss.getSheetByName('Ceny');
C.getRange(2, 1, 1, 5).setValues([['2026-4', 2, 'Poukaz do sportovního obchodu', 'Sport Příklad', 'https://example.org/sport']]);
C.getRange(3, 1, 1, 5).setValues([['2026-4', 1, 'Běžecké boty', 'Obchod Ukázka', 'javascript:alert(1)']]);
C.getRange(4, 1, 1, 5).setValues([['2026-4', 3, 'Klubové triko', '', '']]);
C.getRange(5, 1, 1, 5).setValues([[new Date(2027, 0, 1), 1, 'Čelovka', 'Partner Q1', '']]);   // tabulka z „2027-1“ udělala datum
const ceny = run('nacistCeny_()');
assert(ceny['2026-4'].map(x => x.c).join('|') === 'Běžecké boty|Poukaz do sportovního obchodu|Klubové triko' && ceny['2026-4'][0].o === '' && ceny['2026-4'][1].o === 'https://example.org/sport', 'ceny seřazené od 1. místa, jen https odkazy');
assert(ceny['2027-1'] && ceny['2027-1'][0].c === 'Čelovka', 'kvartál z buňky, ze které tabulka udělala datum');

/* žebříček: ceny kvartálu, stav lidí, štítek */
let z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(z.kvartal.k === '2026-4' && z.kvartal.n === 4 && z.kvartal.min === 3 && z.kvartal.minBody === 60 && !z.kvartal.stav, 'žebříček: kvartál, 4 v osudí, obě hranice');
assert(z.kvartal.ceny.length === 3 && z.kvartal.ceny[0].c === 'Běžecké boty' && z.kvartal.ceny[0].pa === 'Obchod Ukázka' && !z.kvartal.ceny[0].o && z.kvartal.ceny[1].o === 'https://example.org/sport', 'žebříček: ceny 1.–3. místo s partnery');
const L = j => z.lide.find(l => l.j === j);
assert(L('Bohdan Pokusný').q === 2 && L('Bohdan Pokusný').qb === 95 && L('Bohdan Pokusný').ql === 1 && L('Cyril Vzorový').ql === 2 && !L('Emil Málokdy').ql, 'u lidí q / qb / ql');
assert(!z.lide.some(l => l.j === 'Dana Skrytá'), 'skrytá není v žebříčku');
assert(!JSON.stringify(z).includes('@'), 'žádné e-maily');

/* losování s cenami z listu: 3 ceny, nahody vyberou Cyrila, pak Alenu, pak Danu */
let vys = run('provestLosovani_(kvartal_(2026, 4), nacistData_(new Date(2026, 11, 10, 9)), new Date(2026, 11, 10, 9), { nahody: [0.5, 0, 0.99] })');
assert(vys.vyherci.map(x => x.id).join() === 'M003,M001,M004', 'losuje se od 1. místa, každý jednou – ' + vys.vyherci.map(x => x.id));
assert(g('Ceny', 3, 6).v === 'M003' && g('Ceny', 2, 6).v === 'M001' && g('Ceny', 4, 6).v === 'M004' && /10\. 12\. 2026/.test(g('Ceny', 3, 8).v) && !g('Ceny', 5, 6).v, 'výherci zapsaní do listu Ceny (jen daný kvartál)');
const ul = JSON.parse(M.props.get('losovani_2026-4'));
assert(ul.pocet === 4 && ul.listku === 5 && ul.ceny[0].c === 'Běžecké boty' && /1\. Běžecké boty/.test(ul.cena), 'výsledek uložen i s cenami');
run('smazatMezipameti_()');
z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
const x = z.losovani['2026-4'].x;
assert(x.length === 3 && x[0].j === 'Cyril Vzorový' && x[0].p === 1 && x[0].pa === 'Obchod Ukázka' && x[2].j === 'vylosovaný člen' && x[2].c === 'Klubové triko', 'web: výherci u cen, skrytá jako „vylosovaný člen“');
const prehled = C && ss.getSheetByName('Losování').getRange(1, 1, 40, 5).getValues().map(r => r.join('|')).join('\n');
assert(/Jméno\|Účastí\|Body v kvartálu\|Lístky/.test(prehled) && /Cyril Vzorový\|4\|125\|2/.test(prehled) && /lístků 5/.test(prehled), 'list Losování: body a lístky');

/* opakované losování: méně lidí v osudí než cen → poslední cena bez výherce */
nastav('losovani_kvartal_min', '4'); nastav('losovani_kvartal_min_body', '0');   // body vypnuté: jen Cyril
vys = run('provestLosovani_(kvartal_(2026, 4), nacistData_(new Date(2026, 11, 10, 9)), new Date(2026, 11, 10, 9), { nahody: [0.1] })');
assert(vys.vyherci.length === 1 && vys.vyherci[0].id === 'M003' && g('Ceny', 3, 6).v === 'M003' && g('Ceny', 2, 6).v === '' && g('Ceny', 2, 8).v === '', 'opakované losování přepíše list Ceny; 0 bodů = cesta přes body vypnutá');
/* bez cen v listu: počet a text z dialogu */
vys = run('provestLosovani_(kvartal_(2026, 3), nacistData_(new Date(2026, 11, 10, 9)), new Date(2026, 11, 10, 9), { pocet: 2, cena: "poukaz" })');
nastav('losovani_kvartal_min', '1');
vys = run('provestLosovani_(kvartal_(2026, 3), nacistData_(new Date(2026, 11, 10, 9)), new Date(2026, 11, 10, 9), { pocet: 2, cena: "poukaz" })');
assert(vys.vyherci.length === 1 && vys.ceny[0].c === 'poukaz' && JSON.parse(M.props.get('losovani_2026-3')).cena === 'poukaz', 'bez cen v listu: cena z dialogu');
nastav('losovani_kvartal_min', '3'); nastav('losovani_kvartal_min_body', '60');
M.props.delete('losovani_2026-4'); M.props.delete('losovani_2026-3');

/* profil: kartička losování */
let p = run('profil_("M002", new Date(2026, 11, 10, 9))').losovani;
assert(p.k === '2026-4' && p.n === 2 && p.b === 95 && p.l === 1 && p.min === 3 && p.minBody === 60 && p.zbyva === 3, 'profil Bohdan: 2/3 účastí, 95/60 b., 1 lístek, zbývají 3 středy (16., 23., 30. 12.) – ' + JSON.stringify(p));
assert(p.pravidla.ucast === 10 && p.pravidla.km === 1 && p.pravidla.serieOd === 4 && p.pravidla.partaPrvni === 5 && p.pravidla.parta === 20, 'profil: pravidla bodů z Nastavení');
p = run('profil_("M001", new Date(2026, 11, 9, 20))').losovani;
const p5 = run('profil_("M005", new Date(2026, 11, 2, 12))').losovani;
assert(p.zbyva === 3 && p5.zbyva === 5 && p5.l === 0, 've středu po zápisu se dnešek nepočítá (3); jinak dnešní středa ano (2. 12. → 5)');
nastav('losovani_od', '2027');
p = run('profil_("M001", new Date(2026, 11, 10, 9))').losovani;
assert(p.pristi && p.k === '2027-1' && p.n === 0 && p.b === 0 && p.zbyva === 13, 'před startem: kartička pro 1. čtvrtletí 2027 (13 střed) – ' + JSON.stringify(p));
run('smazatMezipameti_()');
z = get({ akce: 'zebricek', cas: '2026-12-10T09:00' });
assert(z.kvartal.pristi && z.kvartal.pristi.k === '2027-1' && z.kvartal.ceny.length === 1 && z.kvartal.ceny[0].c === 'Čelovka', 'před startem: web ukáže ceny prvního kvartálu');
nastav('losovani_zapnuto', 'ne');
assert(run('profil_("M001", new Date(2026, 11, 10, 9))').losovani === null, 'losování vypnuté: žádná kartička');

/* připomínka adminovi: lístky a ceny */
nastav('losovani_zapnuto', 'ano'); nastav('losovani_od', '2026');
run('nacistNastaveni = (function (f) { return function () { var o = f(); o.admin_email = "admin@example.org"; return o; }; })(nacistNastaveni)');
run('pripomenoutLosovani_(new Date(2027, 0, 1, 2), nacistData_(new Date(2026, 11, 10, 9)))');
const mail = M.maily[M.maily.length - 1];
assert(mail && /5 lístků/.test(mail[2]) && /nebo aspoň 60 bodů/.test(mail[2]) && /1\. Běžecké boty \(Obchod Ukázka\)/.test(mail[2]), 'připomínka: lístky, obě podmínky a ceny – ' + (mail && mail[2]));
