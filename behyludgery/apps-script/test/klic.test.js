// Test klíče člena (kdo smí upravovat profil) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/klic.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Zaloha.gs']);
const { ss, run, g } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const get = p => JSON.parse(run('doGet(' + JSON.stringify({ parameter: p }) + ')').text);
const post = b => JSON.parse(run('doPost(' + JSON.stringify({ postData: { contents: JSON.stringify(b) } }) + ')').text);
const nastav = (k, v) => { for (let r = 2; r < 90; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };
const casNa = s => run('ted_ = function () { return casZParametru_({ cas: "' + s + '" }); }');
const S = 50.0, D = 18.0, u = { sirka: S + 20 / 111195, delka: D, presnost: 10 };   // 20 m od startu

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('poloha_sirka', String(S)); nastav('poloha_delka', String(D));
run('vygenerovatVybehy("2026-12-03")');
const cl = ss.getSheetByName('Členové');
[['M001', 'Jan Novák', '', 'běh', 'člen', '', true, ''], ['M002', 'Eva Svobodová', '', 'běh', 'člen', '', true, ''],
 ['M003', 'Petr Starý', '', 'běh', 'člen', '', true, '']].forEach((r, i) => cl.getRange(2 + i, 1, 1, 8).setValues([r]));
const SL = run('sloupce_(SCHEMA.clenove).klic_hash') + 1;
const otisk = r => (g('Členové', r, SL) || {}).v || '';

// 1) vlastní zápis u kontejneru → klíč; v tabulce jen otisk
casNa('2026-12-09T17:05');
let r = post({ akce: 'zapis', clen: 'M001', aktivita: 'běh', poloha: u, jsemTo: true });
const K1 = r.klicClena;
assert(r.ok && /^[0-9a-f]{64}$/.test(K1), 'vlastní zápis u kontejneru vrátí klíč');
assert(otisk(2) && otisk(2) !== K1 && otisk(2) === run('hashKlice_(' + JSON.stringify(K1) + ')'), 'v tabulce je jen otisk klíče');
// zapisuju někoho dalšího → klíč nedostane
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', poloha: u });
assert(r.ok && !r.klicClena && !otisk(3), 'zápis někoho dalšího klíč nevydá');
// už zapsaný (zapsal trenér) a přijde sám → klíč dostane, ale jen s polohou
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', jsemTo: true });
assert(r.kod === 'uz_zapsan' && !r.klicClena, 'už zapsaný bez polohy klíč nedostane');
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', jsemTo: true, poloha: u });
const K2 = r.klicClena;
assert(r.kod === 'uz_zapsan' && K2 && otisk(3), 'už zapsaný u kontejneru klíč dostane');
// další týden: klíč už má → nový se nevydá (jinak by přišel o ostatní zařízení)
casNa('2026-12-16T17:05');
r = post({ akce: 'zapis', clen: 'M001', aktivita: 'běh', poloha: u, jsemTo: true, klicClena: K1 });
assert(r.ok && !r.klicClena && otisk(2) === run('hashKlice_(' + JSON.stringify(K1) + ')'), 'další zápis klíč nemění');
// zkouška klíč nevydá
r = post({ akce: 'zapis', clen: 'M003', aktivita: 'běh', poloha: u, jsemTo: true, test: true, cas: '2026-12-16T17:10' });
assert(r.ok && !r.klicClena && !otisk(4), 'zkouška klíč nevydá');

// 2) úpravy profilu
assert(post({ akce: 'avatar', clen: 'M001', avatar: 'a03' }).kod === 'klic_clena', 'avatar bez klíče odmítnut');
assert(post({ akce: 'avatar', clen: 'M001', avatar: 'a03', klicClena: K2 }).kod === 'klic_clena', 'avatar s cizím klíčem odmítnut');
assert(post({ akce: 'avatar', clen: 'M001', avatar: 'a03', klicClena: K1 }).ok, 'avatar se svým klíčem uložen');
const ucast = String(g('Účasti', 2, 1).v);
assert(post({ akce: 'km', clen: 'M001', ucast, km: 9 }).kod === 'klic_clena', 'km bez klíče odmítnuty');
assert(post({ akce: 'km', clen: 'M001', ucast, km: 9, klicClena: K1 }).ok, 'km se svým klíčem uloženy');
assert(post({ akce: 'bylJsem', clen: 'M001', cislo: 100 }).kod === 'klic_clena', 'Najdi se na fotce bez klíče odmítnuto');
assert(post({ akce: 'nebylJsem', clen: 'M001', cislo: 100 }).kod === 'klic_clena', '„nebyl jsem“ bez klíče odmítnuto');
assert(post({ akce: 'nahratFotku', clen: 'M001', cislo: 206, data: '/9j/x' }).kod === 'klic_clena', 'fotka bez klíče odmítnuta');
// přechod: kdo klíč ještě nemá
assert(post({ akce: 'avatar', clen: 'M003', avatar: 'a01' }).ok, 'klic_povinny = ne: člen bez klíče upravuje jako dřív');
nastav('klic_povinny', 'ano');
assert(post({ akce: 'avatar', clen: 'M003', avatar: 'a02' }).kod === 'klic_clena', 'klic_povinny = ano: bez klíče nic');
nastav('klic_povinny', 'ne');

// 3) přidat zařízení kódem
assert(post({ akce: 'kodZarizeni', clen: 'M003' }).kod === 'klic_clena', 'kód nejde vydat členovi bez klíče');
assert(post({ akce: 'kodZarizeni', clen: 'M001', klicClena: K2 }).kod === 'klic_clena', 'kód nejde vydat s cizím klíčem');
r = post({ akce: 'kodZarizeni', clen: 'M001', klicClena: K1 });
assert(r.ok && /^\d{6}$/.test(r.kod) && r.minut === 10, 'mobil vydá 6místný kód na 10 minut');
const kod = r.kod;
r = post({ akce: 'sparovat', kod: kod.slice(0, 3) + ' ' + kod.slice(3) });
assert(r.ok && r.klicClena === K1 && r.clen.id === 'M001' && !JSON.stringify(r.clen).includes('klic'), 'počítač se kódem spáruje (mezera nevadí)');
assert(post({ akce: 'sparovat', kod }).kod === 'kod', 'kód jde použít jen jednou');
for (let i = 0; i < 30; i++) post({ akce: 'sparovat', kod: '000000' });
assert(post({ akce: 'sparovat', kod: '123456' }).kod === 'pokusy', 'po 30 špatných pokusech zámek');
run('CacheService.getScriptCache().remove(PAROVANI_POKUSY)');

// 4) nic z toho se neprozradí veřejně
const verejne = JSON.stringify([get({ akce: 'clenove' }), get({ akce: 'zebricek' }), get({ akce: 'profil', clen: 'M001' })]);
assert(!verejne.includes(otisk(2)) && !verejne.includes(K1) && !/klicHash/.test(verejne), 'API nevrací klíč ani otisk');

// 5) admin: nový klíč s kódem, zneplatnění
let alerty = [];
const ui = odpoved => 'SpreadsheetApp.getUi = function () { return { ButtonSet: { OK_CANCEL: 1, OK: 2 }, Button: { OK: 1 }, ' +
  'prompt: function () { return { getSelectedButton: function () { return 1; }, getResponseText: function () { return ' + JSON.stringify(odpoved) + '; } }; }, ' +
  'alert: function (a, b) { globalThis.ALERT = String(a) + " " + String(b || ""); return 1; } }; }';
run(ui('m001'));
run('vydatKlicMenu()');
const adminKod = (run('globalThis.ALERT').match(/Kód: (\d{3}) (\d{3})/) || []).slice(1).join('');
assert(adminKod.length === 6, 'admin: nový klíč ukáže kód – ' + run('globalThis.ALERT').slice(0, 60));
assert(post({ akce: 'avatar', clen: 'M001', avatar: 'a04', klicClena: K1 }).kod === 'klic_clena', 'admin: starý klíč přestal platit');
r = post({ akce: 'sparovat', kod: adminKod });
assert(r.ok && post({ akce: 'avatar', clen: 'M001', avatar: 'a04', klicClena: r.klicClena }).ok, 'admin kód: nový telefon může upravovat');
run(ui('M002'));
run('zneplatnitKlicMenu()');
assert(!otisk(3) && /zneplatněný/.test(run('globalThis.ALERT')), 'admin: zneplatnění smaže otisk');
casNa('2026-12-16T17:06');
r = post({ akce: 'zapis', clen: 'M002', aktivita: 'běh', poloha: u, jsemTo: true });
assert(r.ok && r.klicClena && otisk(3), 'po zneplatnění dostane klíč při příštím zápisu u kontejneru');
