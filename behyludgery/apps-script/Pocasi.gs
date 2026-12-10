/**
 * #BehyLudgery – počasí k výběhům a odznak „Ani pes by nevyšel“.
 *
 * Večerní přepočet (Kilometry.gs → prepocitatUcasti) stáhne z Open-Meteo (zdarma, bez klíče)
 * počasí v Ludgeřovicích během výběhu (Nastavení pocasi_od – pocasi_do, výchozí 17:00–18:30)
 * a zapíše ho do listu Počasí:
 * - nejnižší teplotu, srážky (déšť i sníh v mm vody), kód počasí a ikonu pro web,
 * - „Nepřízeň (automaticky)“ = srážky ≥ pocasi_srazky_mm NEBO teplota < pocasi_teplota_pod,
 * - sloupec „Nepřízeň – trenér“ (ano / ne) skript nikdy nemění – ruční přepis má vždy přednost.
 *
 * Výběh do týdne se stáhne z předpovědního API (zdroj „předpověď“), starší z archivu (ERA5,
 * zdroj „archiv“). Předpověď se po týdnu sama nahradí archivem. Poprvé se stáhne celá historie
 * jedním dotazem.
 */

var POCASI_API_ARCHIV = 'https://archive-api.open-meteo.com/v1/archive';
var POCASI_API_PREDPOVED = 'https://api.open-meteo.com/v1/forecast';
var POCASI_DNU_PREDPOVED = 7;   // mladší výběhy z předpovědního API, starší z archivu

function stahnoutPocasiMenu() { oznamit_(aktualizovatPocasi_(new Date())); }

/** Nastavení pro počasí s výchozími hodnotami. */
function nastaveniPocasi_(nast) {
  var hodiny = function (t, vychozi) {
    var m = String(t || '').match(/^(\d{1,2}):(\d{2})$/);
    return m ? +m[1] + +m[2] / 60 : vychozi;
  };
  return {
    zapnuto: String(nast.pocasi_zapnuto || 'ano').toLowerCase() !== 'ne',
    od: hodiny(nast.pocasi_od, 17), do: hodiny(nast.pocasi_do, 18.5),
    srazky: num_(nast.pocasi_srazky_mm, 0.5), teplota: num_(nast.pocasi_teplota_pod, 0),
    sirka: num_(nast.pocasi_sirka, 49.89), delka: num_(nast.pocasi_delka, 18.24)
  };
}

/** Ikona podle kódu WMO (Open-Meteo). Za tmy místo slunce měsíc. */
function ikonaPocasi_(kod, den) {
  kod = +kod;
  if (kod >= 95) return '⛈️';
  if (kod >= 85 || (kod >= 71 && kod <= 77)) return '🌨️';
  if (kod >= 80 || (kod >= 61 && kod <= 67)) return '🌧️';
  if (kod >= 51 && kod <= 57) return '🌦️';
  if (kod === 45 || kod === 48) return '🌫️';
  if (kod === 3) return '☁️';
  if (kod === 2) return den ? '⛅' : '☁️';
  return den ? '☀️' : '🌙';
}

/** Je výběh nepříznivý podle hranic z Nastavení? */
function jeNepriznivy_(teplota, srazky, np) {
  return (srazky !== '' && +srazky >= np.srazky) || (teplota !== '' && +teplota < np.teplota);
}

/**
 * Z hodinových dat Open-Meteo vybere hodnoty pro jeden den.
 * Teplota a kód: hodiny od začátku do konce výběhu (17:00, 18:00).
 * Srážky jsou v Open-Meteo součet za předchozí hodinu → hodiny 18:00 a 19:00 (pokrývají 17:00–19:00).
 */
function pocasiZHodin_(h, den, np) {
  var idx = {};
  (h.time || []).forEach(function (t, i) { idx[t] = i; });
  var hod = function (x) { return den + 'T' + (x < 10 ? '0' : '') + x + ':00'; };
  var teploty = [], kody = [], srazky = 0, maSrazky = false, svetlo = null;
  for (var x = Math.floor(np.od); x <= Math.floor(np.do) && x < 24; x++) {
    var i = idx[hod(x)];
    if (i === undefined) continue;
    if (h.temperature_2m && h.temperature_2m[i] !== null && h.temperature_2m[i] !== undefined) teploty.push(+h.temperature_2m[i]);
    if (h.weather_code && h.weather_code[i] !== null && h.weather_code[i] !== undefined) kody.push(+h.weather_code[i]);
    if (svetlo === null && h.is_day && h.is_day[i] !== null && h.is_day[i] !== undefined) svetlo = !!+h.is_day[i];
  }
  for (var y = Math.floor(np.od) + 1; y <= Math.ceil(np.do) && y <= 23; y++) {
    var j = idx[hod(y)];
    if (j === undefined || !h.precipitation || h.precipitation[j] === null || h.precipitation[j] === undefined) continue;
    srazky += +h.precipitation[j]; maSrazky = true;
  }
  if (!teploty.length || !maSrazky) return null;   // data ještě nejsou (archiv má zpoždění)
  var kod = kody.length ? Math.max.apply(null, kody) : '';
  var t = Math.round(Math.min.apply(null, teploty) * 10) / 10, s = Math.round(srazky * 10) / 10;
  return { teplota: t, srazky: s, kod: kod, ikona: kod === '' ? '' : ikonaPocasi_(kod, svetlo), nepriznivy: jeNepriznivy_(t, s, np) };
}

function stahnoutOpenMeteo_(url, np, od, doDne) {
  var q = url + '?latitude=' + np.sirka + '&longitude=' + np.delka + '&start_date=' + od + '&end_date=' + doDne +
    '&hourly=temperature_2m,precipitation,weather_code,is_day&timezone=Europe%2FPrague';
  var r = UrlFetchApp.fetch(q, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Open-Meteo odpovědělo ' + r.getResponseCode() + ': ' + String(r.getContentText()).slice(0, 200));
  return JSON.parse(r.getContentText()).hourly || {};
}

/**
 * Doplní a zpřesní počasí v listu Počasí. Vrací text pro menu / log.
 * Stahuje jen to, co chybí nebo je zatím z předpovědi a je starší než týden.
 */
function aktualizovatPocasi_(ted) {
  ted = ted || new Date();
  var ss = SpreadsheetApp.getActiveSpreadsheet(), nast = nacistNastaveni(), np = nastaveniPocasi_(nast);
  if (!np.zapnuto) return 'Počasí je v Nastavení vypnuté (pocasi_zapnuto = ne).';
  var lp = ss.getSheetByName(SCHEMA.pocasi.nazev);
  if (!lp) return 'List Počasí chybí – spusť menu „Založit / opravit strukturu“.';
  var cp = sloupce_(SCHEMA.pocasi), sirka = SCHEMA.pocasi.sloupce.length, np2 = posledniRadek_(lp) - 1;
  var data = np2 > 0 ? lp.getRange(2, 1, np2, sirka).getValues() : [], radky = {};
  data.forEach(function (r) { if (+r[cp.cislo] > 0) radky[+r[cp.cislo]] = r; });

  // konané výběhy, které už skončily
  var lv = ss.getSheetByName(SCHEMA.vybehy.nazev), cv = sloupce_(SCHEMA.vybehy), nv = posledniRadek_(lv) - 1;
  var hm = Utilities.formatDate(ted, 'Europe/Prague', 'HH:mm');
  var dnes = denniIndex_(ted), hodinNyni = +hm.slice(0, 2) + +hm.slice(3) / 60;
  var archiv = [], predpoved = [];
  (nv > 0 ? lv.getRange(2, 1, nv, 3).getValues() : []).forEach(function (r) {
    var cislo = +r[cv.cislo];
    if (!(cislo > 0) || r[cv.stav] === 'zrušen') return;
    var datum = datumVybehu(cislo, nast), di = denniIndex_(datum), stari = dnes - di;
    if (stari < 0 || (stari === 0 && hodinNyni < np.do)) return;   // výběh ještě neskončil
    var r0 = radky[cislo];
    var hotovo = r0 && r0[cp.teplota] !== '' && r0[cp.teplota] !== null;
    if (hotovo && (String(r0[cp.zdroj]) !== 'předpověď' || stari < POCASI_DNU_PREDPOVED)) return;
    (stari < POCASI_DNU_PREDPOVED ? predpoved : archiv).push({ cislo: cislo, den: Utilities.formatDate(datum, 'Europe/Prague', 'yyyy-MM-dd'), datum: datum });
  });
  if (!archiv.length && !predpoved.length) return 'Počasí: vše aktuální.';

  var zapsano = 0, chybi = 0, nove = [];
  [[archiv, POCASI_API_ARCHIV, 'archiv'], [predpoved, POCASI_API_PREDPOVED, 'předpověď']].forEach(function (x) {
    var seznam = x[0];
    if (!seznam.length) return;
    var dny = seznam.map(function (v) { return v.den; }).sort();
    var h = stahnoutOpenMeteo_(x[1], np, dny[0], dny[dny.length - 1]);
    seznam.forEach(function (v) {
      var p = pocasiZHodin_(h, v.den, np);
      if (!p) { chybi++; return; }
      var r = radky[v.cislo];
      if (!r) { r = SCHEMA.pocasi.sloupce.map(function () { return ''; }); r[cp.cislo] = v.cislo; nove.push(r); radky[v.cislo] = r; }
      r[cp.datum] = v.datum; r[cp.teplota] = p.teplota; r[cp.srazky] = p.srazky; r[cp.kod] = p.kod;
      r[cp.ikona] = p.ikona; r[cp.auto] = p.nepriznivy; r[cp.zdroj] = x[2]; r[cp.stazeno] = ted;
      zapsano++;
    });
  });

  var vse = data.concat(nove).sort(function (a, b) { return (+a[cp.cislo] || 0) - (+b[cp.cislo] || 0); });
  if (zapsano && vse.length) lp.getRange(2, 1, vse.length, sirka).setValues(vse);
  if (zapsano) smazatMezipameti_();
  return 'Počasí: zapsáno ' + zapsano + ' výběhů' + (chybi ? ', ' + chybi + ' zatím bez dat (doplní se příště)' : '') + '.';
}

/** Počasí pro web a odznaky: číslo výběhu → {i: ikona, t: teplota, n: nepříznivý (s ručním přepisem)}. */
function nacistPocasi_() {
  var lp = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.pocasi.nazev);
  if (!lp) return {};
  var cp = sloupce_(SCHEMA.pocasi), n = posledniRadek_(lp) - 1, o = {};
  if (n > 0) lp.getRange(2, 1, n, SCHEMA.pocasi.sloupce.length).getValues().forEach(function (r) {
    var cislo = +r[cp.cislo];
    if (!(cislo > 0)) return;
    var rucne = String(r[cp.rucne] || '').trim().toLowerCase();
    var nep = rucne === 'ano' ? true : rucne === 'ne' ? false : r[cp.auto] === true;
    var t = r[cp.teplota] === '' || r[cp.teplota] === null ? null : Math.round(+r[cp.teplota]);
    o[cislo] = { i: String(r[cp.ikona] || ''), t: t, n: nep };
  });
  return o;
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Pocasi'] = '9127d92d';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
