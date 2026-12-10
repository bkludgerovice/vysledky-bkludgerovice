/**
 * #BehyLudgery – historie výběhů (Fáze 2).
 *
 * Výběhy se konají každou středu bez vynechání od výběhu č. 1 (Nastavení →
 * Historie). Číslo výběhu je proto vždy dopočitatelné z data a naopak.
 */

var UKAZKA_POZNAMKA = 'UKÁZKOVÝ ŘÁDEK – smaž';
var DEN_MS = 24 * 3600 * 1000;

/** Načte list Nastavení jako objekt { klíč: hodnota }. */
function nacistNastaveni() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.nastaveni.nazev);
  var n = posledniRadek_(list) - 1, o = {};
  if (n > 0) list.getRange(2, 1, n, 3).getValues().forEach(function (r) { o[r[1]] = String(r[2]).trim(); });
  return o;
}

/** „RRRR-MM-DD“ nebo Date → počet dní od 1. 1. 1970 (bez vlivu letního času). */
function denniIndex_(d) {
  if (Object.prototype.toString.call(d) === '[object Date]') {
    d = Utilities.formatDate(d, 'Europe/Prague', 'yyyy-MM-dd');
  }
  var m = String(d).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) throw new Error('Neplatné datum „' + d + '“, čekám RRRR-MM-DD.');
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DEN_MS);
}

function indexNaDatum_(i) {
  var u = new Date(i * DEN_MS);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
}

/** Číslo výběhu pro dané datum (středu). Pro jiný den než středu vrátí null. */
function cisloVybehuProDatum(datum, nastaveni) {
  nastaveni = nastaveni || nacistNastaveni();
  var prvni = denniIndex_(nastaveni.prvni_vybeh_datum || '2023-01-04');
  var rozdil = denniIndex_(datum) - prvni;
  if (rozdil < 0 || rozdil % 7 !== 0) return null;
  return (+nastaveni.prvni_vybeh_cislo || 1) + rozdil / 7;
}

/** Datum výběhu podle čísla. */
function datumVybehu(cislo, nastaveni) {
  nastaveni = nastaveni || nacistNastaveni();
  var prvni = denniIndex_(nastaveni.prvni_vybeh_datum || '2023-01-04');
  return indexNaDatum_(prvni + (cislo - (+nastaveni.prvni_vybeh_cislo || 1)) * 7);
}

/**
 * Doplní do listu Výběhy všechny výběhy od prvního do poslední středy (včetně
 * dnešní). Existující řádky nemění, jen ohlásí nesoulad čísla a data.
 * Ukázkové řádky z Fáze 1 (Výběhy i Účasti) smaže.
 */
function vygenerovatVybehy(dnes) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var nast = nacistNastaveni();
  var list = ss.getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy), sirka = SCHEMA.vybehy.sloupce.length;
  var zprava = [];

  var smazano = smazatUkazky_(list, SCHEMA.vybehy) + smazatUkazky_(ss.getSheetByName(SCHEMA.ucasti.nazev), SCHEMA.ucasti);
  if (smazano) zprava.push('Smazáno ukázkových řádků: ' + smazano + '.');

  // Poslední středa ≤ dnes (dnešek podle pražského času).
  var dnesIdx = denniIndex_(dnes || new Date());
  var prvniIdx = denniIndex_(nast.prvni_vybeh_datum || '2023-01-04');
  var prvniCislo = +nast.prvni_vybeh_cislo || 1;
  if (dnesIdx < prvniIdx) return oznamit_('První výběh je až v budoucnu, není co generovat.');
  var posledniCislo = prvniCislo + Math.floor((dnesIdx - prvniIdx) / 7);

  var n = posledniRadek_(list) - 1;
  var data = n > 0 ? list.getRange(2, 1, n, sirka).getValues() : [];
  var existuje = {};
  data.forEach(function (r, i) {
    if (r[c.cislo] === '') return;
    var cislo = +r[c.cislo];
    if (existuje[cislo]) zprava.push('POZOR: výběh č. ' + cislo + ' je v listu dvakrát (řádek ' + (i + 2) + ').');
    existuje[cislo] = true;
    if (r[c.datum] !== '' && cisloVybehuProDatum(r[c.datum], nast) !== cislo) {
      zprava.push('POZOR: řádek ' + (i + 2) + ' – výběh č. ' + cislo + ' má datum ' +
        Utilities.formatDate(r[c.datum], 'Europe/Prague', 'd. M. yyyy') + ', čekal bych ' +
        Utilities.formatDate(datumVybehu(cislo, nast), 'Europe/Prague', 'd. M. yyyy') + '.');
    }
  });

  var km = function (v) { return v === '' || v === undefined || isNaN(+String(v).replace(',', '.')) ? '' : +String(v).replace(',', '.'); };
  var noveRadky = [];
  for (var cislo = prvniCislo; cislo <= posledniCislo; cislo++) {
    if (existuje[cislo]) continue;
    var r = [];
    for (var j = 0; j < sirka; j++) r.push('');
    r[c.cislo] = cislo;
    r[c.datum] = datumVybehu(cislo, nast);
    r[c.stav] = 'konal se';
    r[c.km_beh] = km(nast.km_beh_vychozi);
    r[c.km_nw] = jeNw_(cislo, nast) ? km(nast.km_nw_vychozi) : '';
    r[c.km_odhad] = true;
    noveRadky.push(r);
  }

  // Výběhy před zavedením NW: smazat předvyplněné km NW (jen tam, kde není počet NW).
  var vycisteno = 0;
  data.forEach(function (r) {
    if (r[c.cislo] !== '' && !jeNw_(+r[c.cislo], nast) && r[c.km_nw] !== '' && !(+r[c.pocet_nw] > 0)) {
      r[c.km_nw] = ''; vycisteno++;
    }
  });
  if (vycisteno) {
    list.getRange(2, c.km_nw + 1, data.length, 1).setValues(data.map(function (r) { return [r[c.km_nw]]; }));
    zprava.push('Smazány km NW u ' + vycisteno + ' výběhů před zavedením Nordic walkingu.');
  }

  if (noveRadky.length) {
    list.getRange(n + 2, 1, noveRadky.length, sirka).setValues(noveRadky);
    list.getRange(2, 1, n + noveRadky.length, sirka).sort({ column: c.cislo + 1, ascending: true });
    zprava.push('Doplněno výběhů: ' + noveRadky.length + ' (č. ' + noveRadky[0][c.cislo] + ' až ' +
      noveRadky[noveRadky.length - 1][c.cislo] + ').');
  }
  zprava.push('Poslední výběh: č. ' + posledniCislo + ' (' +
    Utilities.formatDate(datumVybehu(posledniCislo, nast), 'Europe/Prague', 'd. M. yyyy') + ').');
  if (!nast.km_beh_vychozi || !nast.km_nw_vychozi) {
    zprava.push('Tip: v Nastavení nejsou vyplněné km_beh_vychozi / km_nw_vychozi, sloupce km zůstaly prázdné.');
  }
  return oznamit_(zprava.join('\n'));
}

/** Chodil se u tohoto výběhu už Nordic walking? (prázdné nw_od_cisla = vždy) */
function jeNw_(cislo, nast) {
  return !nast.nw_od_cisla || cislo >= +nast.nw_od_cisla;
}

/** Smaže řádky s poznámkou ukázkového řádku. Vrací počet smazaných. */
function smazatUkazky_(list, def) {
  var n = posledniRadek_(list) - 1;
  if (n < 1) return 0;
  var sl = sloupce_(def).poznamka;
  var hodnoty = list.getRange(2, sl + 1, n, 1).getValues(), smazano = 0;
  for (var i = hodnoty.length - 1; i >= 0; i--) {
    if (hodnoty[i][0] === UKAZKA_POZNAMKA) { list.deleteRow(i + 2); smazano++; }
  }
  return smazano;
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Historie'] = '1a385342';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
