// Test Kilometrů pro dobrou věc (Charita.gs) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/charita.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Charita.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 120; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');
const zeb = cas => get({ akce: 'zebricek', cas });

run('zalozitStrukturu()');
assert(ss.getSheetByName('Dárci') && ss.getSheetByName('Hlasy'), 'listy Dárci a Hlasy existují');
nastav('km_beh_vychozi', '8');
run('vygenerovatVybehy("2027-07-14")');
const C = ss.getSheetByName('Členové');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true], ['M002', 'Petr Pokusný', '', 'běh', 'člen', '', true],
 ['H001', 'Host Čekající', '', 'běh', 'host_čeká', '', true]].forEach((r, i) => C.getRange(2 + i, 1, 1, 7).setValues([r]));
const U = ss.getSheetByName('Účasti'); let row = 2;
const ucast = (c, clen, km, odhad) => U.getRange(row, 1, 1, 7).setValues([['U' + String(row++).padStart(5, '0'), c, clen, 'běh', km, odhad, 'QR']]);
[210, 211, 212, 213, 214, 215].forEach(c => ucast(c, 'M001', 10, false));   // Jana 6× 10 km (leden–únor 2027)
[210, 211].forEach(c => ucast(c, 'M002', 5, true));                         // Petr 2× odhad 5 km
ucast(210, 'H001', 7, false);                                               // neschválený host se nepočítá
ucast(205, 'M001', 9, false);                                               // 2026 – mimo akci

assert(zeb('2027-03-01T09:00').charita === null, 'bez aktivního dárce se karta neukáže');
const D = ss.getSheetByName('Dárci');
D.getRange(2, 1, 1, 8).setValues([['BK Ludgeřovice', 1, '', '', '', true, true, '']]);
D.getRange(3, 1, 1, 8).setValues([['Obec', 5, 200, '2027/1', '', false, true, 'zatím bez souhlasu']]);
D.getRange(4, 1, 1, 8).setValues([['Firma neaktivní', 3, '', '', '', true, false, '']]);

let ch = zeb('2027-03-01T09:00').charita;
assert(ch && ch.ted.klic === '2027/1' && ch.ted.nazev === '1. pololetí 2027', 'aktuální pololetí');
assert(ch.ted.km === 70, 'km: zadané + odhady zapsaných, bez neschváleného hosta a bez 2026 – ' + ch.ted.km);
assert(ch.ted.darci.length === 2 && ch.ted.sazba === 6, 'jen aktivní dárci, sazba 1 + 5 Kč');
assert(ch.ted.castka === 70 + 200 && ch.ted.darci.find(x => x.sazba === 5).castka === 200, 'strop dárce za pololetí (350 → 200)');
assert(ch.ted.darci.find(x => x.sazba === 5).jmeno === 'Nejmenovaný dárce' && !JSON.stringify(ch).includes('Obec') && !JSON.stringify(ch).includes('souhlasu'), 'bez souhlasu jméno ani poznámka nejdou ven');
assert(ch.ted.graf.length === 8 && ch.ted.graf[0][0] === 210 && ch.ted.graf[7][2] === 0 && ch.ted.graf[0][2] === 15, 'graf km po výbězích');
assert(ch.ted.hlasovani.stav === 'pred' && ch.ted.hlasovani.od === '16. 6. 2027' && ch.ted.hlasovani.vybehy.join() === '233,234,235', 'hlasuje se poslední 3 středy pololetí');

nastav('charita_odhad', 'ne');
assert(zeb('2027-03-01T09:00').charita.ted.km === 60, 'charita_odhad = ne → jen zadané km');
nastav('charita_odhad', 'ano');

ch = zeb('2026-12-10T09:00').charita;
assert(ch.ted.klic === '2027/1' && ch.ted.km === 0 && ch.ted.zacina === '6. 1. 2027', 'před startem: 1. pololetí 2027, 0 km');

/* hlasování */
assert(!get({ akce: 'stav', cas: '2027-06-16T17:10' }).hlasovani, 'bez možností se nehlasuje');
nastav('charita_moznosti', 'Hospic; Útulek; Dětský domov');
assert(!get({ akce: 'stav', cas: '2027-06-09T17:10' }).hlasovani, 'mimo hlasovací středu nic');
const st = get({ akce: 'stav', cas: '2027-06-16T17:10' });
assert(st.hlasovani && st.hlasovani.moznosti.length === 3 && st.hlasovani.minUcasti === 5, 'hlasovací středa: stav nese možnosti');

casNa('2027-06-16T17:10');
assert(post({ akce: 'hlas', clen: 'M001', volba: 'Hospic' }).kod === 'nezapsan', 'nezapsaný hlasovat nemůže');
assert(post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' }).ok, 'Jana se zapíše');
assert(post({ akce: 'hlas', clen: 'M001', volba: 'Něco jiného' }).kod === 'volba', 'jen nabízené možnosti');
assert(get({ akce: 'hlas', clen: 'M001', volba: 'Hospic', cas: '2027-06-16T17:10' }).test && ss.getSheetByName('Hlasy').getLastRow() <= 1, 'GET jen zkouška');
let h = post({ akce: 'hlas', clen: 'M001', volba: 'Hospic' });
assert(h.ok && g('Hlasy', 2, 3).v === 'Hospic' && g('Hlasy', 2, 1).v === '2027/1', 'hlas se uloží');
assert(post({ akce: 'zapis', clen: 'M002', aktivita: 'běh' }).ok && post({ akce: 'hlas', clen: 'M002', volba: 'Útulek' }).kod === 'malo_ucasti', 'málo účastí → hlasovat nejde');
casNa('2027-06-16T17:50');
assert(post({ akce: 'hlas', clen: 'M001', volba: 'Útulek' }).kod === 'mimo_okno', 'po okně zápisu hlasovat nejde');
casNa('2027-06-23T17:10');
post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' });
assert(post({ akce: 'hlas', clen: 'M001', volba: 'Útulek' }).ok && g('Hlasy', 2, 3).v === 'Útulek' && !(g('Hlasy', 3, 1) || {}).v, 'nový hlas přepíše starý');
const z1 = zeb('2027-06-24T09:00').charita;
assert(z1.ted.hlasovani.stav === 'probiha' && !z1.ted.hlasovani.vysledek && !JSON.stringify(z1).includes('hlasu'), 'během hlasování výsledky nejsou vidět');
const z2 = zeb('2027-07-08T09:00').charita;
assert(z2.ted.klic === '2027/2' && z2.minule && z2.minule.klic === '2027/1', 'v 2. pololetí je vidět i minulé');
assert(z2.minule.hlasovani.stav === 'skonceno' && z2.minule.hlasovani.vysledek[0].volba === 'Útulek' && z2.minule.hlasovani.vysledek[0].hlasu === 1, 'po skončení výsledek');
assert(!JSON.stringify(z2).includes('M001'), 'kdo jak hlasoval, se neukazuje');
assert(z2.ted.darci.length === 1, 'dárce jen pro 2027/1 se v 2. pololetí nepočítá');
