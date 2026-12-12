/**
 * #BehyLudgery – žebříčky a statistiky (Fáze 9).
 *
 * GET ?akce=zebricek – veřejná data pro stránku žebříčku (jen jména, účasti, km, série).
 * Výsledek je 10 minut v mezipaměti, aby stránka nečetla tabulku při každém otevření.
 *
 * Veřejně se zobrazují jen členové a schválení hosté (host_čeká až po schválení),
 * sloučená ID se započítají cílovému člověku. Nikdy žádné e-maily.
 */

var CACHE_ZEBRICEK = 'zebricek-v4';
var CACHE_ZEBRICEK_S = 600;

/** Načte vše potřebné jednou: výběhy, členy (se sloučením) a účasti. */
function nacistData_(ted) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), nast = nacistNastaveni();
  var dnes = denniIndex_(ted || new Date());

  var clenoveSeznam = nacistCleny_(), podleId = {};
  clenoveSeznam.forEach(function (c) { podleId[c.id] = c; });
  var cil = function (id) {   // sloučené ID → cílové
    var c = podleId[id], k = 0;
    while (c && c.stav === 'sloučen' && c.slouceno && podleId[c.slouceno] && k++ < 5) c = podleId[c.slouceno];
    return c;
  };

  var lv = ss.getSheetByName(SCHEMA.vybehy.nazev), cv = sloupce_(SCHEMA.vybehy), nv = posledniRadek_(lv) - 1;
  var vybehy = {}, sFotkou = vybehySeSchvalenouFotkou_();
  var pocasi = typeof nacistPocasi_ === 'function' ? nacistPocasi_() : {};
  (nv > 0 ? lv.getRange(2, 1, nv, SCHEMA.vybehy.sloupce.length).getValues() : []).forEach(function (r) {
    var cislo = +r[cv.cislo];
    if (!(cislo > 0)) return;
    var datum = datumVybehu(cislo, nast);
    if (denniIndex_(datum) > dnes) return;   // budoucí výběhy se nepočítají
    vybehy[cislo] = { cislo: cislo, datum: datum, rok: +Utilities.formatDate(datum, 'Europe/Prague', 'yyyy'),
      konalSe: r[cv.stav] !== 'zrušen', pocet: +r[cv.pocet] || 0, pocetBeh: r[cv.pocet_beh], pocetNw: +r[cv.pocet_nw] || 0,
      kmBeh: cisloNeboPrazdne_(r[cv.km_beh]), kmNw: cisloNeboPrazdne_(r[cv.km_nw]), foto: !!idSouboruZOdkazu_(r[cv.foto]) || !!sFotkou[cislo], ucasti: [],
      pocasi: pocasi[cislo] || null, nepriznivy: !!(pocasi[cislo] && pocasi[cislo].n) };
  });

  var u = nacistUcasti_(), c = u.c, videno = {};
  u.data.forEach(function (r) {
    var v = vybehy[+r[c.vybeh]], clen = cil(String(r[c.clen] || '').trim());
    if (!v || !clen) return;
    var klic = v.cislo + '|' + clen.id;
    if (videno[klic]) return;   // jedna účast na člověka a výběh
    videno[klic] = true;
    var km = cisloNeboPrazdne_(r[c.km]);
    v.ucasti.push({ clen: clen.id, aktivita: r[c.aktivita] === 'NW' ? 'NW' : 'běh', km: km === '' ? 0 : km,
      odhad: r[c.km_odhad] === true || km === '', zdroj: String(r[c.zdroj] || ''), fotograf: jeFotograf_(r[c.poznamka]) });
  });

  var cisla = Object.keys(vybehy).map(Number).sort(function (a, b) { return a - b; });
  return { nast: nast, vybehy: vybehy, cisla: cisla, clenove: podleId, cil: cil };
}

function verejny_(c) { return c && (c.stav === 'člen' || c.stav === 'host_schválen' || !c.stav); }
/** Veřejný a nechce být skrytý: jen takové jméno se ukazuje ostatním (žebříček, výběhy, parta). Body a losování se počítají i skrytým. */
function viditelny_(c) { return verejny_(c) && !c.skryt; }
function km1_(x) { return Math.round(x * 10) / 10; }

/** Klubové km výběhu: km pojmenovaných + odhad za nepojmenované podle počtu z fotky.
 *  Nepojmenovaní dostanou medián skutečných km z toho výběhu (zadali-li je aspoň 3), jinak trasu / Nastavení. */
function kmVybehuKlub_(v, nast) {
  var nb = 0, nn = 0, kb = 0, kn = 0, skB = [], skN = [];
  v.ucasti.forEach(function (x) {
    if (x.aktivita === 'NW') { nn++; kn += x.km; if (!x.odhad && x.km > 0) skN.push(x.km); }
    else { nb++; kb += x.km; if (!x.odhad && x.km > 0) skB.push(x.km); }
  });
  // počty z tabulky, ale nikdy méně než pojmenovaných; zbytek do počtu celkem = běh
  var pn = Math.max(v.pocetNw, nn);
  var pb = Math.max(v.pocetBeh !== '' && v.pocetBeh !== null ? +v.pocetBeh || 0 : 0, nb, v.pocet - pn);
  var kmB = v.kmBeh !== '' ? v.kmBeh : +nast.km_beh_vychozi || 0, kmN = v.kmNw !== '' ? v.kmNw : +nast.km_nw_vychozi || 0;
  if (skB.length >= 3) kmB = median_(skB);
  if (skN.length >= 3) kmN = median_(skN);
  return { km: kb + Math.max(0, pb - nb) * kmB + kn + Math.max(0, pn - nn) * kmN, lidi: Math.max(v.pocet, nb + nn) };
}

/** Série po sobě jdoucích konaných výběhů (zrušený výběh sérii nepřeruší). */
function spocitatSerie_(d) {
  var serie = {};   // id → { ted, max, roky: {rok: max} }
  var predchozi = {};   // id → pořadí posledního konaného výběhu, kde byl
  var poradi = 0;
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe) return;
    poradi++;
    v.ucasti.forEach(function (x) {
      var s = serie[x.clen] || (serie[x.clen] = { ted: 0, max: 0, roky: {}, rokTed: 0, rok: 0 });
      s.ted = predchozi[x.clen] === poradi - 1 ? s.ted + 1 : 1;
      s.rokTed = predchozi[x.clen] === poradi - 1 && s.rok === v.rok ? s.rokTed + 1 : 1;
      s.rok = v.rok;
      s.max = Math.max(s.max, s.ted);
      s.roky[v.rok] = Math.max(s.roky[v.rok] || 0, s.rokTed);
      predchozi[x.clen] = poradi;
    });
  });
  // aktuální série platí jen tehdy, když člověk byl i na posledním konaném výběhu
  Object.keys(serie).forEach(function (id) { if (predchozi[id] !== poradi) serie[id].ted = 0; });
  return serie;
}

/** GET ?akce=zebricek */
function zebricek_(ted) {
  var cache = CacheService.getScriptCache(), ulozeno = cache.get(CACHE_ZEBRICEK);
  if (ulozeno && !ted) return JSON.parse(ulozeno);
  var o = spocitatZebricek_(ted || new Date());
  try { cache.put(CACHE_ZEBRICEK, JSON.stringify(o), CACHE_ZEBRICEK_S); } catch (e) { Logger.log('Žebříček se nevešel do mezipaměti: ' + e.message); }
  return o;
}

function spocitatZebricek_(ted) {
  var d = nacistData_(ted), nast = d.nast, serie = spocitatSerie_(d), hod = hodnoceni_(d);
  var lide = {}, klub = { roky: {}, celkem: { vybehu: 0, ucasti: 0, km: 0, lidi: 0 } }, prubeh = [], vsichniLide = {};

  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe) return;
    var k = kmVybehuKlub_(v, nast), rok = klub.roky[v.rok] || (klub.roky[v.rok] = { vybehu: 0, ucasti: 0, km: 0, lidi: {}, rekord: null, novacku: 0, drsna: null });
    rok.vybehu++; rok.ucasti += k.lidi; rok.km += k.km;
    klub.celkem.vybehu++; klub.celkem.ucasti += k.lidi; klub.celkem.km += k.km;
    var zaznam = { cislo: cislo, datum: Utilities.formatDate(v.datum, 'Europe/Prague', 'd. M. yyyy'), pocet: k.lidi };
    if (!rok.rekord || k.lidi > rok.rekord.pocet) rok.rekord = zaznam;
    if (!klub.celkem.rekord || k.lidi > klub.celkem.rekord.pocet) klub.celkem.rekord = zaznam;
    if (v.pocasi && horsiPocasi_(v.pocasi, rok.drsna && rok.drsna.p)) rok.drsna = { p: v.pocasi, cislo: cislo, datum: Utilities.formatDate(v.datum, 'Europe/Prague', 'd. M.'), pocet: k.lidi };
    prubeh.push([cislo, Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM-dd'), k.lidi, km1_(k.km), v.ucasti.length]);

    v.ucasti.forEach(function (x) {
      var c = d.clenove[x.clen];
      if (!verejny_(c)) return;
      if (!vsichniLide[x.clen]) rok.novacku++;   // první účast vůbec = nováček toho roku
      rok.lidi[x.clen] = true; vsichniLide[x.clen] = true;
      if (c.skryt) return;   // skrytý: v klubových číslech ano, v žebříčku ne
      var l = lide[x.clen] || (lide[x.clen] = { id: x.clen, j: c.jmeno, r: {} });
      if (c.avatar) l.a = c.avatar;
      var r = l.r[v.rok] || (l.r[v.rok] = { b: [0, 0, 0], w: [0, 0, 0] });
      var a = x.aktivita === 'NW' ? r.w : r.b;
      a[0]++; a[1] += x.km; if (x.odhad) a[2] += x.km;
    });
  });

  Object.keys(klub.roky).forEach(function (r) {
    var x = klub.roky[r]; x.km = Math.round(x.km); x.lidi = Object.keys(x.lidi).length;
    if (x.drsna) x.drsna = { cislo: x.drsna.cislo, datum: x.drsna.datum, pocet: x.drsna.pocet, pocasi: pocasiProWeb_(x.drsna.p) };
  });
  klub.celkem.km = Math.round(klub.celkem.km); klub.celkem.lidi = Object.keys(vsichniLide).length;

  var seznam = Object.keys(lide).map(function (id) {
    var l = lide[id], s = serie[id] || { ted: 0, max: 0, roky: {} };
    Object.keys(l.r).forEach(function (rok) {
      ['b', 'w'].forEach(function (k) { l.r[rok][k][1] = km1_(l.r[rok][k][1]); l.r[rok][k][2] = km1_(l.r[rok][k][2]); });
      l.r[rok].s = s.roky[rok] || 0;
    });
    l.s = s.ted; l.sMax = s.max;
    var h = hod.lide[id];
    if (h) {
      l.b = h.body; l.u = h.uroven; l.o = h.odznaky.map(function (x) { return x.kod; });
      Object.keys(l.r).forEach(function (rok) { l.r[rok].p = h.roky[rok] || 0; });
    }
    return l;
  }).sort(function (a, b) { return a.j.localeCompare(b.j, 'cs'); });

  var kvartal = stavLosovani_(d, ted);
  if (kvartal && kvartal.stav) {   // u lidí: q = účasti v kvartálu, qb = body v kvartálu, ql = lístky v osudí
    seznam.forEach(function (l) {
      var x = kvartal.stav[l.id]; if (!x) return;
      if (x.n) l.q = x.n;
      if (x.b) l.qb = x.b;
      if (x.l) l.ql = x.l;
    });
  }
  if (kvartal) delete kvartal.stav;
  var odmeny = {};
  ['kral_ucasti', 'kral_km', 'nejdelsi_serie', 'objev_sezony'].forEach(function (k) { if (nast[k]) odmeny[k] = nast[k]; });
  return {
    ok: true,
    aktualizovano: Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm'),
    rok: +Utilities.formatDate(ted, 'Europe/Prague', 'yyyy'),
    pristiStreda: pristiStreda_(ted, nast),
    lide: seznam,
    klub: klub,
    prubeh: prubeh,   // [číslo, datum, lidí, km klubu, pojmenovaných]
    vyzva: nast.klubova_vyzva_km ? { nazev: nast.klubova_vyzva_nazev || 'Klubová výzva', km: +String(nast.klubova_vyzva_km).replace(/\s/g, '') || 0 } : null,
    cesta: nastaveniCesty_(nast),
    losovaniMin: kvartal ? kvartal.min : 0,
    kvartal: kvartal,   // aktuální kvartální losování: {k, nazev, mesice, min, minBody, n, ceny} nebo {min, minBody, pristi, ceny}; stav lidí v kvartálu je u nich jako q/qb/ql
    losovani: vylosovani_(d),
    partneri: nast.partneri_odkaz || '',
    odznaky: katalogOdznaku_(hod.odznaky),
    urovne: hod.urovne,
    odmeny: odmeny,
    pravidla: hod.pravidla
  };
}

/** Osobní doplněk pro kartu na stránce zápisu: série a s kým nejčastěji. */
function osobniStatistika_(clenId, ted, d) {
  d = d || nacistData_(ted);
  var serie = spocitatSerie_(d)[clenId] || { ted: 0, max: 0 }, s = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.ucasti.some(function (x) { return x.clen === clenId; })) return;
    v.ucasti.forEach(function (x) { if (x.clen !== clenId && viditelny_(d.clenove[x.clen])) s[x.clen] = (s[x.clen] || 0) + 1; });
  });
  var parta = Object.keys(s).sort(function (a, b) { return s[b] - s[a] || d.clenove[a].jmeno.localeCompare(d.clenove[b].jmeno, 'cs'); })
    .slice(0, 3).map(function (id) { return { id: id, jmeno: d.clenove[id].jmeno, avatar: d.clenove[id].avatar || '', spolu: s[id] }; });
  return { serie: serie.ted, nejdelsi: serie.max, parta: parta };
}

/** Virtuální cesta: která trasa (soubor cesta-<id>.json na webu) a od které sezóny. */
function nastaveniCesty_(nast) {
  var id = nast.klubova_cesta === undefined ? 'maratony' : String(nast.klubova_cesta).trim().toLowerCase();
  if (!/^[a-z0-9-]{1,30}$/.test(id)) return null;
  return { id: id, od: +nast.klubova_cesta_od || 2027 };
}

/** GET ?akce=cesta – jen km klubu v sezóně pro mapu na stránce zápisu (z mezipaměti žebříčku). */
function cesta_(ted) {
  var z = zebricek_(ted), c = z.cesta;
  if (!c) return { ok: true, cesta: null };
  var r = z.klub.roky[z.rok] || { km: 0, vybehu: 0 };
  return { ok: true, cesta: c, rok: z.rok, km: z.rok >= c.od ? r.km : 0, vybehu: z.rok >= c.od ? r.vybehu : 0 };
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Statistiky'] = 'f034cb69';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
