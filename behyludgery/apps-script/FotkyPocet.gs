/**
 * #BehyLudgery – dočasný přístup k fotkám výběhů pro automatické spočítání lidí.
 *
 * Fotky na Drivu jsou soukromé. Admin v menu zapne dočasný klíč (platí 3 hodiny),
 * pošle ho Claudovi a ten si přes API stáhne fotky výběhů, spočítá lidi a zapíše
 * počty do listu Výběhy. Po vypršení klíče API fotky nevydá.
 *
 * GET ?akce=foto&cislo=150&klic=…   – fotka výběhu (base64)
 * GET ?akce=fotky&klic=…            – seznam výběhů s fotkou a vyplněným počtem
 */

var FOTKY_KLIC_HODIN = 3;

function povolitStazeniFotek() {
  var klic = Utilities.getUuid().replace(/-/g, '');
  var platiDo = Date.now() + FOTKY_KLIC_HODIN * 3600 * 1000;
  PropertiesService.getScriptProperties().setProperties({ fotky_klic: klic, fotky_klic_do: String(platiDo) });
  oznamit_('Klíč pro stažení fotek (platí ' + FOTKY_KLIC_HODIN + ' hodiny, do ' +
    Utilities.formatDate(new Date(platiDo), 'Europe/Prague', 'HH:mm') + '):\n\n' + klic +
    '\n\nPošli ho Claudovi. Zrušit ho jde hned přes menu „Zrušit klíč pro fotky“.');
}

function zrusitKlicFotek() {
  PropertiesService.getScriptProperties().deleteProperty('fotky_klic');
  PropertiesService.getScriptProperties().deleteProperty('fotky_klic_do');
  oznamit_('Klíč pro stažení fotek je zrušený.');
}

function overitKlicFotek_(klic) {
  var p = PropertiesService.getScriptProperties();
  var ok = p.getProperty('fotky_klic'), platiDo = +p.getProperty('fotky_klic_do') || 0;
  return !!ok && !!klic && String(klic) === ok && Date.now() < platiDo;
}

function idSouboruZOdkazu_(url) {
  var m = String(url || '').match(/\/d\/([\w-]{20,})/) || String(url || '').match(/[?&]id=([\w-]{20,})/);
  return m ? m[1] : null;
}

function fotkaVybehu_(p) {
  if (!overitKlicFotek_(p.klic)) return { ok: false, kod: 'klic', zprava: 'Neplatný nebo prošlý klíč.' };
  var v = najitVybeh_(+p.cislo);
  var id = v && idSouboruZOdkazu_(v.foto);
  if (!id) return { ok: false, kod: 'bez_fotky', zprava: 'Výběh nemá odkaz na fotku.' };
  var blob = DriveApp.getFileById(id).getBlob();
  return { ok: true, cislo: +p.cislo, nazev: blob.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function seznamFotek_(p) {
  if (!overitKlicFotek_(p.klic)) return { ok: false, kod: 'klic', zprava: 'Neplatný nebo prošlý klíč.' };
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy), n = posledniRadek_(list) - 1, o = [];
  if (n > 0) list.getRange(2, 1, n, SCHEMA.vybehy.sloupce.length).getValues().forEach(function (r, i) {
    if (+r[c.cislo] > 0) o.push({ cislo: +r[c.cislo], radek: i + 2, foto: !!idSouboruZOdkazu_(r[c.foto]), pocet: r[c.pocet] === '' ? null : +r[c.pocet], stav: r[c.stav] });
  });
  return { ok: true, vybehy: o };
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['FotkyPocet'] = '61c8adab';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
