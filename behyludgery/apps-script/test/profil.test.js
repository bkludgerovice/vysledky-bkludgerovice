// Profil, avatar, přehled výběhů, náhledy fotek a „Najdi se na fotce“ (Fáze 11–12a).
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/profil.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs']);
const { ss, run, g, ctx, cache } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');

// Drive / UrlFetch napodobenina
const stazeno = [];
ctx.ScriptApp = { getOAuthToken: () => 'TOKEN' };
ctx.UrlFetchApp = { fetch(url, o) {
  stazeno.push(url);
  if (/drive\/v3\/files\//.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ thumbnailLink: 'https://lh3.example/abc=s220' }) };
  return { getResponseCode: () => 200, getContent: () => Buffer.from('X'.repeat(200000)) };
} };
ctx.Utilities.base64Encode = b => Buffer.from(b).toString('base64');
ctx.DriveApp.getFileById = id => ({ getBlob: () => ({ getBytes: () => Buffer.from('PLNA'), getName: () => 'x.jpg', getContentType: () => 'image/jpeg' }) });

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('km_nw_vychozi', '6'); nastav('nw_od_cisla', '67');
run('vygenerovatVybehy("2026-12-03")');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, 'tajny@example.org', 'a03'],
 ['M002', 'Petr Pokusný', '', 'NW', 'člen', '', true, '', ''],
 ['H001', 'Host Čekající', '', 'běh', 'host_čeká', '', true, '', ''],
 ['M003', 'Karel Testový', '', 'běh', 'člen', '', true, '', '']].forEach((r, i) => ss.getSheetByName('Členové').getRange(2 + i, 1, 1, 9).setValues([r]));
for (let r = 2; r < 10; r++) { const c = g('Členové', r, 12); if (c) c.v = ''; }   // ukázkové „pozval“ pryč
// výběh 150: na fotce 3 lidé, odkaz na fotku
g('Výběhy', 151, 6).v = 3; g('Výběhy', 151, 12).v = 'https://drive.google.com/file/d/1_8xgPmum2GO9uu-chw4Fm5SoKlLAj1ma/view';
g('Výběhy', 101, 3).v = 'zrušen';   // výběh 100 se nekonal
casNa('2026-11-25T17:10'); run('zpracovat_({akce:"zapis",clen:"M001",aktivita:"běh"}, false)'); run('zpracovat_({akce:"zapis",clen:"H001",aktivita:"běh"}, false)');
casNa('2026-12-03T12:00');

/* ---------- Najdi se na fotce ---------- */
let r = post({ akce: 'bylJsem', clen: 'M001', cislo: 150, aktivita: 'běh' });
assert(r.ok && r.km === 8 && /Jano/.test(r.zprava), 'byl jsem tam: ' + r.zprava);
const radky = ss.getSheetByName('Účasti');
const posl = () => { let n = 2; while (g('Účasti', n + 1, 1) && g('Účasti', n + 1, 1).v) n++; return n; };
assert(g('Účasti', posl(), 2).v === 150 && g('Účasti', posl(), 7).v === 'fotka' && g('Účasti', posl(), 6).v === true, 'zapsáno se zdrojem fotka a km jako odhad');
assert(post({ akce: 'bylJsem', clen: 'M001', cislo: 150 }).kod === 'uz_zapsan', 'podruhé ne');
assert(post({ akce: 'bylJsem', clen: 'M002', cislo: 150, aktivita: 'NW' }).ok, 'Petr NW na 150');
assert(post({ akce: 'bylJsem', clen: 'M003', cislo: 150 }).ok, 'Karel na 150 (3. ze 3)');
r = post({ akce: 'bylJsem', clen: 'M001', cislo: 151 });
assert(r.ok, 'výběh bez počtu z fotky jde doplnit');
assert(post({ akce: 'bylJsem', clen: 'M002', cislo: 50, aktivita: 'NW' }).kod === 'aktivita', 'NW před č. 67 ne');
assert(post({ akce: 'bylJsem', clen: 'M002', cislo: 100 }).kod === 'zrusen', 'zrušený výběh ne');
assert(post({ akce: 'bylJsem', clen: 'M002', cislo: 206 }).kod === 'budouci', 'budoucí výběh ne');
assert(post({ akce: 'bylJsem', clen: 'M999', cislo: 150 }).kod === 'neznamy_clen', 'neznámý člen');
// plno: přidáme čtvrtého člověka
ss.getSheetByName('Členové').getRange(6, 1, 1, 7).setValues([['M004', 'Dana Navíc', '', 'běh', 'člen', '', true]]);
r = post({ akce: 'bylJsem', clen: 'M004', cislo: 150 });
assert(r.kod === 'plno' && /3 lidé/.test(r.zprava), 'víc lidí než na fotce ne: ' + r.zprava);
assert(post({ akce: 'bylJsem', clen: 'M004', cislo: 140, test: true, cas: '2026-12-03T12:00' }).test, 'zkouška nic nezapíše');

/* ---------- nebyl jsem ---------- */
const pred = posl();
assert(post({ akce: 'nebylJsem', clen: 'M003', cislo: 150 }).ok && posl() === pred - 1, 'zrušení vlastního doplnění smaže řádek');
assert(post({ akce: 'nebylJsem', clen: 'M001', cislo: 204 }).kod === 'jiny_zdroj', 'QR účast takhle zrušit nejde');
assert(post({ akce: 'nebylJsem', clen: 'M001', cislo: 120 }).kod === 'neni', 'nezapsaná účast');

/* ---------- přehled a detail výběhu ---------- */
const p = get({ akce: 'vybehy', cas: '2026-12-03T12:00' });
const v150 = p.vybehy.find(x => x[0] === 150);
assert(p.ok && p.vybehy[0][0] === 205 && v150[2] === 3 && v150[3] === 2 && v150[4] === 1, 'přehled: od nejnovějšího, 150 = 3 lidé, 2 pojmenovaní, fotka');
assert(!p.vybehy.some(x => x[0] === 100) && !p.vybehy.some(x => x[0] === 206), 'bez zrušených a budoucích');
const d = get({ akce: 'vybeh', cislo: '204', cas: '2026-12-03T12:00' });
assert(d.ok && d.lide.length === 1 && d.lide[0].j === 'Jana Zkušební' && d.lide[0].a === 'a03' && d.pojmenovano === 2, 'detail: host čekající se nezobrazí, ale počítá se');
assert(!JSON.stringify(d).includes('@') && !JSON.stringify(p).includes('@'), 'bez e-mailů');

/* ---------- náhled fotky ---------- */
r = get({ akce: 'nahled', cislo: '150' });
assert(r.ok && r.data.length > 100000 && stazeno.some(u => /lh3\.example\/abc=s1200$/.test(u)), 'náhled přes thumbnailLink v šířce 1200');
const n = stazeno.length;
assert(get({ akce: 'nahled', cislo: '150' }).data === r.data && stazeno.length === n, 'podruhé z mezipaměti po kusech');
assert(get({ akce: 'nahled', cislo: '120' }).kod === 'bez_fotky', 'výběh bez fotky');
assert(get({ akce: 'nahled', cislo: '150', w: '99999' }).ok && stazeno.some(u => /=s1600$/.test(u)), 'šířka max 1600');

/* ---------- profil ---------- */
r = get({ akce: 'profil', clen: 'M001', cas: '2026-12-03T12:00' });
assert(r.ok && r.clen.jmeno === 'Jana Zkušební' && r.clen.avatar === 'a03' && r.celkem.n === 3, 'profil: 3 účasti (204, 150, 151)');
assert(r.ucasti[0].cislo === 204 && r.ucasti[0].zdroj === 'QR' && r.ucasti.find(x => x.cislo === 150).foto === true, 'účasti od nejnovější, s fotkou');
assert(r.roky['2026'].n === 1 && r.roky['2025'].n === 2 && r.uroven && r.odznaky.length > 0, 'roky, úroveň, odznaky');
assert(!JSON.stringify(r).includes('@'), 'profil bez e-mailu');
assert(get({ akce: 'profil', clen: 'H001' }).kod === 'neznamy_clen', 'čekající host nemá veřejný profil');

/* ---------- avatar ---------- */
assert(post({ akce: 'avatar', clen: 'M002', avatar: 'a16' }).ok && g('Členové', 3, 9).v === 'a16', 'avatar uložen');
assert(post({ akce: 'avatar', clen: 'M002', avatar: 'a28' }).ok && g('Členové', 3, 9).v === 'a28', 'znamení zvěrokruhu (a28) uloženo');
post({ akce: 'avatar', clen: 'M002', avatar: 'a16' });
assert(post({ akce: 'avatar', clen: 'M002', avatar: 'a29' }).kod === 'avatar' && post({ akce: 'avatar', clen: 'M002', avatar: '<b>' }).kod === 'avatar', 'neplatný avatar ne');
assert(post({ akce: 'avatar', clen: 'M002', avatar: '' }).ok && g('Členové', 3, 9).v === '', 'zpět na iniciály');
const z = get({ akce: 'zebricek', cas: '2026-12-03T12:00' });
assert(z.lide.find(l => l.id === 'M001').a === 'a03', 'avatar v žebříčku');
assert(get({ akce: 'clenove' }).clenove.find(c => c.id === 'M001').avatar === 'a03', 'avatar v seznamu členů');

/* ---------- režim trenéra ---------- */
assert(get({ akce: 'trener', klic: 'x' }).ok === false, 'bez zapnutí žádný klíč neplatí');
run('zapnoutRezimTrenera()');
const klic = run('PropertiesService.getScriptProperties().getProperty("trener_klic")');
assert(klic && klic.length === 32 && get({ akce: 'trener', klic }).ok && !get({ akce: 'trener', klic: 'spatny' }).ok, 'klíč z menu platí, špatný ne');
assert(post({ akce: 'trenerPridat', klic: 'spatny', cislo: 150, clen: 'M004' }).kod === 'klic', 'bez klíče nic');
r = post({ akce: 'trenerPridat', klic, cislo: 150, clen: 'M004' });
assert(r.ok && r.clen.j === 'Dana Navíc' && g('Účasti', posl(), 7).v === 'admin', 'trenér připíše i nad počet z fotky, zdroj admin: ' + r.zprava);
assert(post({ akce: 'trenerPridat', klic, cislo: 150, clen: 'M004' }).kod === 'uz_zapsan', 'podruhé ne');
r = post({ akce: 'trenerPridat', klic, cislo: 150, clen: 'M002' });
assert(r.kod === 'uz_zapsan', 'Petr už tam je');
r = post({ akce: 'trenerPridat', klic, cislo: 60, clen: 'M002' });
assert(r.ok && r.clen.akt === 'běh', 'NW člen před č. 67 → běh');
r = post({ akce: 'trenerPridat', klic, cislo: 160, clen: 'M002' });
assert(r.ok && r.clen.akt === 'NW', 'NW člen po č. 67 → NW podle výchozí aktivity');
assert(post({ akce: 'trenerPridat', klic, cislo: 100, clen: 'M002' }).kod === 'zrusen', 'zrušený výběh ne');
assert(post({ akce: 'trenerOdebrat', klic, cislo: 204, clen: 'M001' }).kod === 'jiny_zdroj', 'QR účast trenér na webu neodebere');
let pocetPred = posl();
assert(post({ akce: 'trenerOdebrat', klic, cislo: 150, clen: 'M002' }).ok && posl() === pocetPred - 1, 'trenér odebere doplnění z fotky');
assert(post({ akce: 'trenerOdebrat', klic, cislo: 160, clen: 'M002' }).ok, 'i své vlastní');
/* fotograf: není na fotce → počet lidí +1, odebrání zase −1 */
const pocet170 = () => +g('Výběhy', 171, 6).v || 0;
let p0 = pocet170();
r = post({ akce: 'trenerPridat', klic, cislo: 170, clen: 'M003', fotograf: true });
assert(r.ok && r.clen.f === 1 && pocet170() === p0 + 1 && /^Fotograf/.test(g('Účasti', posl(), 9).v), 'fotograf zvedne počet o 1: ' + r.zprava);
assert(get({ akce: 'vybeh', cislo: 170 }).lide.find(x => x.id === 'M003').f === 1, 'v detailu je označen jako fotograf');
r = post({ akce: 'trenerOdebrat', klic, cislo: 170, clen: 'M003' });
assert(r.ok && r.fotograf && pocet170() === p0, 'odebrání fotografa počet zase sníží');
r = post({ akce: 'trenerPridat', klic, cislo: 170, clen: 'M003' });
assert(r.ok && pocet170() === p0 && r.clen.f === 0, 'běžné připsání počet nemění');
post({ akce: 'trenerOdebrat', klic, cislo: 170, clen: 'M003' });
assert(pocet170() === p0, 'a ani odebrání');
/* ---------- fotky od členů ---------- */
const soubory = [];
ctx.Utilities.base64Decode = s => Buffer.from(s, 'base64');
ctx.Utilities.newBlob = (b, m, n) => ({ b, m, n });
ctx.DriveApp = { createFolder: n => ({ getId: () => 'SLOZKA-FOTEK', createFile: bl => { soubory.push(bl.n); return { getUrl: () => 'https://drive.google.com/file/d/CLEN' + 'X'.repeat(20) + soubory.length + '/view' }; } }),
  getFolderById(id) { return this.createFolder(); }, getFileById: id => ({ getBlob: () => ({ getBytes: () => [1] }) }) };
const JPEG = '/9j/' + 'A'.repeat(400);
casNa('2026-12-10T10:00');
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: 190, data: 'iVBOR' }).kod === 'format', 'jen JPEG');
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: 207, data: JPEG }).kod === 'budouci', 'k budoucímu výběhu ne');
assert(post({ akce: 'nahratFotku', clen: 'NIKDO', cislo: 190, data: JPEG }).kod === 'neznamy_clen', 'neznámý člověk ne');
r = post({ akce: 'nahratFotku', clen: 'M001', cislo: 190, data: 'data:image/jpeg;base64,' + JPEG });
const fr = posledniRadek => { for (let i = 2; i < 30; i++) if (!g('Fotky', i + 1, 1) || !g('Fotky', i + 1, 1).v) return i; };
assert(r.ok && r.foto === 'F001' && soubory.length === 1 && g('Fotky', 2, 5).v === 'čeká' && g('Fotky', 2, 3).v === 'M001', 'fotka nahrána: Drive + řádek ve Fotkách (čeká) – ' + r.zprava);
let dv = get({ akce: 'vybeh', cislo: 190, ja: 'M001' });
assert(dv.fotky.length === 0 && dv.mojeCekaji === 1 && dv.cekaji.length === 0, 'neschválená fotka veřejně není, autor ví, že čeká');
assert(get({ akce: 'nahled', foto: 'F001' }).kod === 'bez_fotky', 'neschválený náhled bez klíče ne');
run('zapnoutRezimTrenera()');
const klic2 = run('PropertiesService.getScriptProperties().getProperty("trener_klic")');
assert(get({ akce: 'vybeh', cislo: 190, klic: klic2 }).cekaji[0].id === 'F001' && get({ akce: 'nahled', foto: 'F001', klic: klic2 }).ok, 'trenér vidí čekající fotku i náhled');
assert(post({ akce: 'trenerFotka', klic: 'spatny', foto: 'F001', stav: 'schváleno' }).kod === 'klic', 'schválit jen s klíčem');
r = post({ akce: 'trenerFotka', klic: klic2, foto: 'F001', stav: 'schváleno' });
dv = get({ akce: 'vybeh', cislo: 190 });
assert(r.ok && dv.fotky.length === 1 && dv.fotky[0].j === 'Jana Zkušební' && !JSON.stringify(dv).includes('drive.google'), 'schválená fotka je veřejně, bez odkazu na Drive');
assert(get({ akce: 'nahled', foto: 'F001', w: 480 }).ok, 'schválený náhled veřejně');
post({ akce: 'nahratFotku', clen: 'M001', cislo: 190, data: JPEG }); post({ akce: 'nahratFotku', clen: 'M001', cislo: 190, data: JPEG });
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: 190, data: JPEG }).kod === 'limit', 'nejvýš 3 fotky k výběhu od jednoho člověka');
const zb = get({ akce: 'zebricek', cas: '2026-12-10T10:00' });
assert(zb.lide.find(l => l.id === 'M001').o.includes('fotograf'), 'odznak Fotograf za schválenou fotku');
run('vypnoutRezimTrenera()');
assert(!get({ akce: 'trener', klic }).ok && post({ akce: 'trenerPridat', klic, cislo: 150, clen: 'M003' }).kod === 'klic', 'po vypnutí klíč neplatí');

/* ---------- roční a měsíční shrnutí ---------- */
{
  const p = get({ akce: 'profil', clen: 'M001', cas: '2026-12-10T10:00' }), s = p.shrnuti;
  const r26 = s.roky['2026'], nov = s.mesice['2026-11'];
  assert(r26 && r26.n === p.roky['2026'].n && r26.km === p.roky['2026'].km, 'shrnutí roku sedí s tabulkou sezón: ' + JSON.stringify(r26));
  assert(r26.z >= 48 && r26.z <= 53 && r26.n <= r26.z, 'konaných střed v roce: ' + r26.z);
  assert(r26.hotovo === false && s.pristiStreda === '2026-12-16', 'rok 2026 ještě běží (zatím)');
  assert(nov && nov.n >= 1 && nov.hotovo === true, 'listopad je uzavřený a je v něm účast');
  assert(s.roky['2025'] && s.roky['2025'].hotovo === true, 'starší rok (výběh 150) je hotový');
  assert(r26.parta.every(j => !/\s/.test(j)), 'parťáci jen křestními jmény');
  assert(!JSON.stringify(s).includes('@'), 'shrnutí bez e-mailů');
  const zb2 = get({ akce: 'zebricek', cas: '2026-12-10T10:00' });
  const k26 = zb2.klub.roky['2026'];
  assert(typeof k26.novacku === 'number' && zb2.klub.roky['2025'].novacku >= 1 && zb2.pristiStreda === '2026-12-16', 'klubové shrnutí: nováčci ' + k26.novacku);
}
assert(run('horsiPocasi_({i:"🌧️",t:5,n:true},{i:"☀️",t:-3,n:false})') === true && run('horsiPocasi_({i:"❄️",t:-4,n:true},{i:"🌧️",t:2,n:true})') === true &&
  run('horsiPocasi_({i:"",t:-10,n:true},null)') === false, 'nejdrsnější středa: nejdřív „Ani pes“, pak nižší teplota, bez počasí nic');
