/**
 * #BehyLudgery – fotky od členů.
 *
 * POST {akce:'nahratFotku', clen, cislo, data, druh} – člen nahraje fotku k výběhu (JPEG v base64, zmenšený už v telefonu);
 *                                                   druh běh / NW = společná fotka skupiny (počítají se z ní lidi), jiná
 * POST {akce:'trenerFotka', klic, foto, stav}    – trenér fotku schválí / skryje (stav 'schváleno' | 'skryto')
 * GET  ?akce=nahled&foto=F001&w=480[&klic=…]     – náhled fotky člena (neschválenou jen s klíčem trenéra)
 *
 * Soubory jsou na Google Drivu v soukromé složce (ID ve vlastnosti skriptu „slozka_fotek“),
 * řádky v listu Fotky. Veřejně jsou jen schválené – přes API, Drive zůstává soukromý.
 */

var MAX_FOTEK_NA_VYBEH = 3;      // od jednoho člověka k jednomu výběhu
var MAX_FOTEK_ZA_DEN = 40;       // pojistka proti zahlcení
var MAX_FOTKA_ZNAKU = 2800000;   // base64 ≈ 2 MB

function nacistFotkyClenu_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.fotky.nazev);
  if (!list) return [];
  var c = sloupce_(SCHEMA.fotky), n = posledniRadek_(list) - 1, ns = SCHEMA.fotky.sloupce.length, nz = SCHEMA.fotky.zaVzorci.length;
  if (n < 1) return [];
  var sZa = list.getMaxColumns() >= ns + nz;   // sloupce „Co je na fotce“ atd. (před Založit / opravit strukturu chybí)
  return list.getRange(2, 1, n, sZa ? ns + nz : ns).getValues().map(function (r, i) {
    var lidi = sZa ? r[ns + 1] : '';
    return { id: String(r[c.id] || ''), vybeh: +r[c.vybeh] || 0, autor: String(r[c.autor] || ''), url: String(r[c.url] || ''),
      stav: String(r[c.stav] || ''), nahrano: r[c.nahrano], radek: i + 2,
      druh: sZa ? String(r[ns] || '') : '', lidi: lidi === '' || lidi === null || isNaN(+lidi) ? '' : +lidi, lidiStav: sZa ? String(r[ns + 2] || '') : '' };
  }).filter(function (f) { return f.id && f.vybeh; });
}

var DRUHY_FOTEK = ['běh', 'NW', 'jiná'];

/** Odhady lidí ze společných fotek: { číslo výběhu: { beh: n|null, nw: n|null } }. Víc fotek téhož druhu = nejvyšší číslo. */
function odhadyZFotek_() {
  var o = {};
  nacistFotkyClenu_().forEach(function (f) {
    if (f.stav === 'skryto' || f.lidi === '' || !(f.druh === 'běh' || f.druh === 'NW')) return;
    var x = o[f.vybeh] || (o[f.vybeh] = { beh: null, nw: null }), k = f.druh === 'NW' ? 'nw' : 'beh';
    x[k] = Math.max(x[k] === null ? 0 : x[k], f.lidi);
  });
  return o;
}

/** Čísla výběhů, ke kterým je aspoň jedna schválená fotka od členů → počet. */
function vybehySeSchvalenouFotkou_() {
  var o = {};
  nacistFotkyClenu_().forEach(function (f) { if (f.stav === 'schváleno') o[f.vybeh] = (o[f.vybeh] || 0) + 1; });
  return o;
}

function slozkaFotek_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('slozka_fotek');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { Logger.log('Složka fotek nenalezena, zakládám novou.'); } }
  var slozka = DriveApp.createFolder('#BehyLudgery – fotky od členů');
  props.setProperty('slozka_fotek', slozka.getId());
  return slozka;
}

function nahratFotku_(p, test) {
  var ted = test && p.cas ? casZParametru_(p) : ted_(), nast = nacistNastaveni();
  var clen = najitClena_(String(p.clen || '').trim());
  if (!clen || !(clen.stav === 'člen' || clen.stav === 'host_schválen' || clen.stav === 'host_čeká'))
    return { ok: false, kod: 'neznamy_clen', zprava: 'Nejdřív si nahoře vyber své jméno.' };
  var bezKlice = overitKlicClena_(clen, p.klicClena); if (bezKlice) return bezKlice;
  var cislo = +p.cislo;
  if (!(cislo > 0) || denniIndex_(datumVybehu(cislo, nast)) > denniIndex_(ted)) return { ok: false, kod: 'budouci', zprava: 'K budoucímu výběhu fotku přidat nejde.' };
  var v = najitVybeh_(cislo);
  if (!v) return { ok: false, kod: 'neznamy_vybeh', zprava: 'Takový výběh nemáme.' };
  if (v.stav === 'zrušen') return { ok: false, kod: 'zrusen', zprava: 'Výběh č. ' + cislo + ' se nekonal.' };
  var data = String(p.data || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!/^\/9j\//.test(data)) return { ok: false, kod: 'format', zprava: 'Tohle není fotka (čekám JPEG).' };
  if (data.length > MAX_FOTKA_ZNAKU) return { ok: false, kod: 'velka', zprava: 'Fotka je moc velká.' };
  var druh = DRUHY_FOTEK.indexOf(String(p.druh || '')) >= 0 ? String(p.druh) : '';

  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var fotky = nacistFotkyClenu_(), dnes = denniIndex_(ted);
    var moje = fotky.filter(function (f) { return f.vybeh === cislo && f.autor === clen.id && f.stav !== 'skryto'; }).length;
    if (moje >= MAX_FOTEK_NA_VYBEH) return { ok: false, kod: 'limit', zprava: 'K jednomu výběhu můžeš přidat nejvýš ' + MAX_FOTEK_NA_VYBEH + ' fotky.' };
    var dnesNahrano = fotky.filter(function (f) { return f.nahrano && Object.prototype.toString.call(f.nahrano) === '[object Date]' && denniIndex_(f.nahrano) === dnes; }).length;
    if (dnesNahrano >= MAX_FOTEK_ZA_DEN) return { ok: false, kod: 'limit_den', zprava: 'Dnes už přišlo hodně fotek. Zkus to prosím zítra.' };
    var max = 0; fotky.forEach(function (f) { var m = f.id.match(/^F(\d+)$/); if (m) max = Math.max(max, +m[1]); });
    var id = 'F' + pad_(max + 1, 3);
    var o = { ok: true, test: test, foto: id, zprava: (test ? 'ZKOUŠKA – nic se neuložilo. ' : '') + 'Díky! Fotka čeká na schválení trenérem, pak ji uvidí všichni.' };
    if (test) return o;
    var blob = Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', 'vybeh-' + cislo + '-' + clen.id + '-' + id + '.jpg');
    var soubor = slozkaFotek_().createFile(blob);
    var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.fotky.nazev), c = sloupce_(SCHEMA.fotky);
    var r = SCHEMA.fotky.sloupce.map(function () { return ''; });
    r[c.id] = id; r[c.vybeh] = cislo; r[c.autor] = clen.id; r[c.url] = soubor.getUrl(); r[c.stav] = 'čeká'; r[c.nahrano] = ted;
    r[c.poznamka] = 'Nahrál/a ' + clen.jmeno + ' přes web';
    var radek = posledniRadek_(list) + 1;
    list.getRange(radek, 1, 1, r.length).setValues([r]);
    if (druh && list.getMaxColumns() > r.length) list.getRange(radek, r.length + 1).setValue(druh);
    upozornitNaFotku_(clen, cislo, nast);
    return o;
  } finally { lock.releaseLock(); }
}

function upozornitNaFotku_(clen, cislo, nast) {
  if (!nast.admin_email || nast.upozornit_na_fotky === 'ne') return;
  try {
    MailApp.sendEmail(nast.admin_email, '#BehyLudgery: nová fotka k výběhu č. ' + cislo,
      clen.jmeno + ' nahrál/a fotku k výběhu č. ' + cislo + '.\n\nSchválit nebo skrýt ji můžeš na stránce „Najdi se na fotce“ v režimu trenéra, nebo v listu Fotky (Stav = schváleno / skryto).');
  } catch (e) { Logger.log('E-mail o fotce se nepodařilo odeslat: ' + e.message); }
}

/** Fotky od členů k výběhu: schválené všem, s klíčem trenéra i čekající. Jen ID a autor, žádné odkazy na Drive. */
function fotkyVybehu_(cislo, d, p) {
  var trener = p && p.klic && overitTrenera_(p.klic), ja = p && String(p.ja || '');
  var o = { fotky: [], cekaji: [], mojeCekaji: 0 };
  nacistFotkyClenu_().forEach(function (f) {
    if (f.vybeh !== cislo) return;
    var a = d.clenove[f.autor] || {}, x = { id: f.id, j: viditelny_(a) ? a.jmeno : '', a: a.avatar || '' };
    if (f.stav === 'schváleno') o.fotky.push(x);
    else if (f.stav === 'čeká') { if (trener) o.cekaji.push(x); if (ja && f.autor === ja) o.mojeCekaji++; }
  });
  return o;
}

function nahledFotkyClena_(p) {
  var f = nacistFotkyClenu_().filter(function (x) { return x.id === String(p.foto); })[0];
  if (!f || !(f.stav === 'schváleno' || (f.stav === 'čeká' && p.klic && overitTrenera_(p.klic))))
    return { ok: false, kod: 'bez_fotky', zprava: 'Fotka není k dispozici.' };
  var id = idSouboruZOdkazu_(f.url);
  if (!id) return { ok: false, kod: 'bez_fotky', zprava: 'Fotka není k dispozici.' };
  var sirka = Math.max(200, Math.min(+p.w || NAHLED_SIRKA, 1600));
  return { ok: true, foto: f.id, mime: 'image/jpeg', data: nahledZMezipameti_(id, sirka) };
}

function trenerFotka_(p, test) {
  if (!overitTrenera_(p.klic)) return { ok: false, kod: 'klic', zprava: 'Neplatný klíč trenéra.' };
  var stav = p.stav === 'schváleno' || p.stav === 'skryto' ? p.stav : '';
  if (!stav) return { ok: false, kod: 'stav', zprava: 'Neznámý stav fotky.' };
  var f = nacistFotkyClenu_().filter(function (x) { return x.id === String(p.foto); })[0];
  if (!f) return { ok: false, kod: 'neni', zprava: 'Taková fotka není.' };
  if (test) return { ok: true, test: true, zprava: 'ZKOUŠKA – nic se nezměnilo.' };
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.fotky.nazev), c = sloupce_(SCHEMA.fotky);
  list.getRange(f.radek, c.stav + 1).setValue(stav);
  smazatMezipameti_();
  return { ok: true, foto: f.id, stav: stav, zprava: stav === 'schváleno' ? 'Fotka schválena – teď ji vidí všichni.' : 'Fotka skryta.' };
}

/** Menu: ověří, že skript smí zakládat soubory na Drivu (složka fotek + zkušební soubor, hned smazaný) a že je list Fotky. */
function vyzkousetFotkyClenu() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.fotky.nazev);
  if (!list) return oznamit_('Chybí list Fotky – spusť #BehyLudgery → Založit / opravit strukturu.');
  try {
    var slozka = slozkaFotek_();
    var f = slozka.createFile(Utilities.newBlob('zkouška', 'text/plain', 'zkouska-behyludgery.txt'));
    f.setTrashed(true);
    oznamit_('Fotky od členů jsou připravené ✓\n\nSložka na Drivu: „' + slozka.getName() + '“ (soukromá)\n' + slozka.getUrl() +
      '\n\nZkušební soubor se uložil a zase smazal. Čekajících fotek: ' + nacistFotkyClenu_().filter(function (x) { return x.stav === 'čeká'; }).length + '.');
  } catch (e) {
    oznamit_('Na Drive se zapsat nepodařilo: ' + e.message);
  }
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['FotkyClenu'] = '262e7d9d';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
