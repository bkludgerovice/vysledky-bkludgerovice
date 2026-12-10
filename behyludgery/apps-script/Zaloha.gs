/**
 * #BehyLudgery – zálohy tabulky a obnova.
 *
 * Záloha = kopie celé tabulky do soukromé složky „#BehyLudgery – zálohy“ na Drivu správce.
 * Do kopie se přidá list „_Vlastnosti skriptu“ s výsledky losování (ty nejsou v listech tabulky).
 * Tajné klíče (trenér, fotky, Strava) se do zálohy nikdy neukládají.
 * Automaticky každý čtvrtek ve 3:00 (po středečním výběhu a nočním přepočtu), ponechá se posledních 12.
 * Starší zálohy jdou do koše na Drivu (tam vydrží ještě 30 dní).
 *
 * Menu: Zálohovat teď / Zapnout automatické zálohy / Obnovit ze zálohy.
 */

var ZALOHA_PREDPONA = '#BehyLudgery – záloha ';
var ZALOHA_PONECHAT = 12;
var LIST_VLASTNOSTI = '_Vlastnosti skriptu';   // stejný text je v onOpen (Setup.gs)

/** Které vlastnosti skriptu patří do zálohy: jen výsledky losování. Žádné klíče ani tokeny. */
function vlastnostiKZaloze_(vse) {
  return Object.keys(vse).filter(function (k) { return /^losovani_\d{4}(-[1-4])?$/.test(k); }).sort()
    .map(function (k) { return [k, vse[k]]; });
}

/** Které zálohy smazat: [{id, datum}] → id všech kromě `ponechat` nejnovějších. */
function zalohyKUklidu_(zalohy, ponechat) {
  return zalohy.slice().sort(function (a, b) { return b.datum - a.datum; }).slice(ponechat)
    .map(function (z) { return z.id; });
}

function jeZaloha_(ss) { return !!ss.getSheetByName(LIST_VLASTNOSTI); }

function slozkaZaloh_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('slozka_zaloh');
  if (id) { try { var s = DriveApp.getFolderById(id); if (!s.isTrashed()) return s; } catch (e) { Logger.log('Složka záloh nenalezena, zakládám novou.'); } }
  var slozka = DriveApp.createFolder('#BehyLudgery – zálohy');
  props.setProperty('slozka_zaloh', slozka.getId());
  return slozka;
}

/** Zálohy ve složce, nejnovější první: [{soubor, id, nazev, datum}]. */
function seznamZaloh_() {
  var it = slozkaZaloh_().getFilesByType(MimeType.GOOGLE_SHEETS), o = [];
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(ZALOHA_PREDPONA) === 0 && !f.isTrashed())
      o.push({ soubor: f, id: f.getId(), nazev: f.getName(), datum: f.getDateCreated().getTime() });
  }
  return o.sort(function (a, b) { return b.datum - a.datum; });
}

/** Vytvoří zálohu a uklidí staré. Vrátí {nazev, url, smazano}. */
function zalohovat_(popis) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (jeZaloha_(ss)) throw new Error('Tohle je záloha, ne hlavní tabulka.');
  var nazev = ZALOHA_PREDPONA + Utilities.formatDate(new Date(), 'Europe/Prague', 'yyyy-MM-dd HH:mm') + (popis ? ' (' + popis + ')' : '');
  SpreadsheetApp.flush();
  var kopie = DriveApp.getFileById(ss.getId()).makeCopy(nazev, slozkaZaloh_());

  var vl = vlastnostiKZaloze_(PropertiesService.getScriptProperties().getProperties());
  var list = SpreadsheetApp.openById(kopie.getId()).insertSheet(LIST_VLASTNOSTI);
  list.getRange(1, 1, 1, 2).setValues([['Klíč', 'Hodnota']]);
  if (vl.length) list.getRange(2, 1, vl.length, 2).setValues(vl);

  var zalohy = seznamZaloh_(), smazat = zalohyKUklidu_(zalohy, ZALOHA_PONECHAT);
  zalohy.forEach(function (z) { if (smazat.indexOf(z.id) >= 0) z.soubor.setTrashed(true); });
  Logger.log('Záloha hotová: ' + nazev + (smazat.length ? ', do koše: ' + smazat.length : ''));
  return { nazev: nazev, url: kopie.getUrl(), smazano: smazat.length };
}

/** Spouští časovač. Když selže, Google pošle správci e-mail o chybě. */
function zalohovatAutomaticky() { zalohovat_('auto'); }

/** Menu. */
function zalohovatTed() {
  var z = zalohovat_('ručně');
  oznamit_('Záloha hotová ✓\n\n' + z.nazev + '\nSložka „#BehyLudgery – zálohy“ na tvém Google Drivu.' +
    (z.smazano ? '\n\nStarších záloh přesunuto do koše: ' + z.smazano + '.' : ''));
}

/** Menu: čtvrtek 3:00 + rovnou první záloha (ověří oprávnění). */
function zapnoutAutomatickeZalohy() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'zalohovatAutomaticky') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('zalohovatAutomaticky').timeBased().onWeekDay(ScriptApp.WeekDay.THURSDAY).atHour(3)
    .inTimezone('Europe/Prague').create();
  var z = zalohovat_('ručně');
  oznamit_('Automatické zálohy zapnuté ✓\nKaždý čtvrtek kolem 3:00, ponechá se posledních ' + ZALOHA_PONECHAT + ' (asi 3 měsíce).\n\n' +
    'První záloha je hotová: ' + z.nazev + '\nNajdeš ji na Drivu ve složce „#BehyLudgery – zálohy“.');
}

/* ---------- obnova ---------- */

/** Přečte data listů ze zálohy: {listy: {klic: [[…]]}, vlastnosti: [[k, v]]}. */
function nacistZalohu_(z) {
  var o = { listy: {}, vlastnosti: [] };
  PORADI_LISTU.forEach(function (klic) {
    var def = SCHEMA[klic], list = z.getSheetByName(def.nazev), n = def.sloupce.length;
    if (!list && def.volitelnyVZaloze) return;   // starší záloha bez listu (např. Počasí) – ten list se při obnově nechá být
    if (!list) throw new Error('V záloze chybí list ' + def.nazev + '.');
    var hlavicka = list.getRange(1, 1, 1, n).getValues()[0];
    def.sloupce.forEach(function (s, i) {
      if (hlavicka[i] !== s.nazev) throw new Error('List ' + def.nazev + ' v záloze má jinou hlavičku (sloupec ' + (i + 1) + ').');
    });
    var r = list.getLastRow() - 1;
    var radky = r > 0 ? list.getRange(2, 1, r, n).getValues() : [];
    // Sloupce za vzorci (poloha u Účastí): starší záloha je nemá → zůstanou prázdné.
    var za = def.zaVzorci || [], zaOd = n + (def.vzorce || []).length + 1, zaData = null;
    if (za.length && r > 0 && list.getMaxColumns() >= zaOd + za.length - 1) {
      var zaHlav = list.getRange(1, zaOd, 1, za.length).getValues()[0];
      if (za.every(function (s, i) { return zaHlav[i] === s.nazev; })) zaData = list.getRange(2, zaOd, r, za.length).getValues();
    }
    var vybrane = [], vybraneZa = [];
    radky.forEach(function (radek, i) {
      if (!radek.some(function (v) { return v !== '' && v !== false && v !== null; })) return;
      vybrane.push(radek);
      vybraneZa.push(zaData ? zaData[i] : za.map(function () { return ''; }));
    });
    o.listy[klic] = vybrane;
    if (za.length) (o.zaVzorci = o.zaVzorci || {})[klic] = vybraneZa;
  });
  var vl = z.getSheetByName(LIST_VLASTNOSTI);
  if (vl && vl.getLastRow() > 1) o.vlastnosti = vl.getRange(2, 1, vl.getLastRow() - 1, 2).getValues()
    .filter(function (r) { return /^losovani_\d{4}(-[1-4])?$/.test(r[0]); });
  return o;
}

/** Přepíše data listů a výsledky losování stavem ze zálohy. Dopočítávané sloupce (vzorce) nechá být. */
function zapsatData_(ss, data) {
  PORADI_LISTU.forEach(function (klic) {
    if (!data.listy[klic] && SCHEMA[klic].volitelnyVZaloze) return;   // záloha list neměla → nechat současný stav
    var def = SCHEMA[klic], list = ss.getSheetByName(def.nazev), n = def.sloupce.length, radky = data.listy[klic] || [];
    if (!list) return;
    var posl = list.getLastRow();
    if (posl > 1) list.getRange(2, 1, posl - 1, n).clearContent();
    if (radky.length) list.getRange(2, 1, radky.length, n).setValues(radky);
    var za = def.zaVzorci || [], zaOd = n + (def.vzorce || []).length + 1, zaRadky = (data.zaVzorci || {})[klic];
    if (za.length && zaRadky) {
      if (posl > 1) list.getRange(2, zaOd, posl - 1, za.length).clearContent();
      if (zaRadky.length) list.getRange(2, zaOd, zaRadky.length, za.length).setValues(zaRadky);
    }
  });
  var pr = PropertiesService.getScriptProperties(), vse = pr.getProperties();
  Object.keys(vse).forEach(function (k) { if (/^losovani_\d{4}(-[1-4])?$/.test(k)) pr.deleteProperty(k); });
  data.vlastnosti.forEach(function (r) { pr.setProperty(r[0], String(r[1])); });
}

/** Menu: vybrat zálohu, potvrdit, uložit současný stav jako zálohu „před obnovou“ a obnovit. */
function obnovitZeZalohy() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (jeZaloha_(ss)) return ui.alert('Tohle je záloha. Obnovu spusť v hlavní tabulce #BehyLudgery.');
  var zalohy = seznamZaloh_().slice(0, 15);
  if (!zalohy.length) return ui.alert('Zatím tu není žádná záloha. Vytvoř ji přes menu „Zálohovat teď“.');
  var seznam = zalohy.map(function (z, i) { return (i + 1) + ' = ' + z.nazev.replace(ZALOHA_PREDPONA, ''); }).join('\n');
  var a = ui.prompt('Obnovit ze zálohy', 'Kterou zálohu obnovit? Napiš číslo (prázdné = 1, nejnovější):\n\n' + seznam, ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var i = +(a.getResponseText().trim() || 1) - 1, z = zalohy[i];
  if (!z) return ui.alert('Záloha č. ' + a.getResponseText() + ' v seznamu není.');

  var otazka = 'Všechna data (Členové, Výběhy, Účasti, Odznaky, Nastavení, Fotky, Počasí a výsledky losování) se nahradí stavem ze zálohy:\n\n' +
    z.nazev.replace(ZALOHA_PREDPONA, '') + '\n\nCo se od té doby zapsalo, zmizí. Současný stav se ale nejdřív uloží jako záloha „před obnovou“, takže jde vrátit. Pokračovat?';
  if (ui.alert('Opravdu obnovit?', otazka, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var data = nacistZalohu_(SpreadsheetApp.openById(z.id));   // nejdřív přečíst – když je záloha vadná, nic se nezmění
    var pred = zalohovat_('před obnovou');
    zapsatData_(ss, data);
    smazatMezipameti_();
  } finally { lock.releaseLock(); }
  ui.alert('Obnoveno ✓', 'Data jsou ve stavu ze zálohy ' + z.nazev.replace(ZALOHA_PREDPONA, '') + '.\n\n' +
    'Stav těsně před obnovou je uložený jako: ' + pred.nazev + '\nWeb ukazuje obnovená data hned.', ui.ButtonSet.OK);
}

/** Menu v kopii-záloze: vysvětlení. */
function oZaloze() {
  SpreadsheetApp.getUi().alert('Tohle je záloha tabulky #BehyLudgery. Needituj ji – web s ní nepracuje.\n\n' +
    'Chceš-li se k ní vrátit, otevři hlavní tabulku a dej #BehyLudgery → Obnovit ze zálohy.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Zaloha'] = '85f66e7e';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
