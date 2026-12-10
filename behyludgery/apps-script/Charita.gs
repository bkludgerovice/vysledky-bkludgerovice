/**
 * #BehyLudgery – Kilometry pro dobrou věc (Fáze 13).
 *
 * Dárci (list Dárci) dají za každý kilometr ze středečních výběhů určitou částku.
 * Počítá se po pololetích (leden–červen, červenec–prosinec) od roku charita_od:
 * - jen konané středeční výběhy a jen km ze zapsaných účastí (list Účasti),
 *   lidé jen z fotky (počet bez jména) se nepočítají,
 * - u zapsaného bez zadaných km se počítá odhad, jen když charita_odhad = ano,
 * - každý dárce nejvýš do svého stropu za pololetí.
 * Peníze jdou od dárců přímo vybrané organizaci; aplikace jen počítá a ukazuje.
 *
 * Hlasování o příjemci: na posledních charita_hlas_stred středách pololetí, jen v okně zápisu,
 * jen kdo je dnes zapsaný (ověřená poloha, klíč člena, má-li ho) a má v pololetí aspoň
 * charita_hlas_min_ucasti účastí. Jeden hlas na člověka (nový přepíše starý).
 * Průběžné výsledky se nezveřejňují, jen po skončení hlasování. Kdo jak hlasoval, se nikdy neukazuje.
 *
 * POST {akce:'hlas', clen, volba, poloha, klicClena} – hlas (GET ?akce=hlas&…&test=1 jen zkouška)
 */

/** Pololetí, do kterého patří datum: {rok, p: 1|2, klic: '2027/1', nazev, odIdx, doIdx} (denní indexy). */
function pololeti_(datum) {
  var d = datum instanceof Date ? datum : new Date(datum);
  var ym = Utilities.formatDate(d, 'Europe/Prague', 'yyyy-MM'), rok = +ym.slice(0, 4), mes = +ym.slice(5, 7);
  return pololetiRok_(rok, mes <= 6 ? 1 : 2);
}

function pololetiRok_(rok, p) {
  var od = rok + (p === 1 ? '-01-01' : '-07-01'), dO = rok + (p === 1 ? '-06-30' : '-12-31');
  return { rok: rok, p: p, klic: rok + '/' + p, nazev: (p === 1 ? '1. pololetí ' : '2. pololetí ') + rok,
    odIdx: denniIndex_(od), doIdx: denniIndex_(dO) };
}

/** Čísla všech středečních výběhů v pololetí (podle kalendáře, i budoucí). */
function vybehyPololeti_(pol, nast) {
  var prvni = denniIndex_(nast.prvni_vybeh_datum || '2023-01-04'), c0 = +nast.prvni_vybeh_cislo || 1, o = [];
  var k = Math.max(0, Math.ceil((pol.odIdx - prvni) / 7));
  for (var i = prvni + k * 7; i <= pol.doIdx; i += 7) o.push(c0 + (i - prvni) / 7);
  return o;
}

function nastaveniCharity_(nast) {
  return {
    nazev: String(nast.charita_nazev || 'Kilometry pro dobrou věc').trim(),
    od: +nast.charita_od || 2027,
    odhad: String(nast.charita_odhad || 'ano').trim().toLowerCase() !== 'ne',
    minUcasti: Math.max(1, num_(nast.charita_hlas_min_ucasti, 5)),
    stred: Math.max(1, Math.round(num_(nast.charita_hlas_stred, 3))),
    moznosti: String(nast.charita_moznosti || '').split(';').map(function (x) { return x.trim(); }).filter(String)
  };
}

function nacistDarce_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.darci.nazev);
  if (!list) return [];
  var c = sloupce_(SCHEMA.darci), n = posledniRadek_(list) - 1;
  if (n < 1) return [];
  return list.getRange(2, 1, n, SCHEMA.darci.sloupce.length).getValues()
    .filter(function (r) { return String(r[c.jmeno]).trim() && r[c.aktivni] === true && num_(r[c.sazba], 0) > 0; })
    .map(function (r) {
      return { jmeno: String(r[c.jmeno]).trim(), sazba: num_(r[c.sazba], 0), strop: num_(r[c.strop], 0),
        pololeti: String(r[c.pololeti] || '').split(/[;,]/).map(function (x) { return x.replace(/\s/g, ''); }).filter(String),
        logo: /^https:\/\//.test(String(r[c.logo] || '').trim()) ? String(r[c.logo]).trim() : '', zverejnit: r[c.zverejnit] === true };
    });
}

/** Hlasovací středy pololetí (posledních N čísel výběhů). */
function hlasovaciVybehy_(pol, nast, nc) {
  var v = vybehyPololeti_(pol, nast);
  return v.slice(Math.max(0, v.length - nc.stred));
}

/** Km pololetí ze zapsaných účastí. d = nacistData_(). Vrací {km, graf: [[číslo, 'RRRR-MM-DD', km]], ucasti: {id: počet}}. */
function kmPololeti_(pol, d, nc) {
  var km = 0, graf = [], ucasti = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo], i = denniIndex_(v.datum);
    if (!v.konalSe || i < pol.odIdx || i > pol.doIdx) return;
    var k = 0;
    v.ucasti.forEach(function (x) {
      if (!verejny_(d.clenove[x.clen])) return;   // neschválený host se nepočítá
      ucasti[x.clen] = (ucasti[x.clen] || 0) + 1;
      if (x.odhad && !nc.odhad) return;
      k += x.km;
    });
    km += k;
    graf.push([cislo, Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM-dd'), km1_(k)]);
  });
  return { km: km1_(km), graf: graf, ucasti: ucasti };
}

/** Výsledek hlasování pololetí: [{volba, hlasu}] seřazené. */
function vysledekHlasovani_(pol) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.hlasy.nazev);
  if (!list) return [];
  var c = sloupce_(SCHEMA.hlasy), n = posledniRadek_(list) - 1, pocty = {};
  if (n > 0) list.getRange(2, 1, n, SCHEMA.hlasy.sloupce.length).getValues().forEach(function (r) {
    if (String(r[c.pololeti]) === pol.klic && String(r[c.volba]).trim()) pocty[String(r[c.volba]).trim()] = (pocty[String(r[c.volba]).trim()] || 0) + 1;
  });
  return Object.keys(pocty).map(function (k) { return { volba: k, hlasu: pocty[k] }; })
    .sort(function (a, b) { return b.hlasu - a.hlasu || a.volba.localeCompare(b.volba, 'cs'); });
}

/** Souhrn jednoho pololetí pro web. */
function souhrnPololeti_(pol, d, nc, darci, dnes) {
  var k = kmPololeti_(pol, d, nc), castka = 0, sazba = 0;
  var dd = darci.filter(function (x) { return !x.pololeti.length || x.pololeti.indexOf(pol.klic) >= 0; }).map(function (x) {
    var c = k.km * x.sazba; if (x.strop > 0) c = Math.min(c, x.strop);
    c = Math.round(c); castka += c; sazba += x.sazba;
    return { jmeno: x.zverejnit ? x.jmeno : 'Nejmenovaný dárce', logo: x.zverejnit ? x.logo : '', sazba: x.sazba, strop: x.strop || 0, castka: c };
  }).sort(function (a, b) { return b.sazba - a.sazba; });
  var hv = hlasovaciVybehy_(pol, d.nast, nc), od = datumVybehu(hv[0], d.nast), dO = datumVybehu(hv[hv.length - 1], d.nast);
  var konec = denniIndex_(dO);
  var hlas = { od: Utilities.formatDate(od, 'Europe/Prague', 'd. M. yyyy'), do: Utilities.formatDate(dO, 'Europe/Prague', 'd. M. yyyy'),
    vybehy: hv, minUcasti: nc.minUcasti, stav: dnes < denniIndex_(od) ? 'pred' : dnes <= konec ? 'probiha' : 'skonceno' };
  if (hlas.stav === 'skonceno') hlas.vysledek = vysledekHlasovani_(pol);
  return { klic: pol.klic, nazev: pol.nazev, km: k.km, castka: castka, sazba: Math.round(sazba * 100) / 100, darci: dd, graf: k.graf, hlasovani: hlas };
}

/**
 * Data pro kartu na webu, nebo null (není aktivní dárce). d = nacistData_(ted).
 * Před rokem charita_od ukazuje první pololetí (zatím 0 km).
 */
function spocitatCharitu_(d, ted) {
  var darci = nacistDarce_();
  if (!darci.length) return null;
  var nc = nastaveniCharity_(d.nast), dnes = denniIndex_(ted);
  var pol = pololeti_(ted);
  if (pol.rok < nc.od) pol = pololetiRok_(nc.od, 1);
  var o = { nazev: nc.nazev, od: nc.od, odhad: nc.odhad, ted: souhrnPololeti_(pol, d, nc, darci, dnes) };
  o.ted.zacina = Utilities.formatDate(datumVybehu(vybehyPololeti_(pol, d.nast)[0], d.nast), 'Europe/Prague', 'd. M. yyyy');
  if (pol.rok > nc.od || pol.p === 2) {   // minulé pololetí – výsledek a vybraná částka
    var pred = pol.p === 2 ? pololetiRok_(pol.rok, 1) : pololetiRok_(pol.rok - 1, 2);
    if (pred.rok >= nc.od) o.minule = souhrnPololeti_(pred, d, nc, darci, dnes);
  }
  if (nc.moznosti.length) o.moznosti = nc.moznosti;
  return o;
}

/** Pro stránku zápisu (stavZapisu_): je dnes hlasovací středa? {nazev, pololeti, moznosti, minUcasti} nebo null. */
function hlasovaniDnes_(vybeh, nast) {
  var nc = nastaveniCharity_(nast);
  if (!nc.moznosti.length || !vybeh) return null;
  var pol = pololeti_(datumVybehu(vybeh, nast));
  if (pol.rok < nc.od || hlasovaciVybehy_(pol, nast, nc).indexOf(vybeh) < 0) return null;
  if (!nacistDarce_().length) return null;
  return { nazev: nc.nazev, pololeti: pol.nazev, moznosti: nc.moznosti, minUcasti: nc.minUcasti };
}

/** POST {akce:'hlas', clen, volba, poloha, klicClena}. */
function hlasovat_(p, test) {
  var ted = test ? casZParametru_(p) : ted_();
  var stav = stavZapisu_(ted);
  var h = stav.hlasovani;
  if (!h) return { ok: false, kod: 'hlas_neni', zprava: 'Dnes se o příjemci nehlasuje.', test: test };
  if (!stav.otevreno) return { ok: false, kod: 'mimo_okno', zprava: 'Hlasovat jde jen během zápisu (' + stav.zapisOd + '–' + stav.zapisDo + ').', test: test };
  var volba = String(p.volba || '').trim();
  if (h.moznosti.indexOf(volba) < 0) return { ok: false, kod: 'volba', zprava: 'Vyber jednu z nabízených možností.', test: test };
  var clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.', test: test };
  var klic = overitKlicClena_(clen, p.klicClena);
  if (klic) return klic;
  if (!najitUcast_(stav.vybeh, clen.id)) return { ok: false, kod: 'nezapsan', zprava: 'Hlasovat může jen ten, kdo je dnes zapsaný. Nejdřív se zapiš.', test: test };
  var poloha = overitPolohu_(p.poloha, false, test);
  if (!poloha.ok) return poloha;

  var nast = nacistNastaveni(), nc = nastaveniCharity_(nast), pol = pololeti_(datumVybehu(stav.vybeh, nast));
  var d = nacistData_(ted), n = kmPololeti_(pol, d, nc).ucasti[clen.id] || 0;
  if (n < nc.minUcasti) {
    return { ok: false, kod: 'malo_ucasti', zprava: 'Hlasovat může, kdo má v pololetí aspoň ' + nc.minUcasti + ' účastí. Ty máš ' + n + '. Příště!', test: test };
  }
  var zprava = (test ? 'ZKOUŠKA – nic se neuložilo. ' : '') + 'Díky, ' + osloveni_(clen.jmeno) + '! Tvůj hlas pro „' + volba + '“ je uložený. Do konce hlasování ho můžeš změnit.';
  if (test) return { ok: true, test: true, zprava: zprava };

  var zamek = LockService.getScriptLock();
  zamek.waitLock(20000);
  try {
    var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.hlasy.nazev);
    var c = sloupce_(SCHEMA.hlasy), radky = posledniRadek_(list) - 1, radek = 0;
    if (radky > 0) list.getRange(2, 1, radky, SCHEMA.hlasy.sloupce.length).getValues().forEach(function (r, i) {
      if (String(r[c.pololeti]) === pol.klic && String(r[c.clen]) === clen.id) radek = i + 2;
    });
    var r = [];
    r[c.pololeti] = pol.klic; r[c.clen] = clen.id; r[c.volba] = volba; r[c.vybeh] = stav.vybeh; r[c.cas] = ted;
    var cil = radek || radky + 2;
    list.getRange(cil, c.pololeti + 1).setNumberFormat('@');   // „2027/1“ jinak tabulka vezme jako datum
    list.getRange(cil, 1, 1, r.length).setValues([r]);
  } finally {
    zamek.releaseLock();
  }
  return { ok: true, volba: volba, zprava: zprava };
}
