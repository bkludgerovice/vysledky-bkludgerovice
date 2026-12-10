/**
 * #BehyLudgery – kvartální losování o ceny.
 *
 * Pravidlo: kdo má v kvartálu (leden–březen, duben–červen, červenec–září, říjen–prosinec)
 * aspoň „losovani_kvartal_min“ účastí (Nastavení, výchozí 9; běh a NW dohromady), je v osudí.
 * Počítají se i skrytí v žebříčku, jen se jejich jméno nezveřejní.
 *
 * - Osudí se počítá samo: list „Losování“ v tabulce ukazuje aktuální osudí a historii
 *   (obnoví ho noční přepočet i každé losování), web ukazuje počet lidí v osudí a štítek 🎟.
 * - První den nového kvartálu přijde na admin_email připomínka, že je čas losovat.
 * - Losuje admin v menu #BehyLudgery → Vylosovat výherce kvartálu (počet výherců = počet cen).
 *   Výsledek se uloží do vlastností skriptu (losovani_<rok>-<kvartál>, např. losovani_2027-1),
 *   ukáže se v žebříčku a je i v zálohách. Losovat jde znovu (předchozí výsledek se přepíše).
 */

var LIST_LOSOVANI = 'Losování';
var KVARTAL_MESICE = ['leden–březen', 'duben–červen', 'červenec–září', 'říjen–prosinec'];

/** Kvartál pro datum: {rok, q, klic: '2027-1', nazev: '1. čtvrtletí 2027'}. */
function kvartalProDatum_(datum) {
  var x = Utilities.formatDate(datum, 'Europe/Prague', 'yyyy-MM').split('-');
  return kvartal_(+x[0], Math.floor((+x[1] - 1) / 3) + 1);
}

function kvartal_(rok, q) {
  return { rok: rok, q: q, klic: rok + '-' + q, nazev: q + '. čtvrtletí ' + rok, mesice: KVARTAL_MESICE[q - 1] };
}

/** Text „2027-1“, „1/2027“, „Q1 2027“ apod. → kvartál, jinak null. */
function kvartalZTextu_(t) {
  var s = String(t || '').trim(), m = s.match(/^(\d{4})\s*[-\/ ]\s*Q?([1-4])$/i) || s.match(/^Q?([1-4])\s*[-\/. ]\s*(?:čtvrtletí\s*)?(\d{4})$/i);
  if (!m) return null;
  return /^\d{4}$/.test(m[1]) ? kvartal_(+m[1], +m[2]) : kvartal_(+m[2], +m[1]);
}

function predchoziKvartal_(k) { return k.q > 1 ? kvartal_(k.rok, k.q - 1) : kvartal_(k.rok - 1, 4); }

function minKvartal_(nast) { return Math.max(1, +nast.losovani_kvartal_min || 9); }

/** Od kterého kvartálu se losuje (Nastavení losovani_od: rok nebo „2027-2“). */
function prvniKvartal_(nast) {
  var t = String(nast.losovani_od || '').trim();
  return kvartalZTextu_(t) || (/^\d{4}$/.test(t) ? kvartal_(+t, 1) : null);
}

function poradiKvartalu_(k) { return k.rok * 4 + k.q; }

/** Kdo je v osudí za kvartál: [{id, jmeno, n}] seřazené podle jména. */
function kandidatiLosovani_(klic, d) {
  var min = minKvartal_(d.nast), pocty = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe || kvartalProDatum_(v.datum).klic !== klic) return;
    v.ucasti.forEach(function (x) { pocty[x.clen] = (pocty[x.clen] || 0) + 1; });   // běh i NW dohromady
  });
  return Object.keys(pocty).filter(function (id) { return verejny_(d.clenove[id]) && pocty[id] >= min; })
    .map(function (id) { return { id: id, jmeno: d.clenove[id].jmeno, n: pocty[id] }; })
    .sort(function (a, b) { return a.jmeno.localeCompare(b.jmeno, 'cs'); });
}

/** Účasti každého v kvartálu {id: n} (pro „Ty máš 5 z 9“). */
function ucastiVKvartalu_(klic, d) {
  var pocty = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe || kvartalProDatum_(v.datum).klic !== klic) return;
    v.ucasti.forEach(function (x) { pocty[x.clen] = (pocty[x.clen] || 0) + 1; });
  });
  return pocty;
}

function nahoda_() { return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) / Math.pow(16, 12); }

/** Náhodný výběr jednoho z osudí. „nahoda“ (0–1) jde podstrčit v testu. */
function vybratVyherce_(kandidati, nahoda) {
  if (!kandidati.length) return null;
  var r = nahoda !== undefined ? nahoda : nahoda_();
  return kandidati[Math.min(kandidati.length - 1, Math.floor(r * kandidati.length))];
}

/** Vylosuje `pocet` různých výherců (bez opakování). `nahody` = pole čísel 0–1 pro test. */
function vybratVyherce2_(kandidati, pocet, nahody) {
  var zbyva = kandidati.slice(), o = [];
  for (var i = 0; i < pocet && zbyva.length; i++) {
    var v = vybratVyherce_(zbyva, nahody ? nahody[i] : undefined);
    o.push(v); zbyva.splice(zbyva.indexOf(v), 1);
  }
  return o;
}

/** Uložené výsledky {klic: {...}} z vlastností skriptu. */
function ulozeneLosovani_() {
  var o = {}, vse = PropertiesService.getScriptProperties().getProperties();
  Object.keys(vse).forEach(function (k) {
    var m = k.match(/^losovani_(\d{4}-[1-4])$/); if (!m) return;
    try { o[m[1]] = JSON.parse(vse[k]); } catch (e) {}
  });
  return o;
}

/** Výsledky pro web: {'2027-1': {nazev, v: [jména], n, c}} – skrytý výherce jako „vylosovaný člen“. */
function vylosovani_(d) {
  var o = {}, ul = ulozeneLosovani_();
  Object.keys(ul).forEach(function (klic) {
    var x = ul[klic], k = kvartalZTextu_(klic), jm = [];
    (x.vyherci || []).forEach(function (id) {
      var c = d.cil(id);
      if (c && verejny_(c)) jm.push(c.skryt ? 'vylosovaný člen' : c.jmeno);
    });
    if (jm.length) o[klic] = { nazev: k.nazev, v: jm, n: x.pocet, c: x.cena || '' };
  });
  return o;
}

/** Stav pro web: aktuální kvartál, kolik je v osudí, účasti každého. Před startem losování jen {pristi}. */
function stavLosovani_(d, ted) {
  var nast = d.nast, prvni = prvniKvartal_(nast), ted_k = kvartalProDatum_(ted);
  if (nast.losovani_zapnuto === 'ne') return null;
  var o = { min: minKvartal_(nast) };
  if (prvni && poradiKvartalu_(ted_k) < poradiKvartalu_(prvni)) { o.pristi = { k: prvni.klic, nazev: prvni.nazev, mesice: prvni.mesice }; return o; }
  o.k = ted_k.klic; o.nazev = ted_k.nazev; o.mesice = ted_k.mesice;
  o.n = kandidatiLosovani_(ted_k.klic, d).length;
  o.ucasti = ucastiVKvartalu_(ted_k.klic, d);
  return o;
}

/** List „Losování“: aktuální osudí a historie. Celý se přepisuje, ruční úpravy v něm se neukládají. */
function obnovitPrehledLosovani_(d, ted) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), list = ss.getSheetByName(LIST_LOSOVANI);
  if (!list) { list = ss.insertSheet(LIST_LOSOVANI, ss.getSheets().length); list.setTabColor('#c9a227'); }
  var n = list.getLastRow();
  if (n) list.getRange(1, 1, n, 5).clearContent();
  var k = kvartalProDatum_(ted), pred = predchoziKvartal_(k), min = minKvartal_(d.nast), ul = ulozeneLosovani_();
  var r = [['Kvartální losování #BehyLudgery – přehled', '', '', '', ''],
    ['Obnovuje se sám (noční přepočet a každé losování), ruční změny se přepíšou. Pravidlo: aspoň ' + min + ' účastí v kvartálu (běh i NW dohromady). Losuje se v menu #BehyLudgery → Vylosovat výherce kvartálu.', '', '', '', ''],
    ['', '', '', '', '']];
  [k, pred].forEach(function (q, i) {
    var kand = kandidatiLosovani_(q.klic, d);
    r.push([(i ? 'Minulý kvartál: ' : 'Aktuální kvartál: ') + q.nazev + ' (' + q.mesice + ')', 'V osudí: ' + kand.length,
      ul[q.klic] ? 'Vylosováno ' + ul[q.klic].datum : (i ? 'Zatím nevylosováno' : 'Průběžný stav'), '', '']);
    r.push(['Jméno', 'Účastí', '', '', '']);
    kand.forEach(function (x) { r.push([x.jmeno + (d.clenove[x.id].skryt ? ' (skrytý v žebříčku)' : ''), x.n, '', '', '']); });
    if (!kand.length) r.push(['Zatím nikdo', '', '', '', '']);
    r.push(['', '', '', '', '']);
  });
  r.push(['Historie losování', '', '', '', '']);
  r.push(['Kvartál', 'Datum losování', 'V osudí', 'Výherci', 'Cena']);
  Object.keys(ul).sort().reverse().forEach(function (klic) {
    var x = ul[klic];
    r.push([kvartalZTextu_(klic).nazev, x.datum || '', x.pocet || '', (x.jmena || []).join(', '), x.cena || '']);
  });
  if (!Object.keys(ul).length) r.push(['Zatím se nelosovalo', '', '', '', '']);
  list.getRange(1, 1, r.length, 5).setValues(r);
  list.getRange(1, 1).setFontWeight('bold');
  return list;
}

/** Připomínka adminovi první den po konci kvartálu (volá ji noční přepočet). Vrátí text nebo ''. */
function pripomenoutLosovani_(ted, d) {
  var nast = d.nast;
  if (nast.losovani_zapnuto === 'ne' || !nast.admin_email) return '';
  var pred = predchoziKvartal_(kvartalProDatum_(ted)), prvni = prvniKvartal_(nast);
  if (prvni && poradiKvartalu_(pred) < poradiKvartalu_(prvni)) return '';
  var pr = PropertiesService.getScriptProperties(), klic = 'losovani_pripominka_' + pred.klic;
  if (pr.getProperty(klic) || pr.getProperty('losovani_' + pred.klic)) return '';
  var kand = kandidatiLosovani_(pred.klic, d);
  var text = 'Skončilo ' + pred.nazev + ' a je čas na kvartální losování.\n\n' +
    'V osudí je ' + kand.length + ' ' + lidiSlovo_(kand.length) + ' s aspoň ' + minKvartal_(nast) + ' účastmi' +
    (kand.length ? ': ' + kand.map(function (x) { return x.jmeno + ' (' + x.n + ')'; }).join(', ') : '') + '.\n\n' +
    'Losuje se v tabulce: menu #BehyLudgery → Vylosovat výherce kvartálu. Zadáš počet cen a co se losuje.\n' +
    'Pokud ještě chceš doplnit dodatečné zápisy, udělej to před losováním.';
  MailApp.sendEmail(nast.admin_email, '#BehyLudgery: losování za ' + pred.nazev, text, { name: 'BK Ludgeřovice – #BehyLudgery' });
  pr.setProperty(klic, Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm'));
  return 'Připomínka losování za ' + pred.nazev + ' odeslána.';
}

/** Noční úloha (z přepočtu): obnoví přehled a případně připomene losování. Chyba přepočet neshodí. */
function losovaniPoPrepoctu_(ted) {
  try {
    var d = nacistData_(ted);
    obnovitPrehledLosovani_(d, ted);
    return pripomenoutLosovani_(ted, d);
  } catch (e) { Logger.log('Losování po přepočtu: ' + e.message); return ''; }
}

function lidiSlovo_(n) { return n === 1 ? 'člověk' : n >= 2 && n <= 4 ? 'lidé' : 'lidí'; }

/** Menu: Vylosovat výherce kvartálu. */
function vylosovatVyherce() {
  var ui = SpreadsheetApp.getUi(), ted = new Date(), pred = predchoziKvartal_(kvartalProDatum_(ted));
  var a = ui.prompt('Kvartální losování', 'Za který kvartál losujeme? Napiš např. ' + pred.klic + ' (rok-kvartál), nebo nech prázdné = ' + pred.nazev + '.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var k = a.getResponseText().trim() ? kvartalZTextu_(a.getResponseText()) : pred;
  if (!k || k.rok < 2023 || poradiKvartalu_(k) > poradiKvartalu_(kvartalProDatum_(ted))) return ui.alert('„' + a.getResponseText() + '“ nedává smysl. Napiš třeba ' + pred.klic + '.');

  var d = nacistData_(ted), min = minKvartal_(d.nast), kand = kandidatiLosovani_(k.klic, d);
  if (!kand.length) return ui.alert('Za ' + k.nazev + ' nemá nikdo aspoň ' + min + ' účastí. Není z koho losovat.');
  var b = ui.prompt('Kolik cen?', 'Kolik výherců losujeme? (1–' + kand.length + ', prázdné = 1)', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  var pocet = Math.min(kand.length, Math.max(1, parseInt(b.getResponseText(), 10) || 1));
  var c = ui.prompt('O co se losuje?', 'Napiš cenu (ukáže se na webu u výsledku), např. „poukaz od partnera“. Můžeš nechat prázdné.', ui.ButtonSet.OK_CANCEL);
  if (c.getSelectedButton() !== ui.Button.OK) return;
  var cena = c.getResponseText().trim();

  var pr = PropertiesService.getScriptProperties(), predtim = null;
  try { predtim = JSON.parse(pr.getProperty('losovani_' + k.klic) || 'null'); } catch (e) {}
  var otazka = (predtim ? 'Za ' + k.nazev + ' už se losovalo (' + predtim.datum + ': ' + (predtim.jmena || []).join(', ') + '). Losovat ZNOVU?\n\n' : '') +
    'V osudí je ' + kand.length + ' ' + lidiSlovo_(kand.length) + ' s aspoň ' + min + ' účastmi:\n\n' +
    kand.map(function (x) { return x.jmeno + ' (' + x.n + ')'; }).join(', ') +
    '\n\nLosujeme ' + pocet + '× ' + (cena ? 'o: ' + cena : '(cena neuvedena)') + '. Pokračovat?';
  if (ui.alert('Losování za ' + k.nazev, otazka, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  var v = vybratVyherce2_(kand, pocet);
  pr.setProperty('losovani_' + k.klic, JSON.stringify({ vyherci: v.map(function (x) { return x.id; }), jmena: v.map(function (x) { return x.jmeno; }),
    pocet: kand.length, cena: cena, datum: Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm') }));
  smazatMezipameti_();
  obnovitPrehledLosovani_(d, ted);
  ui.alert('🎉 Vylosováno!', k.nazev + ':\n\n' + v.map(function (x, i) { return (i + 1) + '. ' + x.jmeno + ' (' + x.n + ' účastí)'; }).join('\n') +
    (cena ? '\n\nVyhrává: ' + cena + '.' : '') + '\nLosovalo se ze ' + kand.length + ' ' + lidiSlovo_(kand.length) +
    '. Výsledek je v listu „' + LIST_LOSOVANI + '“ a na webu v žebříčku.', ui.ButtonSet.OK);
}

/** Menu: obnovit list Losování hned. */
function obnovitPrehledLosovaniMenu() {
  var ted = new Date();
  obnovitPrehledLosovani_(nacistData_(ted), ted);
  oznamit_('List „' + LIST_LOSOVANI + '“ je aktuální.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Losovani'] = 'db281ed0';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
