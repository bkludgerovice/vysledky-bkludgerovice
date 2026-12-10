// Test Fáze 8 (kilometry, dodatečný zápis, přepočet) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/km.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'FotkyDrive.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const radky = n => run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("' + n + '"))');
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');
const vybehRadek = c => { for (let r = 2; r < 300; r++) if (g('Výběhy', r, 1).v === c) return r; };

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
run('vygenerovatVybehy("2026-12-09")');
const cl = ss.getSheetByName('Členové');
[['M001', 'Jan Zkušební', '', 'běh', 'člen', '', true, ''],
 ['M002', 'Eva Pokusná', '', 'NW', 'člen', '', true, ''],
 ['H001', 'Jan Zkusebni', '', 'běh', 'sloučen', 'M001', true, '']].forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([r]));

/* dodatečný zápis */
let s = get({ akce: 'stav', cas: '2026-12-09T19:30' });
assert(!s.otevreno && s.dodatecne === true, 'po okně ve středu: dodatečný zápis povolen');
assert(!get({ akce: 'stav', cas: '2026-12-10T08:00' }).dodatecne, 've čtvrtek už ne');
assert(!get({ akce: 'stav', cas: '2026-12-09T16:00' }).dodatecne, 'před oknem ne');
casNa('2026-12-09T19:30');
assert(post({ akce: 'zapis', clen: 'M001', aktivita: 'běh' }).kod === 'mimo_okno', 'bez příznaku dodatecne po okně odmítne');
let r = post({ akce: 'zapis', clen: 'M001', aktivita: 'běh', dodatecne: true });
assert(r.ok && r.dodatecne && /dodatečně zapsaný/.test(r.zprava), 'dodatečný zápis: ' + r.zprava);
assert(g('Účasti', 2, 9).v === 'Zapsáno dodatečně po skončení zápisu' && g('Účasti', 2, 7).v === 'QR', 'poznámka u dodatečné účasti');
casNa('2026-12-10T08:00');
assert(post({ akce: 'zapis', clen: 'M002', aktivita: 'NW', dodatecne: true }).kod === 'mimo_okno', 'druhý den dodatečně nejde');
casNa('2026-12-09T17:10');
post({ akce: 'zapis', clen: 'M002', aktivita: 'NW' });

/* moje účasti */
let m = get({ akce: 'moje', clen: 'M001', cas: '2026-12-09T20:00' });
assert(m.ok && m.ucasti.length === 1 && m.ucasti[0].vybeh === 206 && m.ucasti[0].odhad && m.ucasti[0].lzeUpravit && m.ucasti[0].dnes, 'moje: dnešní účast s odhadem, jde upravit');
assert(m.clen.osloveni === 'Jene' && m.clen.rod === 'm' && m.souhrn.ucasti === 1 && m.souhrn.km === 8, 'moje: oslovení, rod, souhrn');
assert(!JSON.stringify(m).includes('@'), 'moje: žádné e-maily');
assert(get({ akce: 'moje', clen: 'H001', cas: '2026-12-09T20:00' }).ucasti.length === 1, 'sloučené ID vidí účasti cílového člena');
assert(get({ akce: 'moje', clen: 'M999' }).kod === 'neznamy_clen', 'moje: neznámý člen');

/* uložení km */
const u1 = m.ucasti[0].id;
assert(get({ akce: 'km', clen: 'M001', ucast: u1, km: '9,4', cas: '2026-12-09T20:00' }).test && g('Účasti', 2, 5).v === 8, 'GET km jen zkouška');
casNa('2026-12-09T20:00');
assert(post({ akce: 'km', clen: 'M001', ucast: u1, km: 'hodně' }).kod === 'km', 'km: nečíslo odmítne');
assert(post({ akce: 'km', clen: 'M001', ucast: u1, km: 150 }).kod === 'km', 'km: 150 odmítne');
assert(post({ akce: 'km', clen: 'M001', ucast: u1, km: 31 }).kod === 'km', 'km: nad km_max (30) odmítne');
assert(post({ akce: 'km', clen: 'M001', ucast: u1, km: '0,8' }).kod === 'km', 'km: pod km_min (1) odmítne');
assert(/mezi 1 a 30/.test(post({ akce: 'km', clen: 'M001', ucast: u1, km: 31 }).zprava), 'km: hláška podle Nastavení');
assert(post({ akce: 'km', clen: 'M002', ucast: u1, km: 9 }).kod === 'ucast', 'km: cizí účast odmítne');
r = post({ akce: 'km', clen: 'M001', ucast: u1, km: '9,4' });
assert(r.ok && g('Účasti', 2, 5).v === 9.4 && g('Účasti', 2, 6).v === false, 'km uloženo, už není odhad: ' + r.zprava);
casNa('2026-12-17T20:00');
assert(post({ akce: 'km', clen: 'M001', ucast: u1, km: 10 }).kod === 'pozde', 'po 7 dnech už nejde');
casNa('2026-12-16T20:00');
assert(post({ akce: 'km', clen: 'H001', ucast: u1, km: 9.5 }).ok, 'sloučené ID smí upravit km cílového člena (7. den)');

/* přepočet */
const vr = vybehRadek(206);
const ucast = ss.getSheetByName('Účasti');
ucast.getRange(4, 1, 1, 9).setValues([['', 206, 'M003', '', '', '', '', '', 'admin přidal ručně']]);   // ručně, neznámé ID (nevadí)
ucast.getRange(5, 1, 1, 9).setValues([['', 205, 'M002', '', '', '', '', '', '']]);
g('Výběhy', vr, 9).v = 11;   // trasa 11 km
g('Výběhy', vybehRadek(205), 6).v = 30;   // počet z fotky
let z = run('prepocitatUcasti()');
assert(/Přepočet hotový/.test(z) && /nemám přístup/.test(z), 'přepočet projde i fotky z Drivu a chyba přístupu ho nezastaví');
assert(/Účastí upraveno: 2/.test(z) && /nová ID: 2/.test(z), 'přepočet: ' + z);
assert(g('Účasti', 4, 1).v === 'U00003' && g('Účasti', 4, 7).v === 'admin' && g('Účasti', 4, 4).v === 'běh' && g('Účasti', 4, 5).v === 11 && g('Účasti', 4, 6).v === true, 'ruční účast: ID, zdroj admin, aktivita, km 11 jako odhad');
assert(g('Účasti', 5, 4).v === 'NW' && g('Účasti', 5, 5).v === 6, 'ruční účast NW podle výchozí aktivity člena');
assert(g('Účasti', 2, 5).v === 9.5, 'skutečné km člena přepočet nemění');
assert(g('Výběhy', vr, 6).v === 3 && g('Výběhy', vr, 7).v === 2 && g('Výběhy', vr, 8).v === 1, 'výběh 206: počet 3 (2 běh, 1 NW)');
assert(g('Výběhy', vybehRadek(205), 6).v === 30 && g('Výběhy', vybehRadek(205), 8).v === 1, 'výběh 205: počet z fotky 30 zůstal, NW 1');
z = run('prepocitatUcasti()');
assert(/Účastí upraveno: 0/.test(z) && /počtem lidí: 0/.test(z), 'druhý přepočet nic nemění');

// Odhad km (4. 12. 2026): osobní medián → medián výběhu → trasa → Nastavení; přepočítá i historii.
{
  const N = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
  const nast2 = (k, v) => { for (let r = 2; r < 80; r++) if (N.g('Nastavení', r, 2) && N.g('Nastavení', r, 2).v === k) { N.g('Nastavení', r, 3).v = v; return; } throw k; };
  N.run('zalozitStrukturu()'); nast2('km_beh_vychozi', '8'); nast2('km_nw_vychozi', '10');
  N.run('vygenerovatVybehy("2026-12-09")');
  [['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true], ['M002', 'Petr Pokusný', '', 'běh', 'člen', '', true],
   ['M003', 'Eva Nová', '', 'běh', 'člen', '', true], ['M004', 'Karel Rychlý', '', 'běh', 'člen', '', true],
   ['M005', 'Iva Chodící', '', 'NW', 'člen', '', true], ['H001', 'Jana Host', '', 'běh', 'sloučen', 'M001', true]]
    .forEach((r, i) => N.ss.getSheetByName('Členové').getRange(2 + i, 1, 1, 7).setValues([r]));
  const rows = [
    // Jana: skutečné 6, 6, 6.5 → osobní medián 6 (jedno přes sloučeného hosta H001)
    [201, 'M001', 'běh', 6, false], [202, 'M001', 'běh', 6.5, false], [203, 'H001', 'běh', 6, false],
    [150, 'M001', 'běh', '', true],                                     // historie s odhadem → 6
    // výběh 204: tři lidé zadali 10, 11, 25 → medián 11 pro ty bez osobního odhadu
    [204, 'M002', 'běh', 10, false], [204, 'M004', 'běh', 11, false], [204, 'M005', 'běh', 25, false],
    [204, 'M003', 'běh', 8, true],                                      // Eva: nemá osobní → 11 z výběhu
    [205, 'M003', 'běh', 8, true],                                      // na 205 nikdo nic → trasa/výchozí 8
    // Petr: jen 2 skutečná → osobní ne; na 205 → výchozí 8
    [203, 'M002', 'běh', 9, false], [205, 'M002', 'běh', '', true],
    [205, 'M005', 'NW', '', true],                                      // NW výchozí 10 (25 km bylo jako běh)
    [204, 'M001', 'běh', 8, true],                                      // Jana: osobní 6 má přednost před výběhem 11
  ];
  rows.forEach((r, i) => N.ss.getSheetByName('Účasti').getRange(2 + i, 1, 1, 7).setValues([['', r[0], r[1], r[2], r[3], r[4], 'QR']]));
  N.run('prepocitatUcasti()');
  const km = i => N.g('Účasti', 2 + i, 5).v, odh = i => N.g('Účasti', 2 + i, 6).v;
  assert(km(3) === 6 && odh(3) === true, 'historie: osobní medián 6 (i přes sloučeného hosta), pořád odhad');
  assert(km(7) === 11, 'bez osobního odhadu: medián skutečných km na výběhu (11, extrém 25 nevadí)');
  assert(km(8) === 8, 'nikdo na výběhu nic nezadal → výchozí 8');
  assert(km(10) === 8, 'jen 2 vlastní zadání → osobní odhad ještě ne');
  assert(km(11) === 10, 'NW má vlastní výchozí 10');
  assert(km(12) === 6, 'osobní odhad má přednost před výběhem');
  assert(km(0) === 6 && odh(0) === false, 'skutečné km se nemění');
  const v204 = N.run('kmVybehuKlub_({ucasti:[{aktivita:"běh",km:10,odhad:false},{aktivita:"běh",km:11,odhad:false},{aktivita:"běh",km:25,odhad:false}],pocet:5,pocetNw:0,pocetBeh:"",kmBeh:"",kmNw:""}, {km_beh_vychozi:"8",km_nw_vychozi:"10"})');
  assert(v204.km === 10 + 11 + 25 + 2 * 11, 'klubová km: 2 nepojmenovaní z fotky po mediánu 11: ' + v204.km);
  assert(N.run('median_([1,2,3,4])') === 2.5 && N.run('median_([5])') === 5, 'medián');
}
