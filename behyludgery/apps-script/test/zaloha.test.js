// Test záloh a obnovy (Zaloha.gs) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/zaloha.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs']);
const { ss, run, g, props } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

run('zalozitStrukturu()');
run('vygenerovatVybehy("2026-12-09")');
const C = ss.getSheetByName('Členové'), U = ss.getSheetByName('Účasti');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, ''], ['M002', 'Petr Pokusný', '', 'NW', 'člen', '', true, '']]
  .forEach((r, i) => C.getRange(2 + i, 1, 1, 8).setValues([r]));
[['U00001', 205, 'M001', 'běh', 8, true, 'QR'], ['U00002', 205, 'M002', 'NW', 6, true, 'QR']]
  .forEach((r, i) => U.getRange(2 + i, 1, 1, 7).setValues([r]));

// vlastnosti: jen losování, nikdy klíče
props.set('losovani_2026', '{"id":"M001"}'); props.set('trener_klic', 'TAJNE'); props.set('strava_client_secret', 'TAJNE');
props.set('strava_M001', '{"t":1}'); props.set('fotky_klic', 'TAJNE'); props.set('losovani_xx', 'x');
props.set('losovani_2027-1', '{"vyherci":["M001"]}'); props.set('losovani_pripominka_2027-1', 'x');
const vl = run('vlastnostiKZaloze_(PropertiesService.getScriptProperties().getProperties())');
assert(vl.length === 2 && vl[0][0] === 'losovani_2026' && vl[1][0] === 'losovani_2027-1', 'do zálohy jde jen losování (sezónní i kvartální)');
props.delete('losovani_2027-1'); props.delete('losovani_pripominka_2027-1');
assert(!JSON.stringify(vl).includes('TAJNE'), 'žádný tajný klíč v záloze');

// úklid: ponechá 12 nejnovějších
const zal = Array.from({ length: 15 }, (_, i) => ({ id: 'z' + i, datum: 1000 + i }));
const pryc = run('zalohyKUklidu_(' + JSON.stringify(zal) + ', 12)');
assert(pryc.length === 3 && pryc.includes('z0') && pryc.includes('z2') && !pryc.includes('z3'), 'smažou se 3 nejstarší');
assert(run('zalohyKUklidu_([{id:"a",datum:1}], 12)').length === 0, 'málo záloh → nic se nemaže');

// obnova: přečti stav (= záloha), pak změň data a obnov
assert(!run('jeZaloha_(SpreadsheetApp.getActiveSpreadsheet())'), 'hlavní tabulka není záloha');
run('var Z = nacistZalohu_(SpreadsheetApp.getActiveSpreadsheet())');
assert(run('Z.listy.ucasti.length') === 2, 'záloha má 2 účasti');
assert(run('Z.listy.vybehy.length') === 206, 'záloha má všech 206 výběhů');
const nastavPred = run('JSON.stringify(Z.listy.nastaveni)');

U.getRange(4, 1, 1, 7).setValues([['U00003', 206, 'M002', 'NW', 6, true, 'QR']]);   // nový zápis po záloze
g('Účasti', 2, 5).v = 99;                                                               // pokažená km
props.set('losovani_2026', '{"id":"M002"}'); props.set('losovani_2027', '{"id":"M002"}');
run('Z.vlastnosti = [["losovani_2026", "{\\"id\\":\\"M001\\"}"]]');
run('zapsatData_(SpreadsheetApp.getActiveSpreadsheet(), Z)');
assert(g('Účasti', 2, 5).v === 8, 'km vrácené na stav zálohy');
assert(g('Účasti', 4, 1).v === '', 'zápis po záloze zmizel');
assert(g('Členové', 3, 2).v === 'Petr Pokusný', 'členové zůstali');
assert(run('JSON.stringify(nacistZalohu_(SpreadsheetApp.getActiveSpreadsheet()).listy.nastaveni)') === nastavPred, 'nastavení beze změny');
assert(props.get('losovani_2026') === '{"id":"M001"}' && !props.has('losovani_2027'), 'losování podle zálohy');
assert(props.get('trener_klic') === 'TAJNE', 'tajné klíče obnova nemaže');

// vadná záloha (jiná hlavička) → chyba, nic se nezapíše
const h = g('Účasti', 1, 3).v; g('Účasti', 1, 3).v = 'Něco jiného';
let chyba = ''; try { run('nacistZalohu_(SpreadsheetApp.getActiveSpreadsheet())'); } catch (e) { chyba = e.message; }
assert(/jinou hlavičku/.test(chyba), 'jiná hlavička v záloze → odmítnuto');
g('Účasti', 1, 3).v = h;
