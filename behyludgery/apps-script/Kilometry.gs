/**
 * #BehyLudgery – kilometry a večerní přepočet (Fáze 8).
 *
 * - mojeUcasti_: poslední účasti člena s km (pro stránku zápisu).
 * - ulozitKm_:   člen si sám zapíše skutečné km (na důvěru, do KM_DNU_NA_UPRAVU dní).
 * - prepocitatUcasti: doplní ID a km ručně přidaným účastem, přepočítá odhady
 *   podle km u výběhu a počty lidí ve Výběhech (jen zvyšuje). Menu i časovač.
 */

var KM_DNU_NA_UPRAVU = 7;
var KM_MIN = 0.5;
var KM_MAX = 60;
var MOJE_POSLEDNICH = 8;
var KM_MIN_ZADANI = 3;          // kolik skutečných km stačí na osobní odhad / odhad podle výběhu
var KM_OSOBNI_POSLEDNICH = 10;  // z kolika posledních zadání se počítá osobní odhad

/** Medián (prostřední hodnota) – jeden extrém odhad neposune. */
function median_(a) {
  var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
  if (!n) return 0;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

function nacistUcasti_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.ucasti.nazev);
  var c = sloupce_(SCHEMA.ucasti), n = posledniRadek_(list) - 1;
  var data = n > 0 ? list.getRange(2, 1, n, SCHEMA.ucasti.sloupce.length).getValues() : [];
  return { list: list, c: c, data: data };
}

/** Všechna ID, která vedou na stejného člověka (včetně sloučených hostů). */
function idStejnehoClena_(clen) {
  var ids = {};
  ids[clen.id] = true;
  nacistCleny_().forEach(function (c) {
    if (c.stav === 'sloučen') { var cil = najitClena_(c.id); if (cil && cil.id === clen.id) ids[c.id] = true; }
  });
  return ids;
}

/** Meze ručního zadání km z Nastavení (km_min, km_max), výchozí 1–30. Import ze Stravy má vlastní KM_MIN/KM_MAX. */
function mezeKm_(nast) {
  var min = num_(nast.km_min, 1), max = num_(nast.km_max, 30);
  return min > 0 && max > min ? { min: min, max: max } : { min: 1, max: 30 };
}

function lzeUpravitKm_(cisloVybehu, ted, nast) {
  var rozdil = denniIndex_(ted) - denniIndex_(datumVybehu(cisloVybehu, nast));
  return rozdil >= 0 && rozdil <= KM_DNU_NA_UPRAVU;
}

/** GET ?akce=moje&clen=M001 – poslední účasti a souhrn. Jen veřejné údaje. */
function mojeUcasti_(clenId, ted) {
  var clen = najitClena_(String(clenId || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var nast = nacistNastaveni(), ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c;
  var rok = Utilities.formatDate(ted, 'Europe/Prague', 'yyyy');
  var dnes = cisloVybehuProDatum(Utilities.formatDate(ted, 'Europe/Prague', 'yyyy-MM-dd'), nast);
  var souhrn = { ucasti: 0, km: 0, letosUcasti: 0, letosKm: 0 };
  var moje = [];
  u.data.forEach(function (r) {
    if (!ids[String(r[c.clen])] || !(+r[c.vybeh] > 0)) return;
    var vybeh = +r[c.vybeh], datum = datumVybehu(vybeh, nast), km = cisloNeboPrazdne_(r[c.km]);
    var letos = Utilities.formatDate(datum, 'Europe/Prague', 'yyyy') === rok;
    souhrn.ucasti++; souhrn.km += +km || 0;
    if (letos) { souhrn.letosUcasti++; souhrn.letosKm += +km || 0; }
    moje.push({ id: String(r[c.id]), vybeh: vybeh, datum: Utilities.formatDate(datum, 'Europe/Prague', 'd. M. yyyy'),
      aktivita: r[c.aktivita] === 'NW' ? 'NW' : 'běh', km: km, odhad: r[c.km_odhad] === true || km === '',
      lzeUpravit: !!r[c.id] && lzeUpravitKm_(vybeh, ted, nast), dnes: vybeh === dnes });
  });
  moje.sort(function (a, b) { return b.vybeh - a.vybeh; });
  souhrn.km = Math.round(souhrn.km * 10) / 10; souhrn.letosKm = Math.round(souhrn.letosKm * 10) / 10;
  var v = verejnyClen_(clen); v.rod = rod_(clen.jmeno);
  var d = nacistData_(ted), o = osobniStatistika_(clen.id, ted, d);
  souhrn.serie = o.serie; souhrn.nejdelsi = o.nejdelsi;
  var hod = spocitatHodnoceni_(d), h = hod.lide[clen.id], kat = katalogOdznaku_(hod.odznaky);
  var popsat = function (x) { var k = kat[x.kod] || [x.kod, '🏅', '']; return { kod: x.kod, nazev: k[0], ikona: k[1], popis: k[2], cislo: x.cislo }; };
  var hodnoceni = h ? {
    body: h.body, letos: h.roky[rok] || 0, uroven: h.uroven, urovenOd: h.urovenOd, dalsi: h.dalsi,
    odznaky: h.odznaky.map(popsat).reverse(),
    dnes: h.odznaky.filter(function (x) { return x.cislo === dnes; }).map(popsat),
    blizko: h.blizko.map(function (x) { var p = popsat(x); p.ma = x.ma; p.cil = x.cil; return p; })
  } : null;
  return { ok: true, clen: v, ucasti: moje.slice(0, MOJE_POSLEDNICH), souhrn: souhrn, parta: o.parta, rok: +rok, hodnoceni: hodnoceni };
}

/** POST {akce:'km', clen, ucast, km} – zapíše skutečné km (na důvěru). */
function ulozitKm_(p, test) {
  var km = +String(p.km === undefined ? '' : p.km).replace(',', '.').trim(), meze = mezeKm_(nacistNastaveni());
  if (!(km >= meze.min && km <= meze.max)) {
    return { ok: false, kod: 'km', zprava: 'Zadej kilometry jako číslo mezi ' + String(meze.min).replace('.', ',') + ' a ' + String(meze.max).replace('.', ',') + ' (např. 8,5).' };
  }
  km = Math.round(km * 100) / 100;
  var clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var bezKlice = overitKlicClena_(clen, p.klicClena); if (bezKlice) return bezKlice;
  var ted = test ? casZParametru_(p) : ted_(), nast = nacistNastaveni();

  var zamek = LockService.getScriptLock();
  zamek.waitLock(20000);
  try {
    var u = nacistUcasti_(), c = u.c, ids = idStejnehoClena_(clen), radek = -1;
    for (var i = 0; i < u.data.length; i++) if (String(u.data[i][c.id]) === String(p.ucast || '')) { radek = i; break; }
    if (radek < 0 || !ids[String(u.data[radek][c.clen])]) {
      return { ok: false, kod: 'ucast', zprava: 'Tuhle účast jsem u tebe nenašel. Obnov stránku a zkus to znovu.' };
    }
    var vybeh = +u.data[radek][c.vybeh];
    if (!lzeUpravitKm_(vybeh, ted, nast)) {
      return { ok: false, kod: 'pozde', zprava: 'Kilometry jde doplnit jen ' + KM_DNU_NA_UPRAVU + ' dní po výběhu. Opravu udělá trenér.' };
    }
    var vysledek = { ok: true, test: test, ucast: String(p.ucast), vybeh: vybeh, km: km,
      zprava: (test ? 'ZKOUŠKA – nic se neuložilo. ' : '') + 'Uloženo: ' + String(km).replace('.', ',') + ' km na výběhu č. ' + vybeh + '.' };
    if (test) return vysledek;
    u.list.getRange(radek + 2, c.km + 1).setValue(km);
    u.list.getRange(radek + 2, c.km_odhad + 1).setValue(false);
    return vysledek;
  } finally {
    zamek.releaseLock();
  }
}

/**
 * Večerní přepočet (menu i časovač):
 * 1. Účasti přidané ručně: doplní ID (U#####), zdroj „admin“, aktivitu podle člena a km z výběhu.
 * 2. Účasti s odhadem km: osobní medián člověka → medián skutečných km na výběhu → trasa → Nastavení
 *    (vždy aspoň 3 zadání; přepočítá se i historie).
 * 3. Výběhy: počty lidí (celkem, běh, NW) z Účastí – jen zvyšuje, vyšší číslo z fotky nepřepíše.
 * Předtím doplní odkazy na nové fotky z Google Drivu (FotkyDrive.gs).
 */
function prepocitatUcasti() {
  // Nejdřív nové fotky z Drivu (206.jpg…), ať je přepočet a smazání mezipaměti hned ukážou na webu.
  var fotky = '';
  try { if (typeof doplnitFotkyZDrive_ === 'function') fotky = doplnitFotkyZDrive_(true); }
  catch (e) { fotky = 'Fotky z Drivu se nepodařilo projít: ' + e.message; }
  if (fotky) Logger.log(fotky);
  // Počasí k výběhům z Open-Meteo (Pocasi.gs) – chyba sítě přepočet nezastaví.
  var pocasi = '';
  try { if (typeof aktualizovatPocasi_ === 'function') pocasi = aktualizovatPocasi_(new Date()); }
  catch (e) { pocasi = 'Počasí se nepodařilo stáhnout: ' + e.message; }
  if (pocasi) Logger.log(pocasi);
  // Lidé na společných fotkách přes Gemini (LidiNaFotkach.gs) – chyba přepočet nezastaví.
  var lidi = '';
  try { if (typeof spocitatLidiNaFotkach_ === 'function') lidi = spocitatLidiNaFotkach_(); }
  catch (e) { lidi = 'Lidi na fotkách se nepodařilo spočítat: ' + e.message; }
  if (lidi) { Logger.log(lidi); pocasi = (pocasi ? pocasi + '\n' : '') + lidi; }
  var zamek = LockService.getScriptLock();
  zamek.waitLock(30000);   // ať se nepotká se zápisem nebo uložením km
  try { return prepocitatUcasti_() + (fotky ? '\n' + fotky : '') + (pocasi ? '\n' + pocasi : ''); } finally { zamek.releaseLock(); }
}

function prepocitatUcasti_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), nast = nacistNastaveni();
  var u = nacistUcasti_(), c = u.c;

  // výběhy do mapy
  var lv = ss.getSheetByName(SCHEMA.vybehy.nazev), cv = sloupce_(SCHEMA.vybehy), nv = posledniRadek_(lv) - 1;
  var vData = nv > 0 ? lv.getRange(2, 1, nv, SCHEMA.vybehy.sloupce.length).getValues() : [];
  var vybehy = {};
  vData.forEach(function (r, i) { if (+r[cv.cislo] > 0) vybehy[+r[cv.cislo]] = { i: i, r: r }; });
  var kmVybehu = function (cislo, akt) {
    var v = vybehy[cislo], km = v ? (akt === 'NW' ? v.r[cv.km_nw] : v.r[cv.km_beh]) : '';
    if (km === '' || km === null) km = akt === 'NW' ? nast.km_nw_vychozi : nast.km_beh_vychozi;
    return cisloNeboPrazdne_(km);
  };

  var clenove = {};
  nacistCleny_().forEach(function (m) { clenove[m.id] = m; });
  var cilId = function (id) {
    return clenove[id] && clenove[id].stav === 'sloučen' ? (najitClena_(id) || {}).id || id : id;
  };

  // Odhad km (rozhodnutí 4. 12. 2026), v tomto pořadí:
  // 1. osobní: medián posledních KM_OSOBNI_POSLEDNICH skutečných km člověka (stejná aktivita), má-li jich aspoň KM_MIN_ZADANI,
  // 2. výběh: medián skutečných km ostatních na tomtéž výběhu (stejná aktivita), zadalo-li je aspoň KM_MIN_ZADANI lidí,
  // 3. trasa u výběhu, 4. výchozí hodnota z Nastavení.
  var osobniKm = {}, vybehKm = {};
  u.data.forEach(function (r) {
    var km = +r[c.km], vybeh = +r[c.vybeh], id = String(r[c.clen] || '').trim();
    if (!(vybeh > 0) || !id || r[c.km_odhad] === true || r[c.km] === '' || r[c.km] === null || !(km > 0)) return;
    var akt = r[c.aktivita] === 'NW' ? 'NW' : 'běh';
    (osobniKm[cilId(id) + '|' + akt] = osobniKm[cilId(id) + '|' + akt] || []).push({ v: vybeh, km: km });
    (vybehKm[vybeh + '|' + akt] = vybehKm[vybeh + '|' + akt] || []).push(km);
  });
  var odhadKm = function (id, vybeh, akt) {
    akt = akt === 'NW' ? 'NW' : 'běh';
    var o = (osobniKm[cilId(id) + '|' + akt] || []).slice().sort(function (a, b) { return b.v - a.v; }).slice(0, KM_OSOBNI_POSLEDNICH);
    if (o.length >= KM_MIN_ZADANI) return km1_(median_(o.map(function (x) { return x.km; })));
    var vk = vybehKm[vybeh + '|' + akt] || [];
    if (vk.length >= KM_MIN_ZADANI) return km1_(median_(vk));
    return kmVybehu(vybeh, akt);
  };

  var max = 0;
  u.data.forEach(function (r) { var m = String(r[c.id]).match(/^U(\d+)$/); if (m) max = Math.max(max, +m[1]); });

  var zmenUcasti = 0, novych = 0, pocty = {};
  u.data.forEach(function (r) {
    var vybeh = +r[c.vybeh], clenId = String(r[c.clen] || '').trim();
    if (!(vybeh > 0) || !clenId) return;
    var puvodni = r.join('\u0001');
    if (!r[c.id]) { r[c.id] = 'U' + pad_(++max, 5); novych++; }
    if (!r[c.zdroj]) r[c.zdroj] = 'admin';
    if (!r[c.aktivita]) r[c.aktivita] = (clenove[clenId] && clenove[clenId].aktivita) || 'běh';
    if (r[c.km] === '' || r[c.km] === null) { r[c.km_odhad] = true; }
    if (r[c.km_odhad] === true) { var k = odhadKm(clenId, vybeh, r[c.aktivita]); if (k !== '') r[c.km] = k; }
    if (r.join('\u0001') !== puvodni) zmenUcasti++;

    // počty: každý člověk na výběhu jednou (sloučené ID → cílové)
    var cil = cilId(clenId);
    var p = pocty[vybeh] || (pocty[vybeh] = { lide: {}, beh: 0, nw: 0, fBeh: 0, fNw: 0 });
    if (p.lide[cil]) return;
    p.lide[cil] = true;
    var fotograf = String(r[c.poznamka] || '').indexOf('Fotograf') === 0;   // není na fotce
    if (r[c.aktivita] === 'NW') { p.nw++; if (fotograf) p.fNw++; } else { p.beh++; if (fotograf) p.fBeh++; }
  });
  if (zmenUcasti) u.list.getRange(2, 1, u.data.length, SCHEMA.ucasti.sloupce.length).setValues(u.data);

  // Odhady ze společných fotek (Gemini, list Fotky) a „Počet ručně“ – sloupce až za vzorci Výběhů.
  var odhady = typeof odhadyZFotek_ === 'function' ? odhadyZFotek_() : {};
  var nZa = SCHEMA.vybehy.zaVzorci.length, zaOd = SCHEMA.vybehy.sloupce.length + SCHEMA.vybehy.vzorce.length + 1;
  var sZa = nv > 0 && lv.getMaxColumns() >= zaOd + nZa - 1;
  var za = sZa ? lv.getRange(2, zaOd, nv, nZa).getValues() : [], zmenaZa = false;
  // Hlavní fotka z Disku = THE fotka běžců (sloupec „Lidí na hlavní fotce (AI)“): má přednost před fotkami
  // běžců z webu, ty se pak nezohlední. Fotky se nikdy nesčítají – za skupinu se bere jedno číslo.
  za.forEach(function (z, i) {
    var cislo = +vData[i][cv.cislo], n = z[3];
    if (!(cislo > 0) || n === '' || n === null || isNaN(+n)) return;
    var x = odhady[cislo] || (odhady[cislo] = { beh: null, nw: null });
    x.beh = +n;
  });

  var zmenVybehu = 0, cisla = {};
  Object.keys(pocty).concat(Object.keys(odhady)).forEach(function (k) { cisla[k] = true; });
  Object.keys(cisla).forEach(function (k) {
    var v = vybehy[+k], p = pocty[k] || { beh: 0, nw: 0, fBeh: 0, fNw: 0 }, a = odhady[k] || { beh: null, nw: null };
    if (!v) return;   // výběh v listu chybí – doplní ho generátor výběhů
    if (sZa) {
      var z = za[v.i], ab = a.beh === null ? '' : a.beh, an = a.nw === null ? '' : a.nw;
      if (z[0] !== ab || z[1] !== an) { z[0] = ab; z[1] = an; zmenaZa = true; }
      if (z[2] === true) return;   // Počet ručně – nesahat
    }
    // Na fotce chybí fotograf → k odhadu ho přičíst. Zápisy jsou spodní hranice.
    var beh = Math.max(p.beh, a.beh === null ? 0 : a.beh + p.fBeh), nw = Math.max(p.nw, a.nw === null ? 0 : a.nw + p.fNw);
    var r = v.r, celkem = beh + nw, zmena = false;
    [[cv.pocet, celkem], [cv.pocet_beh, beh], [cv.pocet_nw, nw]].forEach(function (x) {
      if (x[1] > (+r[x[0]] || 0)) { r[x[0]] = x[1]; zmena = true; }
    });
    if (zmena) { lv.getRange(v.i + 2, 1, 1, SCHEMA.vybehy.sloupce.length).setValues([r]); zmenVybehu++; }
  });
  if (zmenaZa) lv.getRange(2, zaOd, nv, nZa).setValues(za);

  smazatMezipameti_();   // žebříček a přehled výběhů hned s novými čísly
  var los = typeof losovaniPoPrepoctu_ === 'function' ? losovaniPoPrepoctu_(new Date()) : '';   // list Losování + připomínka po konci kvartálu
  var zprava = 'Přepočet hotový. Účastí upraveno: ' + zmenUcasti + (novych ? ' (nová ID: ' + novych + ')' : '') +
    ', výběhů s novým počtem lidí: ' + zmenVybehu + '.' + (los ? ' ' + los : '');
  Logger.log(zprava);
  return zprava;
}

function prepocitatUcastiMenu() { oznamit_(prepocitatUcasti()); }

/** Nastaví automatický přepočet každý den ve 21 h a ve 2 h v noci (po půlnočním dodatečném zápisu). */
function zapnoutAutomatickyPrepocet() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'prepocitatUcasti') ScriptApp.deleteTrigger(t);
  });
  [21, 2].forEach(function (h) {
    ScriptApp.newTrigger('prepocitatUcasti').timeBased().atHour(h).everyDays(1).inTimezone('Europe/Prague').create();
  });
  oznamit_('Automatický přepočet zapnutý: každý den kolem 21:00 a 2:00. Ručně ho spustíš přes menu „Přepočítat účasti a počty“.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Kilometry'] = 'dccf86e2';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
