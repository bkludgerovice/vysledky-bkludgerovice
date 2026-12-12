/**
 * #BehyLudgery – kvartální losování o ceny.
 *
 * Pravidlo (Fáze 12r): do osudí za kvartál (leden–březen, duben–červen, červenec–září, říjen–prosinec)
 * se dostane, kdo splní aspoň jednu podmínku: aspoň „losovani_kvartal_min“ účastí (výchozí 9; běh a NW
 * dohromady), nebo aspoň „losovani_kvartal_min_body“ bodů získaných v kvartálu (výchozí 150). Každá splněná
 * podmínka = 1 lístek (obě = 2 lístky). Losuje se o ceny z listu „Ceny“ (1.–3. místo), každý vyhraje nejvýš jednou.
 * Počítají se i skrytí v žebříčku, jen se jejich jméno nezveřejní.
 *
 * - Osudí se počítá samo: list „Losování“ v tabulce ukazuje aktuální osudí a historii
 *   (obnoví ho noční přepočet i každé losování), web ukazuje počet lidí v osudí a štítek 🎟.
 * - První den nového kvartálu přijde na admin_email připomínka, že je čas losovat.
 * - Losuje admin v menu #BehyLudgery → Vylosovat výherce kvartálu. Ceny bere z listu Ceny (od 1. místa) a výherce
 *   do něj zapíše; když pro kvartál ceny chybí, zeptá se na počet cen a text.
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

/** Body za kvartál – 2. cesta do osudí (Nastavení losovani_kvartal_min_body, výchozí 150; 0 = vypnuto). */
function minBodyKvartal_(nast) {
  var v = nast.losovani_kvartal_min_body;
  if (v === undefined || v === null || String(v).trim() === '') return 150;
  return Math.max(0, +String(v).replace(',', '.') || 0);
}

/** Body a odznaky jen jednou na jedno načtení dat (žebříček, profil i losování je potřebují). */
function hodnoceni_(d) { return d._hod || (d._hod = spocitatHodnoceni_(d)); }

/** Kolik lístků má člověk v osudí: 1 za účasti, 1 za body (obě podmínky = 2). */
function listky_(n, b, nast) {
  var minB = minBodyKvartal_(nast);
  return (n >= minKvartal_(nast) ? 1 : 0) + (minB > 0 && b >= minB ? 1 : 0);
}

/** Účasti, body a lístky všech v kvartálu: {id: {n, b, l}} (i skrytí v žebříčku, jen veřejní/schválení). */
function stavKvartalu_(klic, d) {
  var pocty = ucastiVKvartalu_(klic, d), hod = hodnoceni_(d).lide, o = {};
  Object.keys(pocty).concat(Object.keys(hod)).forEach(function (id) {
    if (o[id] || !verejny_(d.clenove[id])) return;
    var n = pocty[id] || 0, b = (hod[id] && hod[id].kvartaly[klic]) || 0;
    if (n || b) o[id] = { n: n, b: b, l: listky_(n, b, d.nast) };
  });
  return o;
}

/** Kdo je v osudí za kvartál: [{id, jmeno, n (účastí), b (bodů), l (lístků)}] seřazené podle jména. */
function kandidatiLosovani_(klic, d) {
  var st = stavKvartalu_(klic, d);
  return Object.keys(st).filter(function (id) { return st[id].l > 0; })
    .map(function (id) { return { id: id, jmeno: d.clenove[id].jmeno, n: st[id].n, b: st[id].b, l: st[id].l }; })
    .sort(function (a, b) { return a.jmeno.localeCompare(b.jmeno, 'cs'); });
}

/** Účasti každého v kvartálu {id: n} (pro „Ty máš 5 z 9“). */
function ucastiVKvartalu_(klic, d) {
  var pocty = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe || kvartalProDatum_(v.datum).klic !== klic) return;
    v.ucasti.forEach(function (x) { pocty[x.clen] = (pocty[x.clen] || 0) + 1; });   // běh i NW dohromady
  });
  return pocty;
}

function nahoda_() { return parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) / Math.pow(16, 12); }

/** Náhodný výběr jednoho z osudí podle lístků (kdo má 2 lístky, má dvojnásobnou šanci). „nahoda“ (0–1) jde podstrčit v testu. */
function vybratVyherce_(kandidati, nahoda) {
  if (!kandidati.length) return null;
  var r = nahoda !== undefined ? nahoda : nahoda_();
  var celkem = kandidati.reduce(function (s, x) { return s + (x.l || 1); }, 0), t = r * celkem;
  for (var i = 0; i < kandidati.length; i++) { t -= kandidati[i].l || 1; if (t < 0) return kandidati[i]; }
  return kandidati[kandidati.length - 1];
}

/** Vylosuje `pocet` různých výherců: po výhře jdou z osudí všechny lístky výherce (jedna výhra na osobu). `nahody` = pole 0–1 pro test. */
function vybratVyherce2_(kandidati, pocet, nahody) {
  var zbyva = kandidati.slice(), o = [];
  for (var i = 0; i < pocet && zbyva.length; i++) {
    var v = vybratVyherce_(zbyva, nahody ? nahody[i] : undefined);
    o.push(v); zbyva.splice(zbyva.indexOf(v), 1);
  }
  return o;
}

function pocetListku_(kandidati) { return kandidati.reduce(function (s, x) { return s + (x.l || 1); }, 0); }

/* ---------- list Ceny ---------- */

/** Kvartál z buňky listu Ceny. Text „2027-1“; kdyby z něj tabulka udělala datum (1. 1. 2027), vezme se měsíc 1–4 jako kvartál. */
function kvartalZBunky_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    var x = Utilities.formatDate(v, 'Europe/Prague', 'yyyy-MM').split('-');
    return +x[1] >= 1 && +x[1] <= 4 ? kvartal_(+x[0], +x[1]) : null;
  }
  return kvartalZTextu_(v);
}

/** Ceny z listu Ceny: {'2027-1': [{radek, p, c, pa, o, vyherce, kdy}]} seřazené podle pořadí. Řádky bez ceny se přeskočí. */
function nacistCeny_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.ceny.nazev), o = {};
  if (!list) return o;
  var c = sloupce_(SCHEMA.ceny), n = posledniRadek_(list) - 1;
  if (n < 1) return o;
  var zaOd = SCHEMA.ceny.sloupce.length + SCHEMA.ceny.vzorce.length;   // index sloupce Vylosováno (od 0)
  var r = list.getRange(2, 1, n, zaOd + 1).getValues();
  r.forEach(function (x, i) {
    var k = kvartalZBunky_(x[c.kvartal]), cena = String(x[c.cena] || '').trim();
    if (!k || !cena) return;
    var odkaz = String(x[c.odkaz] || '').trim();
    (o[k.klic] = o[k.klic] || []).push({ radek: i + 2, p: +x[c.poradi] || 0, c: cena, pa: String(x[c.partner] || '').trim(),
      o: /^https?:\/\//i.test(odkaz) ? odkaz : '', vyherce: String(x[c.vyherce_id] || '').trim(), kdy: String(x[zaOd] || '') });
  });
  Object.keys(o).forEach(function (k) {
    o[k].sort(function (a, b) { return (a.p || 99) - (b.p || 99) || a.radek - b.radek; });
    o[k].forEach(function (x, i) { x.p = i + 1; });   // pořadí 1, 2, 3… i když v listu chybí nebo se opakuje
  });
  return o;
}

/** Cena pro web a uložený výsledek: {p, c, pa, o} (bez čísla řádku a výherce). */
function cenaProWeb_(x) {
  var o = { p: x.p, c: x.c };
  if (x.pa) o.pa = x.pa;
  if (x.o) o.o = x.o;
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

/** Výsledky pro web: {'2027-1': {nazev, v: [jména], n, c, x: [{j, p, c, pa, o}]}} – skrytý výherce jako „vylosovaný člen“. */
function vylosovani_(d) {
  var o = {}, ul = ulozeneLosovani_();
  Object.keys(ul).forEach(function (klic) {
    var x = ul[klic], k = kvartalZTextu_(klic), jm = [], ceny = [];
    (x.vyherci || []).forEach(function (id, i) {
      var c = d.cil(id);
      if (!c || !verejny_(c)) return;
      var j = c.skryt ? 'vylosovaný člen' : c.jmeno, cena = (x.ceny || [])[i];
      jm.push(j);
      if (cena) { var z = cenaProWeb_(cena); z.j = j; ceny.push(z); }
    });
    if (jm.length) {
      o[klic] = { nazev: k.nazev, v: jm, n: x.pocet, c: x.cena || '' };
      if (ceny.length) o[klic].x = ceny;
    }
  });
  return o;
}

/** Kvartál, o kterém web mluví: aktuální, nebo před startem losování ten první. null = losování vypnuté. */
function kvartalProWeb_(nast, ted) {
  if (nast.losovani_zapnuto === 'ne') return null;
  var prvni = prvniKvartal_(nast), ted_k = kvartalProDatum_(ted);
  return prvni && poradiKvartalu_(ted_k) < poradiKvartalu_(prvni) ? { k: prvni, pristi: true } : { k: ted_k, pristi: false };
}

/**
 * Stav pro web: aktuální kvartál, kolik je v osudí, ceny kvartálu a stav každého ({id: {n, b, l}}).
 * Před startem losování jen {pristi, ceny}.
 */
function stavLosovani_(d, ted) {
  var nast = d.nast, kw = kvartalProWeb_(nast, ted);
  if (!kw) return null;
  var o = { min: minKvartal_(nast), minBody: minBodyKvartal_(nast) }, k = kw.k;
  var ceny = (nacistCeny_()[k.klic] || []).map(cenaProWeb_);
  if (kw.pristi) { o.pristi = { k: k.klic, nazev: k.nazev, mesice: k.mesice }; o.ceny = ceny; return o; }
  o.k = k.klic; o.nazev = k.nazev; o.mesice = k.mesice; o.ceny = ceny;
  o.stav = stavKvartalu_(k.klic, d);
  o.n = Object.keys(o.stav).filter(function (id) { return o.stav[id].l > 0; }).length;
  return o;
}

/** Kolik střed v kvartálu ještě zbývá od dneška (dnešní středa se počítá, jen když ještě nemáš zápis). */
function zbyvaStred_(k, ted, nast, uzByl) {
  var prvni = denniIndex_(nast.prvni_vybeh_datum || '2023-01-04'), dnes = denniIndex_(ted);
  var od = Math.max(dnes, denniIndex_(k.rok + '-' + ((k.q - 1) * 3 + 1) + '-1'));
  var konec = (k.q === 4 ? denniIndex_((k.rok + 1) + '-1-1') : denniIndex_(k.rok + '-' + (k.q * 3 + 1) + '-1')) - 1;
  var streda = prvni + Math.ceil((od - prvni) / 7) * 7;
  var n = streda <= konec ? Math.floor((konec - streda) / 7) + 1 : 0;
  if (n && streda === dnes && uzByl) n--;
  return n;
}

/** Kartička „Losování X. čtvrtletí“ na profilu: účasti, body, lístky, kolik chybí a jak body získat. */
function losovaniProClena_(id, d, ted) {
  var nast = d.nast, kw = kvartalProWeb_(nast, ted);
  if (!kw) return null;
  var k = kw.k, hod = hodnoceni_(d), n = ucastiVKvartalu_(k.klic, d)[id] || 0;
  var b = (hod.lide[id] && hod.lide[id].kvartaly[k.klic]) || 0;
  var dnes = cisloVybehuProDatum(Utilities.formatDate(ted, 'Europe/Prague', 'yyyy-MM-dd'), nast);
  var uzByl = !!(dnes && d.vybehy[dnes] && d.vybehy[dnes].ucasti.some(function (x) { return x.clen === id; }));
  return { k: k.klic, nazev: k.nazev, mesice: k.mesice, pristi: kw.pristi, min: minKvartal_(nast), minBody: minBodyKvartal_(nast),
    n: n, b: b, l: listky_(n, b, nast), zbyva: zbyvaStred_(k, ted, nast, uzByl), pravidla: hod.pravidla };
}

/** List „Losování“: aktuální osudí a historie. Celý se přepisuje, ruční úpravy v něm se neukládají. */
function obnovitPrehledLosovani_(d, ted) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), list = ss.getSheetByName(LIST_LOSOVANI);
  if (!list) { list = ss.insertSheet(LIST_LOSOVANI, ss.getSheets().length); list.setTabColor('#c9a227'); }
  var n = list.getLastRow();
  if (n) list.getRange(1, 1, n, 5).clearContent();
  var k = kvartalProDatum_(ted), pred = predchoziKvartal_(k), min = minKvartal_(d.nast), minB = minBodyKvartal_(d.nast), ul = ulozeneLosovani_();
  var r = [['Kvartální losování #BehyLudgery – přehled', '', '', '', ''],
    ['Obnovuje se sám (noční přepočet a každé losování), ruční změny se přepíšou. Do osudí: aspoň ' + min + ' účastí v kvartálu (běh i NW dohromady)' +
      (minB > 0 ? ' NEBO aspoň ' + minB + ' bodů v kvartálu. Každá splněná podmínka = 1 lístek (obě = 2 lístky)' : '') +
      '. Ceny vyplň v listu Ceny, losuje se v menu #BehyLudgery → Vylosovat výherce kvartálu.', '', '', '', ''],
    ['', '', '', '', '']];
  [k, pred].forEach(function (q, i) {
    var kand = kandidatiLosovani_(q.klic, d);
    r.push([(i ? 'Minulý kvartál: ' : 'Aktuální kvartál: ') + q.nazev + ' (' + q.mesice + ')', 'V osudí: ' + kand.length + ' (lístků ' + pocetListku_(kand) + ')',
      ul[q.klic] ? 'Vylosováno ' + ul[q.klic].datum : (i ? 'Zatím nevylosováno' : 'Průběžný stav'), '', '']);
    r.push(['Jméno', 'Účastí', 'Body v kvartálu', 'Lístky', '']);
    kand.forEach(function (x) { r.push([x.jmeno + (d.clenove[x.id].skryt ? ' (skrytý v žebříčku)' : ''), x.n, x.b, x.l, '']); });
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
  var kand = kandidatiLosovani_(pred.klic, d), ceny = nacistCeny_()[pred.klic] || [], minB = minBodyKvartal_(nast);
  var text = 'Skončilo ' + pred.nazev + ' a je čas na kvartální losování.\n\n' +
    'V osudí je ' + kand.length + ' ' + lidiSlovo_(kand.length) + ' (' + pocetListku_(kand) + ' lístků; podmínka: aspoň ' + minKvartal_(nast) + ' účastí' +
    (minB > 0 ? ' nebo aspoň ' + minB + ' bodů v kvartálu' : '') + ')' +
    (kand.length ? ': ' + kand.map(function (x) { return x.jmeno + ' (' + x.n + ' účastí, ' + x.b + ' b., ' + x.l + '× lístek)'; }).join(', ') : '') + '.\n\n' +
    (ceny.length ? 'Ceny z listu Ceny: ' + ceny.map(function (c) { return c.p + '. ' + c.c + (c.pa ? ' (' + c.pa + ')' : ''); }).join(', ') + '.\n'
      : 'V listu Ceny zatím nejsou ceny pro ' + pred.klic + '. Doplň je před losováním (jinak se losování zeptá na počet cen a text).\n') +
    'Losuje se v tabulce: menu #BehyLudgery → Vylosovat výherce kvartálu.\n' +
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

/**
 * Samotné losování (bez dialogů, kvůli testům): vylosuje, uloží do vlastností skriptu a zapíše výherce do listu Ceny.
 * Ceny z listu Ceny mají přednost; když pro kvartál žádné nejsou, platí volby.pocet a volby.cena.
 */
function provestLosovani_(k, d, ted, volby) {
  volby = volby || {};
  var kand = kandidatiLosovani_(k.klic, d), ceny = nacistCeny_()[k.klic] || [];
  var pocet = ceny.length ? Math.min(ceny.length, kand.length) : Math.min(kand.length, Math.max(1, volby.pocet || 1));
  var v = vybratVyherce2_(kand, pocet, volby.nahody);
  var cenyV = v.map(function (x, i) { return ceny[i] ? cenaProWeb_(ceny[i]) : { p: i + 1, c: volby.cena || '' }; });
  var kdy = Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm');
  PropertiesService.getScriptProperties().setProperty('losovani_' + k.klic, JSON.stringify({
    vyherci: v.map(function (x) { return x.id; }), jmena: v.map(function (x) { return x.jmeno; }),
    pocet: kand.length, listku: pocetListku_(kand),
    cena: ceny.length ? cenyV.map(function (c) { return c.p + '. ' + c.c; }).join('; ') : volby.cena || '',
    ceny: cenyV, datum: kdy }));
  if (ceny.length) {   // výherce do listu Ceny (při opakovaném losování se staré zápisy přepíšou)
    var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.ceny.nazev), c = sloupce_(SCHEMA.ceny);
    var zaOd = SCHEMA.ceny.sloupce.length + SCHEMA.ceny.vzorce.length + 1;
    ceny.forEach(function (x, i) {
      list.getRange(x.radek, c.vyherce_id + 1).setValue(v[i] ? v[i].id : '');
      list.getRange(x.radek, zaOd).setValue(v[i] ? kdy : '');
    });
  }
  smazatMezipameti_();
  obnovitPrehledLosovani_(d, ted);
  return { vyherci: v, ceny: cenyV, kandidati: kand };
}

/** Menu: Vylosovat výherce kvartálu. */
function vylosovatVyherce() {
  var ui = SpreadsheetApp.getUi(), ted = new Date(), pred = predchoziKvartal_(kvartalProDatum_(ted));
  var a = ui.prompt('Kvartální losování', 'Za který kvartál losujeme? Napiš např. ' + pred.klic + ' (rok-kvartál), nebo nech prázdné = ' + pred.nazev + '.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var k = a.getResponseText().trim() ? kvartalZTextu_(a.getResponseText()) : pred;
  if (!k || k.rok < 2023 || poradiKvartalu_(k) > poradiKvartalu_(kvartalProDatum_(ted))) return ui.alert('„' + a.getResponseText() + '“ nedává smysl. Napiš třeba ' + pred.klic + '.');

  var d = nacistData_(ted), min = minKvartal_(d.nast), minB = minBodyKvartal_(d.nast), kand = kandidatiLosovani_(k.klic, d);
  var podminka = 'aspoň ' + min + ' účastí' + (minB > 0 ? ' nebo aspoň ' + minB + ' bodů' : '');
  if (!kand.length) return ui.alert('Za ' + k.nazev + ' nikdo nesplnil podmínku (' + podminka + '). Není z koho losovat.');
  var ceny = nacistCeny_()[k.klic] || [], volby = {}, popisCen;
  if (ceny.length) {
    popisCen = 'Ceny z listu Ceny:\n' + ceny.slice(0, kand.length).map(function (c) { return c.p + '. ' + c.c + (c.pa ? ' (' + c.pa + ')' : ''); }).join('\n') +
      (ceny.length > kand.length ? '\n(Cen je víc než lidí v osudí – losuje se jen o prvních ' + kand.length + '.)' : '');
  } else {
    var b = ui.prompt('Kolik cen?', 'V listu Ceny nejsou ceny pro ' + k.klic + '. Kolik výherců losujeme? (1–' + kand.length + ', prázdné = 1)', ui.ButtonSet.OK_CANCEL);
    if (b.getSelectedButton() !== ui.Button.OK) return;
    volby.pocet = Math.min(kand.length, Math.max(1, parseInt(b.getResponseText(), 10) || 1));
    var c = ui.prompt('O co se losuje?', 'Napiš cenu (ukáže se na webu u výsledku), např. „poukaz od partnera“. Můžeš nechat prázdné.', ui.ButtonSet.OK_CANCEL);
    if (c.getSelectedButton() !== ui.Button.OK) return;
    volby.cena = c.getResponseText().trim();
    popisCen = 'Losujeme ' + volby.pocet + '× ' + (volby.cena ? 'o: ' + volby.cena : '(cena neuvedena)') + '.';
  }

  var predtim = null;
  try { predtim = JSON.parse(PropertiesService.getScriptProperties().getProperty('losovani_' + k.klic) || 'null'); } catch (e) {}
  var otazka = (predtim ? 'Za ' + k.nazev + ' už se losovalo (' + predtim.datum + ': ' + (predtim.jmena || []).join(', ') + '). Losovat ZNOVU?\n\n' : '') +
    'V osudí je ' + kand.length + ' ' + lidiSlovo_(kand.length) + ' (' + podminka + '), celkem ' + pocetListku_(kand) + ' lístků:\n\n' +
    kand.map(function (x) { return x.jmeno + ' (' + x.n + ' úč., ' + x.b + ' b.' + (x.l > 1 ? ', 2 lístky' : '') + ')'; }).join(', ') +
    '\n\n' + popisCen + '\nKaždý může vyhrát jen jednou. Pokračovat?';
  if (ui.alert('Losování za ' + k.nazev, otazka, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  var vys = provestLosovani_(k, d, ted, volby);
  ui.alert('🎉 Vylosováno!', k.nazev + ':\n\n' + vys.vyherci.map(function (x, i) {
    var c = vys.ceny[i];
    return (i + 1) + '. ' + x.jmeno + (c && c.c ? ' – ' + c.c + (c.pa ? ' (' + c.pa + ')' : '') : '');
  }).join('\n') +
    '\n\nLosovalo se ze ' + kand.length + ' ' + lidiSlovo_(kand.length) + '. Výsledek je v listech „' + LIST_LOSOVANI + '“' + (ceny.length ? ' a „' + SCHEMA.ceny.nazev + '“' : '') +
    ' a na webu v žebříčku.', ui.ButtonSet.OK);
}

/** Menu: obnovit list Losování hned. */
function obnovitPrehledLosovaniMenu() {
  var ted = new Date();
  obnovitPrehledLosovani_(nacistData_(ted), ted);
  oznamit_('List „' + LIST_LOSOVANI + '“ je aktuální.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Losovani'] = '7ad797ee';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
