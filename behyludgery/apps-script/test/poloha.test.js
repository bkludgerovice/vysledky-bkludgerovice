// Test kontroly polohy při zápisu přes QR (Api.gs, Nastavení sekce Poloha) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/poloha.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 90; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');

// Smyšlený start (není skutečné místo kontejneru – to je jen v tabulce).
const S = 50.0, D = 18.0;
const posun = (m, presnost) => ({ sirka: S + m / 111195, delka: D, presnost: presnost == null ? 10 : presnost });   // m metrů na sever

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8');
run('vygenerovatVybehy("2026-12-03")');
const cl = ss.getSheetByName('Členové');
[['M001', 'Jan Novák', '', 'běh', 'člen', '', true, ''], ['M002', 'Eva Svobodová', '', 'běh', 'člen', '', true, ''],
 ['M003', 'Petr Daleký', '', 'běh', 'člen', '', true, ''], ['M004', 'Iva Pozdní', '', 'běh', 'člen', '', true, '']]
  .forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([r]));

// Struktura: 3 nové sloupce až za vzorci Účastí
const U = ss.getSheetByName('Účasti');
assert(g('Účasti', 1, 10).f && g('Účasti', 1, 11).f, 'vzorce Jméno/Datum zůstaly ve sloupcích J a K');
assert(g('Účasti', 1, 12).v === 'Poloha (GPS)' && g('Účasti', 1, 13).v === 'Vzdálenost od startu (m)' && g('Účasti', 1, 14).v === 'Přesnost GPS (m)', 'hlavička L–N: poloha, vzdálenost, přesnost');
assert(/Struktura je v pořádku/.test(run('zalozitStrukturu()')), 'druhé spuštění struktury nic nemění');
while (U.getRange(2, 9).getValue() && /UKÁZKOVÝ/.test(U.getRange(2, 9).getValue())) U.deleteRow(2);   // ukázkové řádky pryč (prázdný list je dostane znovu)

// Bez souřadnic = kontrola vypnutá (stávající chování)
casNa('2026-12-09T17:05');
assert(get({ akce: 'stav', cas: '2026-12-09T17:10' }).poloha === false, 'stav: bez souřadnic poloha=false');
let r = post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' });
assert(r.ok && g('Účasti', 2, 3).v === 'M001' && !(g('Účasti', 2, 12) || {}).v, 'bez souřadnic: zápis bez polohy projde, sloupce polohy prázdné');

// Zapnout kontrolu
nastav('poloha_sirka', String(S)); nastav('poloha_delka', String(D).replace('.', ','));
const st = get({ akce: 'stav', cas: '2026-12-09T17:10' });
assert(st.poloha === true && st.polohaPresnost === 100 && !JSON.stringify(st).includes('50'), 'stav: poloha=true, souřadnice startu se neprozradí');

r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh' });
assert(!r.ok && r.kod === 'poloha' && /Bez polohy/.test(r.zprava) && /trenérovi/.test(r.zprava), 'bez polohy odmítnuto: ' + r.zprava);
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', poloha: posun(20, 150) });
assert(!r.ok && r.kod === 'poloha' && /nepřesná \(±150 m\)/.test(r.zprava), 'nepřesná poloha odmítnuta: ' + r.zprava);
r = post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', poloha: posun(400) });
assert(!r.ok && r.kod === 'poloha' && r.zprava.indexOf('Jsi moc daleko od startu. Povol polohu a zkus to u kontejneru.') === 0 && r.vzdalenost === undefined, 'daleko (400 m) odmítnuto, vzdálenost se neprozradí');
assert(run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Účasti"))') === 2, 'odmítnuté zápisy nic nezapsaly');

r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', poloha: posun(120, 25.4) });
assert(r.ok, 'v okruhu (120 m, ±25 m) zapsáno');
assert(g('Účasti', 3, 3).v === 'M002' && /^50\.00107\d, 18\.000000$/.test(g('Účasti', 3, 12).v) && g('Účasti', 3, 13).v === 120 && g('Účasti', 3, 14).v === 25, 'uložena poloha, vzdálenost 120 m a přesnost 25 m');
assert(!(g('Účasti', 3, 10) || {}).v && !(g('Účasti', 3, 11) || {}).v, 'zápis nesahá do sloupců se vzorci');

// Už zapsaný: hláška „už jsi zapsaný“ i bez polohy (opakovaný sken z domu)
assert(post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' }).kod === 'uz_zapsan', 'už zapsaný dostane „už zapsán“, ne chybu polohy');

// Host: taky jen s polohou
assert(post({ akce: 'host', jmeno: 'Nový Člověk', aktivita: 'běh' }).kod === 'poloha', 'nový účastník bez polohy odmítnut');
assert(run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Členové"))') === 5, 'odmítnutý host se do Členů neuložil');
r = post({ akce: 'host', jmeno: 'Nový Člověk', aktivita: 'běh', poloha: posun(5, 8) });
assert(r.ok && r.novyHost && g('Účasti', 4, 13).v === 5, 'nový účastník u kontejneru zapsán s polohou');

// Zkouška (test=1): poloha se kontroluje, ve zprávě je vzdálenost
r = get({ akce: 'zapis', clen: 'M003', aktivita: 'běh', test: '1', cas: '2026-12-09T17:10' });
assert(r.kod === 'poloha' && /^ZKOUŠKA – Bez polohy/.test(r.zprava), 'zkouška přes GET bez polohy: odmítnuto');
r = post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', test: true, cas: '2026-12-09T17:10', poloha: posun(60, 12) });
assert(r.ok && r.test && /Poloha: 60 m od startu, přesnost ±12 m/.test(r.zprava), 'zkouška s polohou ukáže vzdálenost: ' + r.zprava);
r = post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', test: true, cas: '2026-12-09T17:10', poloha: posun(400) });
assert(r.kod === 'poloha' && r.vzdalenost === 400, 'zkouška daleko: vrací vzdálenost 400 m pro ladění');

// Okruh a přesnost z Nastavení
nastav('poloha_okruh_m', '500');
assert(post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', test: true, cas: '2026-12-09T17:10', poloha: posun(400) }).ok, 'okruh 500 m: 400 m projde');
nastav('poloha_okruh_m', '150');
nastav('poloha_presnost_m', '30');
assert(post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', test: true, cas: '2026-12-09T17:10', poloha: posun(10, 40) }).kod === 'poloha', 'přesnost 30 m: ±40 m odmítnuto');
nastav('poloha_presnost_m', '100');

// Dodatečný zápis po okně
casNa('2026-12-09T19:30');
r = post({ akce: 'zapis', clen: 'M004', aktivita: 'běh', dodatecne: true });
assert(r.kod === 'poloha', 'dodatečný zápis z domu bez polohy odmítnut (poloha_i_dodatecne = ano)');
nastav('poloha_i_dodatecne', 'ne');
assert(get({ akce: 'stav', cas: '2026-12-09T19:30' }).polohaDodatecne === false, 'stav: polohaDodatecne=false');
r = post({ akce: 'zapis', clen: 'M004', aktivita: 'běh', dodatecne: true });
assert(r.ok && r.dodatecne, 'poloha_i_dodatecne = ne: dodatečný zápis jde bez polohy');

// Souřadnice vložené z Map Google do jedné buňky
nastav('poloha_delka', ''); nastav('poloha_sirka', '50.000000, 18.000000');
let np = run('nastaveniPolohy_()');
assert(np.zapnuto && np.sirka === 50 && np.delka === 18, 'jedna buňka „50.000000, 18.000000“ = šířka i délka');
nastav('poloha_sirka', '49,8912');
assert(run('nastaveniPolohy_()').zapnuto === false, 'jen šířka s desetinnou čárkou bez délky = vypnuto (nehádá se)');
nastav('poloha_sirka', 'nevím');
assert(run('nastaveniPolohy_()').zapnuto === false, 'nesmysl = vypnuto');

// Haversine: 1° šířky ≈ 111,2 km
assert(Math.abs(run('vzdalenostM_(50, 18, 51, 18)') - 111195) < 5, 'haversine: 1° šířky = 111,2 km');
assert(Math.abs(run('vzdalenostM_(50, 18, 50, 19)') - 71474) < 50, 'haversine: 1° délky na 50° s. š. ≈ 71,5 km');

// Záloha a obnova vezmou i polohu
run('var Z = nacistZalohu_(SpreadsheetApp.getActiveSpreadsheet())');
g('Účasti', 3, 13).v = 999;
run('zapsatData_(SpreadsheetApp.getActiveSpreadsheet(), Z)');
assert(g('Účasti', 3, 13).v === 120 && g('Účasti', 3, 3).v === 'M002', 'obnova ze zálohy vrátí i vzdálenost');
run('delete Z.zaVzorci');
g('Účasti', 3, 13).v = 777;
run('zapsatData_(SpreadsheetApp.getActiveSpreadsheet(), Z)');
assert(g('Účasti', 3, 13).v === 777, 'starší záloha bez polohy: sloupce polohy se nechají být');
