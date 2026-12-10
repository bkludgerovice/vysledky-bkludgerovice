/**
 * #BehyLudgery – losování o sezónní cenu.
 *
 * Menu #BehyLudgery → Vylosovat výherce sezóny: ze všech veřejných členů a schválených hostů,
 * kteří mají v sezóně aspoň „losovani_min_ucasti“ účastí (Nastavení), náhodně vybere jednoho.
 * Výsledek se uloží do vlastností skriptu (losovani_<rok>) a ukáže se v žebříčku u dané sezóny.
 * Losovat jde i znovu (třeba když výherce cenu nepřevezme) – předchozí výsledek se přepíše.
 */

/** Kdo je v osudí: [{id, jmeno, n}] seřazené podle jména. */
function kandidatiLosovani_(rok, d) {
  var min = +d.nast.losovani_min_ucasti || 0, pocty = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (v.rok !== +rok || !v.konalSe) return;
    v.ucasti.forEach(function (x) { pocty[x.clen] = (pocty[x.clen] || 0) + 1; });
  });
  return Object.keys(pocty).filter(function (id) { return verejny_(d.clenove[id]) && pocty[id] >= Math.max(1, min); })
    .map(function (id) { return { id: id, jmeno: d.clenove[id].jmeno, n: pocty[id] }; })
    .sort(function (a, b) { return a.jmeno.localeCompare(b.jmeno, 'cs'); });
}

/** Náhodný výběr jednoho z osudí. „nahoda“ (0–1) jde podstrčit v testu. */
function vybratVyherce_(kandidati, nahoda) {
  if (!kandidati.length) return null;
  var r = nahoda !== undefined ? nahoda : parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) / Math.pow(16, 12);
  return kandidati[Math.min(kandidati.length - 1, Math.floor(r * kandidati.length))];
}

/** Vylosovaní výherci pro žebříček: {rok: {j: jméno}} – jen veřejní lidé, skrytý jako „vylosovaný člen“. */
function vylosovani_(d) {
  var o = {}, vse = PropertiesService.getScriptProperties().getProperties();
  Object.keys(vse).forEach(function (k) {
    var m = k.match(/^losovani_(\d{4})$/); if (!m) return;
    try {
      var x = JSON.parse(vse[k]), c = d.cil(x.id);
      if (c && verejny_(c)) o[m[1]] = { j: c.skryt ? 'vylosovaný člen' : c.jmeno, n: x.pocet };   // skrytý vyhrát může, jméno se neukáže
    } catch (e) {}
  });
  return o;
}

/** Menu. */
function vylosovatVyherce() {
  var ui = SpreadsheetApp.getUi(), ted = new Date();
  var letos = +Utilities.formatDate(ted, 'Europe/Prague', 'yyyy');
  var a = ui.prompt('Losování o sezónní cenu', 'Za kterou sezónu losujeme? Napiš rok, nebo nech prázdné = ' + letos + '.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var rok = +(a.getResponseText().trim() || letos);
  if (!(rok >= 2023 && rok <= letos)) return ui.alert('Rok ' + a.getResponseText() + ' nedává smysl.');

  var d = nacistData_(ted), nast = d.nast, k = kandidatiLosovani_(rok, d);
  var min = +nast.losovani_min_ucasti || 1, cena = nast.losovani_cena || 'cenu';
  if (!k.length) return ui.alert('V sezóně ' + rok + ' nemá nikdo aspoň ' + min + ' účastí. Není z koho losovat.');
  var pr = PropertiesService.getScriptProperties(), pred = null;
  try { pred = JSON.parse(pr.getProperty('losovani_' + rok) || 'null'); } catch (e) {}
  var seznam = k.map(function (x) { return x.jmeno + ' (' + x.n + ')'; }).join(', ');
  var otazka = (pred ? 'Za sezónu ' + rok + ' už vyhrál/a ' + pred.jmeno + ' (' + pred.datum + '). Losovat ZNOVU?\n\n' : '') +
    'V osudí je ' + k.length + ' ' + (k.length === 1 ? 'člověk' : k.length < 5 ? 'lidé' : 'lidí') + ' s aspoň ' + min + ' účastmi v sezóně ' + rok + ':\n\n' + seznam + '\n\nLosujeme o: ' + cena + '. Pokračovat?';
  if (ui.alert('Losování ' + rok, otazka, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  var v = vybratVyherce_(k);
  pr.setProperty('losovani_' + rok, JSON.stringify({ id: v.id, jmeno: v.jmeno, pocet: k.length,
    datum: Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm') }));
  smazatMezipameti_();
  ui.alert('🎉 Vylosováno!', 'Sezóna ' + rok + ': ' + v.jmeno + ' (' + v.n + ' účastí)\n\nVyhrává: ' + cena + '.\nLosovalo se ze ' + k.length + ' lidí. Výherce se teď ukáže v žebříčku u sezóny ' + rok + '.', ui.ButtonSet.OK);
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Losovani'] = '2b23c5e1';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
