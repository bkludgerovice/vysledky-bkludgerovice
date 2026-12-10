// Test API pro odpípnutí bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/api.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
const { ss, run, g, maily } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const radky = n => run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("' + n + '"))');
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '206'); nastav('admin_email', 'admin@example.org');
run('vygenerovatVybehy("2026-12-03")');
const cl = ss.getSheetByName('Členové');
// ukázky smazal generátor; vlastní členové
[['M001', 'Jan Novák', '', 'běh', 'člen', '', true, 'tajny@example.org'],
 ['M002', 'Eva Svobodová', '', 'NW', 'člen', '', true, ''],
 ['M003', 'Honza Novák', '', 'běh', 'sloučen', 'M001', true, ''],
 ['M004', 'Petr Starý', '', 'běh', 'člen', '', false, '']].forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([r]));

let s = get({ akce: 'stav', cas: '2026-12-09T17:10' });
assert(s.otevreno && s.vybeh === 206 && s.nw === true && s.zapisDo === '17:45', 'středa 9. 12. 17:10: otevřeno, výběh 206, NW povolen');
s = get({ akce: 'stav', cas: '2026-12-10T17:10' });
assert(!s.otevreno && /jen ve středu/.test(s.zprava) && s.dalsi.vybeh === 207, 'čtvrtek: zavřeno, další výběh 207 – ' + s.zprava);
assert(/se otevře v 16:45/.test(get({ akce: 'stav', cas: '2026-12-09T16:30' }).zprava), 'před oknem');
assert(/skončil v 17:45/.test(get({ akce: 'stav', cas: '2026-12-09T17:50' }).zprava), 'po okně');
assert(get({ akce: 'stav', cas: '2026-07-08T17:00' }).otevreno, 'letní čas (červenec) – 17:00 otevřeno');

const seznam = get({ akce: 'clenove' }).clenove;
assert(seznam.map(c => c.id).join() === 'M002,M001' && !JSON.stringify(seznam).includes('@'), 'seznam: jen aktivní nesloučení, abecedně, bez e-mailů');

let r = get({ akce: 'zapis', clen: 'M001', aktivita: 'běh', test: '1', cas: '2026-12-09T17:10' });
assert(r.ok && r.test && /ZKOUŠKA/.test(r.zprava) && r.km === 8 && radky('Účasti') === 1, 'zkouška zápisu nic nezapíše');
assert(get({ akce: 'zapis', clen: 'M001', aktivita: 'běh' }).kod === 'mimo_okno', 'GET bez test a mimo okno odmítne');
assert(get({ akce: 'zapis', clen: 'M002', aktivita: 'NW', test: '1', cas: '2026-12-02T17:10' }).kod === 'aktivita', 'výběh 205: NW se ještě neeviduje');

assert(post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' }).kod === 'mimo_okno', 'POST mimo okno odmítne');
casNa('2026-12-09T17:05');
r = post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' });
assert(r.ok && !r.test && r.vybeh === 206, 'skutečný zápis: ' + r.zprava);
assert(g('Účasti', 2, 1).v === 'U00001' && g('Účasti', 2, 2).v === 206 && g('Účasti', 2, 3).v === 'M001' && g('Účasti', 2, 5).v === 8 && g('Účasti', 2, 7).v === 'QR', 'řádek v Účastech (ID, výběh, člen, km 8, zdroj QR)');
assert(g('Výběhy', 207, 1).v === 206 && g('Výběhy', 207, 10).v === 6, 'výběh 206 přidán do listu Výběhy (km NW 6)');
assert(post({ akce: 'zapis', clen: 'M001', aktivita: 'NW' }).kod === 'uz_zapsan', 'podruhé: už zapsán');
assert(post({ akce: 'zapis', clen: 'M003', aktivita: 'běh' }).kod === 'uz_zapsan', 'sloučený M003 se počítá jako M001');
assert(post({ akce: 'zapis', clen: 'M999', aktivita: 'běh' }).kod === 'neznamy_clen', 'neznámé ID');
assert(post({ akce: 'zapis', clen: 'M002', aktivita: 'plavání' }).kod === 'aktivita', 'neplatná aktivita');
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'nw' });
assert(r.ok && g('Účasti', 3, 4).v === 'NW' && g('Účasti', 3, 5).v === 6, 'NW zápis s km 6');

assert(post({ akce: 'host', jmeno: 'Jana', aktivita: 'běh' }).kod === 'jmeno', 'host: jen křestní jméno odmítne');
assert(post({ akce: 'host', jmeno: 'J. N', aktivita: 'běh' }).kod === 'jmeno', 'host: zkratky odmítne');
get({ akce: 'clenove' }); // naplní cache
r = post({ akce: 'host', jmeno: '  jana   nová ', aktivita: 'běh', pozval: 'M002' });
assert(r.ok && r.novyHost && r.clen.id === 'H001' && r.clen.jmeno === 'Jana Nová', 'nový host H001 „Jana Nová“');
assert(g('Členové', 6, 1).v === 'H001' && g('Členové', 6, 5).v === 'host_čeká' && g('Účasti', 4, 3).v === 'H001', 'host uložen a zapsán');
assert(g('Členové', 6, 12).v === 'M002', 'u hosta uloženo, kdo ho přivedl');
run('SpreadsheetApp.getUi = function () { return { ButtonSet: { YES_NO: 1 }, Button: { YES: 1 }, alert: function (t, m) { globalThis.UI = (globalThis.UI || []).concat([String(t) + String(m || "")]); return 1; } }; }');
run('schvalitHosty()');
assert(g('Členové', 6, 5).v === 'host_schválen' && /Jana Nová/.test(run('UI[0]')), 'menu Schválit čekající hosty – ukáže jména a schválí');
g('Členové', 6, 5).v = 'host_čeká';
assert(maily.length === 1 && maily[0][0] === 'admin@example.org' && /Jana Nová/.test(maily[0][1]), 'e-mail adminovi');
assert(get({ akce: 'clenove' }).clenove.some(c => c.id === 'H001'), 'host hned v seznamu (cache smazána)');
r = post({ akce: 'host', jmeno: 'Nova Jana', aktivita: 'běh' });
assert(r.kod === 'uz_zapsan' && maily.length === 1, 'stejné jméno jinak napsané = existující člověk, žádný duplikát');
r = post({ akce: 'host', jmeno: 'Eva Svobodová', aktivita: 'NW' });
assert(r.kod === 'uz_zapsan' && radky('Členové') === 6, 'host se jménem člena se nepřidá znovu');

g('Výběhy', 207, 5).v = '18:30'; casNa('2026-12-09T18:00');
assert(get({ akce: 'stav', cas: '2026-12-09T18:00' }).otevreno, 'výjimka okna u výběhu (do 18:30)');
g('Výběhy', 207, 3).v = 'zrušen';
assert(/zrušený/.test(get({ akce: 'stav', cas: '2026-12-09T17:10' }).zprava), 'zrušený výběh');
assert(get({ akce: 'nic' }).kod === 'neznama_akce' && post(null).ok === false, 'neznámá akce / prázdný POST');

/* ---------- oslovení a rod ---------- */
(function () {
  var o = j => run('osloveni_(' + JSON.stringify(j) + ')'), pr = {
    'Zuzana Zkušební': 'Zuzano', 'Jana Nováková': 'Jano', 'Marie Svobodová': 'Marie', 'Dagmar Krejčí': 'Dagmar',
    'Petr Novák': 'Petře', 'Tomáš Dvořák': 'Tomáši', 'Marek Horák': 'Marku', 'Zdeněk Malý': 'Zdeňku', 'Luděk Černý': 'Luďku',
    'Pavel Veselý': 'Pavle', 'Karel Kučera': 'Karle', 'Daniel Pokorný': 'Danieli', 'Jan Procházka': 'Jene',
    'Martin Král': 'Martine', 'Vojtěch Beneš': 'Vojtěchu', 'Dominik Fiala': 'Dominiku', 'Ondřej Sedláček': 'Ondřeji',
    'Jiří Doležal': 'Jiří', 'Igor Zeman': 'Igore', 'Michal Kolář': 'Michale', 'Radek Navrátil': 'Radku', 'Lukáš Čermák': 'Lukáši'
  };
  Object.keys(pr).forEach(function (j) { assert(o(j) === pr[j], 'oslovení ' + j + ' → ' + o(j)); });
  assert(run('podleRodu_("Zuzana Zkušební", "zapsaný", "zapsaná")') === 'zapsaná', 'rod žena');
  assert(run('podleRodu_("Petr Novák", "zapsaný", "zapsaná")') === 'zapsaný', 'rod muž');
  assert(run('podleRodu_("Jiří Doležal", "zapsaný", "zapsaná")') === 'zapsaný', 'rod Jiří');
  assert(run('podleRodu_("Nikola Smith", "zapsaný", "zapsaná")') === 'zapsaný/á', 'rod nevím');
})();
