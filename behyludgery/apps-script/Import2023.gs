/**
 * #BehyLudgery – jednorázové nahrání statistik za rok 2023 (výběhy č. 1–52).
 *
 * Zdroj: ruční tabulka 2023 (počet lidí, trasy A/B a jejich délky, děti).
 * V roce 2023 se chodily jen běžecké trasy, Nordic walking přibyl v roce 2025.
 * Km běh = průměr na jednoho účastníka podle tras (součet za rok sedí), odhad.
 * Jména v tabulce nebyla přiřazena k datům, proto se nenahrávají.
 *
 * Opakovatelné: počet zapíše jen do prázdné buňky, poznámku nepřidá dvakrát.
 */

// [číslo výběhu, lidí celkem, km na osobu, poznámka]
var DATA_2023 = [
  [1, 4, 10.0, "Trasa A 10 km: 4, trasa B 5 km: 0"],
  [2, 10, 10.0, "Trasa A 10 km: 10, trasa B 5 km: 0"],
  [3, 10, 10.0, "Trasa A 10 km: 10, trasa B 5 km: 0"],
  [4, 11, 10.0, "Trasa A 10 km: 11, trasa B 5 km: 0"],
  [5, 15, 10.0, "Trasa A 10 km: 15, trasa B 5 km: 0"],
  [6, 11, 10.0, "Trasa A 10 km: 11, trasa B 5 km: 0"],
  [7, 6, 10.0, "Trasa A 10 km: 6, trasa B 5 km: 0"],
  [8, 10, 10.0, "Trasa A 10 km: 10, trasa B 5 km: 0"],
  [9, 14, 7.5, "Trasa A 10 km: 7, trasa B 5 km: 7"],
  [10, 6, 10.0, "Trasa A 10 km: 6, trasa B 5 km: 0"],
  [11, 13, 7.7, "Trasa A 10 km: 7, trasa B 5 km: 6"],
  [12, 11, 7.3, "Trasa A 10 km: 5, trasa B 5 km: 6"],
  [13, 17, 7.1, "Trasa A 10 km: 7, trasa B 5 km: 10"],
  [14, 14, 7.5, "Trasa A 10 km: 7, trasa B 5 km: 7"],
  [15, 17, 7.9, "Trasa A 10 km: 10, trasa B 5 km: 7"],
  [16, 6, 10.0, "Trasa A 10 km: 6, trasa B 5 km: 0"],
  [17, 13, 7.3, "Trasa A 10 km: 6, trasa B 5 km: 7"],
  [18, 9, 6.7, "Trasa A 10 km: 3, trasa B 5 km: 6"],
  [19, 13, 6.9, "Trasa A 10 km: 5, trasa B 5 km: 8"],
  [20, 5, 10.0, "Trasa A 10 km: 5, trasa B 5 km: 0"],
  [21, 14, 6.8, "Trasa A 10 km: 5, trasa B 5 km: 9"],
  [22, 11, 8.2, "Trasa A 10 km: 7, trasa B 5 km: 4"],
  [23, 8, 8.8, "Trasa A 10 km: 6, trasa B 5 km: 2"],
  [24, 12, 7.5, "Trasa A 10 km: 6, trasa B 5 km: 6"],
  [25, 10, 7.5, "Trasa A 10 km: 5, trasa B 5 km: 5"],
  [26, 18, 7.2, "Trasa A 10 km: 8, trasa B 5 km: 10"],
  [27, 8, 7.5, "Trasa A 10 km: 4, trasa B 5 km: 4"],
  [28, 10, 7.5, "Trasa A 10 km: 5, trasa B 5 km: 5"],
  [29, 15, 6.0, "Trasa A 10 km: 3, trasa B 5 km: 12"],
  [30, 15, 7.7, "Trasa A 10 km: 8, trasa B 5 km: 7; děti: 3"],
  [31, 23, 7.6, "Trasa A 10 km: 12, trasa B 5 km: 11; děti: 6"],
  [32, 14, 7.5, "Trasa A 10 km: 7, trasa B 5 km: 7; děti: 3"],
  [33, 28, 7.5, "Trasa A 10 km: 14, trasa B 5 km: 14; děti: 6"],
  [34, 23, 8.0, "Trasa A 10 km: 14, trasa B 5 km: 9; děti: 7"],
  [35, 28, 7.1, "Trasa A 10 km: 12, trasa B 5 km: 16; děti: 9"],
  [36, 29, 6.6, "Trasa A 10 km: 9, trasa B 5 km: 20; děti: 9"],
  [37, 27, 6.5, "Trasa A 10 km: 8, trasa B 5 km: 19; děti: 8"],
  [38, 26, 6.9, "Trasa A 10 km: 10, trasa B 5 km: 16; děti: 7"],
  [39, 28, 6.8, "Trasa A 10 km: 10, trasa B 5 km: 18; děti: 7"],
  [40, 27, 6.9, "Trasa A 10 km: 10, trasa B 5 km: 17; děti: 7"],
  [41, 33, 7.3, "Trasa A 10 km: 15, trasa B 5 km: 18; děti: 7"],
  [42, 21, 8.1, "Trasa A 10 km: 13, trasa B 5 km: 8; děti: 3"],
  [43, 27, 7.2, "Trasa A 10 km: 12, trasa B 5 km: 15; děti: 1"],
  [44, 21, 7.4, "Trasa A 10 km: 10, trasa B 5 km: 11; děti: 0"],
  [45, 34, 6.6, "Trasa A 10 km: 11, trasa B 5 km: 23; děti: 6"],
  [46, 41, 6.5, "Trasa A 10 km: 12, trasa B 5 km: 29; děti: 17"],
  [47, 36, 6.9, "Trasa A 10 km: 14, trasa B 5 km: 22; děti: 10"],
  [48, 27, 8.0, "Trasa A 10 km: 16, trasa B 5 km: 11; děti: 7"],
  [49, 30, 7.5, "Trasa A 10 km: 15, trasa B 5 km: 15; děti: 8"],
  [50, 27, 7.8, "Trasa A 10 km: 15, trasa B 5 km: 12; děti: 10"],
  [51, 32, 7.8, "Trasa A 13 km: 8, trasa B 6 km: 24; děti: 16"],
  [52, 39, 7.2, "Trasa A 10 km: 12, trasa B 6 km: 27; děti: 11"]
];

function nahratRok2023() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy), sirka = SCHEMA.vybehy.sloupce.length;
  var n = posledniRadek_(list) - 1;
  if (n < 1) return oznamit_('List Výběhy je prázdný. Nejdřív spusť „Vygenerovat výběhy do dneška“.');
  var data = list.getRange(2, 1, n, sirka).getValues();
  var radekPodleCisla = {};
  data.forEach(function (r, i) { if (r[c.cislo] !== '') radekPodleCisla[+r[c.cislo]] = r; });

  var zapsano = 0, preskoceno = [], chybi = [];
  DATA_2023.forEach(function (d) {
    var r = radekPodleCisla[d[0]];
    if (!r) { chybi.push(d[0]); return; }
    if (r[c.pocet] === '' || +r[c.pocet] === d[1]) {
      r[c.pocet] = d[1];
      r[c.pocet_beh] = d[1];
      r[c.pocet_nw] = 0;
    } else {
      preskoceno.push(d[0] + ' (v tabulce ' + r[c.pocet] + ', v datech 2023 ' + d[1] + ')');
    }
    r[c.km_beh] = d[2];
    r[c.km_nw] = '';
    r[c.km_odhad] = true;
    if (String(r[c.poznamka]).indexOf(d[3]) < 0) r[c.poznamka] = r[c.poznamka] ? r[c.poznamka] + '; ' + d[3] : d[3];
    zapsano++;
  });
  list.getRange(2, 1, n, sirka).setValues(data);

  var zprava = ['Rok 2023: zpracováno výběhů ' + zapsano + ' z ' + DATA_2023.length + '.'];
  if (preskoceno.length) zprava.push('Počet jsem nepřepsal (už byl vyplněný jinak): ' + preskoceno.join(', ') + '.');
  if (chybi.length) zprava.push('V listu chybí výběhy č. ' + chybi.join(', ') + '.');
  return oznamit_(zprava.join('\n'));
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Import2023'] = '5ab9df6d';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
