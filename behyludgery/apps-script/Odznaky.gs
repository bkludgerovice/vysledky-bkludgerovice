/**
 * #BehyLudgery – body, úrovně a odznaky (Fáze 10).
 *
 * Vše se počítá z Účastí podle pravidel v listech Nastavení (Body, Úrovně) a Odznaky.
 * Nic se neukládá – odznak „získaný“ = splněné pravidlo; u každého víme, na kterém
 * výběhu přišel (pro oslavu „Dnes jsi získal/a…“).
 */

function nacistOdznaky_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.odznaky.nazev);
  var c = sloupce_(SCHEMA.odznaky), n = posledniRadek_(list) - 1;
  if (n < 1) return [];
  return list.getRange(2, 1, n, SCHEMA.odznaky.sloupce.length).getValues()
    .filter(function (r) { return r[c.kod] && r[c.aktivni] !== false; })
    .map(function (r) {
      return { kod: String(r[c.kod]).trim(), nazev: String(r[c.nazev]), typ: String(r[c.typ]), aktivita: String(r[c.aktivita] || 'celkem'),
        hodnota: cisloNeboPrazdne_(r[c.hodnota]), body: +r[c.body] || 0, ikona: String(r[c.ikona] || '🏅'), popis: String(r[c.popis] || '') };
    });
}

/** Úrovně ze sekce „Úrovně“ v Nastavení: [{nazev, body}] vzestupně. */
function nacistUrovne_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.nastaveni.nazev);
  var n = posledniRadek_(list) - 1, o = [];
  if (n > 0) list.getRange(2, 1, n, 3).getValues().forEach(function (r) {
    if (String(r[0]).trim() === 'Úrovně' && r[1] !== '' && !isNaN(+r[2])) o.push({ nazev: String(r[1]).trim(), body: +r[2] });
  });
  if (!o.length) o.push({ nazev: 'Nováček', body: 0 });
  return o.sort(function (a, b) { return a.body - b.body; });
}

function urovenPodleBodu_(urovne, body) {
  var u = urovne[0], dalsi = null;
  urovne.forEach(function (x, i) { if (body >= x.body) { u = x; dalsi = urovne[i + 1] || null; } });
  if (body < urovne[0].body) dalsi = urovne[0];
  return { nazev: u.nazev, od: u.body, dalsi: dalsi };
}

/**
 * Hlavní výpočet pro všechny: body (celkem i po letech), úroveň, odznaky (s výběhem, kdy přišly)
 * a průběh k dalším odznakům. d = nacistData_().
 */
function spocitatHodnoceni_(d) {
  var nast = d.nast, odznaky = nacistOdznaky_(), urovne = nacistUrovne_();
  var B = { ucast: num_(nast.body_ucast, 10), km: num_(nast.body_km, 1), serieOd: num_(nast.body_serie_od, 4),
    serieBonus: num_(nast.body_serie_bonus, 5), parta: num_(nast.body_parta, 20), partaPrvni: num_(nast.body_parta_prvni, 5) };

  // konané výběhy po měsících (pro „Celý měsíc“) – jen uzavřené měsíce
  var dnesMesic = Utilities.formatDate(new Date(), 'Europe/Prague', 'yyyy-MM'), mesice = {};
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo]; if (!v.konalSe) return;
    var m = Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM');
    (mesice[m] = mesice[m] || []).push(cislo);
  });

  var stav = {}, poradi = 0, posledniPoradi = {};
  var st = function (id) {
    return stav[id] || (stav[id] = { n: { 'běh': 0, NW: 0 }, km: { 'běh': 0, NW: 0 }, serie: 0, serieMax: 0, lide: {}, zimy: {},
      mesice: {}, fotka: 0, pes: 0, posledniCislo: 0, navrat: 0, jubilejni: 0, body: 0, roky: {}, kvartaly: {}, ziskane: {}, prvni: 0, treti: 0 });
  };
  // Body jdou do sezóny i do kvartálu podle data výběhu, kdy nárok vznikl (pro kvartální losování přes body).
  var kvCisla = {};
  var pridatBody = function (s, cislo, b) {
    var v = d.vybehy[cislo], kv = kvCisla[cislo] || (kvCisla[cislo] = kvartalProDatum_(v.datum).klic);
    s.body += b; s.roky[v.rok] = (s.roky[v.rok] || 0) + b; s.kvartaly[kv] = (s.kvartaly[kv] || 0) + b;
  };

  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe) return;
    poradi++;
    var mes = Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM'), mm = +mes.slice(5);
    var zima = mm === 12 ? v.rok : mm <= 2 ? v.rok - 1 : null;
    var pritomni = v.ucasti.filter(function (x) { return verejny_(d.clenove[x.clen]); });
    pritomni.forEach(function (x) {
      var s = st(x.clen);
      if (!s.prvni) s.prvni = cislo;
      if (s.posledniCislo && cislo - s.posledniCislo > 8) s.navrat = s.navrat || cislo;
      s.serie = posledniPoradi[x.clen] === poradi - 1 ? s.serie + 1 : 1;
      s.serieMax = Math.max(s.serieMax, s.serie);
      posledniPoradi[x.clen] = poradi;
      s.n[x.aktivita]++; s.km[x.aktivita] += x.km;
      if (!s.treti && s.n['běh'] + s.n.NW === 3) s.treti = cislo;
      pritomni.forEach(function (y) { if (y.clen !== x.clen) s.lide[y.clen] = true; });
      if (zima !== null) s.zimy[zima] = (s.zimy[zima] || 0) + 1;
      (s.mesice[mes] = s.mesice[mes] || {})[cislo] = true;
      if (x.zdroj === 'fotka') s.fotka++;
      if (v.nepriznivy) s.pes++;
      s.posledniCislo = cislo;
      pridatBody(s, cislo, B.ucast + x.km * B.km + (s.serie >= B.serieOd ? B.serieBonus : 0));

      // odznaky – zapíše se první výběh, kdy pravidlo začalo platit
      odznaky.forEach(function (o) {
        if (s.ziskane[o.kod]) return;
        var h = +o.hodnota || 0, ok = false;
        if (o.typ === 'účasti') ok = (o.aktivita === 'celkem' ? s.n['běh'] + s.n.NW : s.n[o.aktivita] || 0) >= h;
        else if (o.typ === 'km') ok = (o.aktivita === 'celkem' ? s.km['běh'] + s.km.NW : s.km[o.aktivita] || 0) >= h;
        else if (o.typ === 'série') ok = s.serie >= h;
        else if (o.kod === 'prvni') ok = true;
        else if (o.kod === 'zimni') ok = zima !== null && s.zimy[zima] >= (h || 8);
        else if (o.kod === 'jubilejni') ok = cislo % (h || 50) === 0;
        else if (o.kod === 'partak') ok = Object.keys(s.lide).length >= (h || 25);
        else if (o.kod === 'obojzivelnik') ok = s.n['běh'] >= (h || 5) && s.n.NW >= (h || 5);
        else if (o.kod === 'pametnik') ok = s.fotka >= (h || 10);
        else if (o.kod === 'navrat') ok = s.navrat === cislo;
        else if (/^pes-\d+$/.test(o.kod)) ok = v.nepriznivy && s.pes >= (h || 1);   // Ani pes by nevyšel (bronz/stříbro/zlato)
        else if (o.kod === 'cely-mesic') {
          var vsechny = mesice[mes] || [];
          ok = mes < dnesMesic && vsechny.length >= 4 && vsechny[vsechny.length - 1] === cislo &&
            vsechny.every(function (c2) { return s.mesice[mes][c2]; });
        }
        if (ok) { s.ziskane[o.kod] = cislo; pridatBody(s, cislo, o.body); }
      });
    });
  });

  // Přiveď parťáka + Fotograf (mimo průběh výběhů)
  var pozvani = nacistPozvane_(), fotky = nacistAutoryFotek_();
  Object.keys(pozvani).forEach(function (kdo) {
    var cil = d.cil(kdo); if (!cil) return;
    var s = stav[cil.id]; if (!s) return;
    pozvani[kdo].forEach(function (novy) {
      var t = stav[(d.cil(novy) || {}).id];
      if (!t) return;
      pridatBody(s, t.prvni, B.partaPrvni);   // hned po první účasti přivedeného
      if (t.treti) {
        pridatBody(s, t.treti, B.parta);      // a víc, až má 3 účasti (body do sezóny té 3. účasti)
        var o = odznaky.filter(function (x) { return x.kod === 'privedl'; })[0];
        if (o && !s.ziskane.privedl) { s.ziskane.privedl = s.posledniCislo; pridatBody(s, s.posledniCislo, o.body); }
      }
    });
  });
  Object.keys(fotky).forEach(function (autor) {
    var cil = d.cil(autor), s = cil && stav[cil.id];
    var o = odznaky.filter(function (x) { return x.kod === 'fotograf'; })[0];
    if (s && o && !s.ziskane.fotograf && fotky[autor] >= (+o.hodnota || 1)) { s.ziskane.fotograf = s.posledniCislo; pridatBody(s, s.posledniCislo, o.body); }
  });

  var vysledek = {};
  Object.keys(stav).forEach(function (id) {
    var s = stav[id], body = Math.round(s.body), u = urovenPodleBodu_(urovne, body);
    var roky = {}; Object.keys(s.roky).forEach(function (r) { roky[r] = Math.round(s.roky[r]); });
    var kvartaly = {}; Object.keys(s.kvartaly).forEach(function (k) { kvartaly[k] = Math.round(s.kvartaly[k]); });
    // nejbližší další odznaky (počet / km / série) – motivace „ještě 3 účasti“
    var blizko = odznaky.filter(function (o) { return !s.ziskane[o.kod] && (o.typ === 'účasti' || o.typ === 'km' || o.typ === 'série' || /^pes-\d+$/.test(o.kod)); })
      .map(function (o) {
        var ma = /^pes-\d+$/.test(o.kod) ? s.pes : o.typ === 'série' ? s.serie : o.typ === 'km' ? (o.aktivita === 'celkem' ? s.km['běh'] + s.km.NW : s.km[o.aktivita] || 0)
          : (o.aktivita === 'celkem' ? s.n['běh'] + s.n.NW : s.n[o.aktivita] || 0);
        return { kod: o.kod, ma: Math.round(ma * 10) / 10, cil: +o.hodnota || 0 };
      })
      .filter(function (x) { return x.cil > 0 && x.ma > 0; })
      .sort(function (a, b) { return (b.ma / b.cil) - (a.ma / a.cil); }).slice(0, 3);
    vysledek[id] = { body: body, roky: roky, kvartaly: kvartaly, uroven: u.nazev, urovenOd: u.od, dalsi: u.dalsi,
      odznaky: Object.keys(s.ziskane).map(function (k) { return { kod: k, cislo: s.ziskane[k] }; }).sort(function (a, b) { return a.cislo - b.cislo; }),
      blizko: blizko };
  });
  return { lide: vysledek, odznaky: odznaky, urovne: urovne, pravidla: B };
}

function num_(v, vychozi) { var x = +String(v === undefined ? '' : v).replace(',', '.'); return v === '' || v === undefined || isNaN(x) ? vychozi : x; }

function nacistPozvane_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1, o = {};
  if (n > 0) list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues().forEach(function (r) {
    var kdo = String(r[c.pozval] || '').trim();
    if (kdo && r[c.id]) (o[kdo] = o[kdo] || []).push(String(r[c.id]));
  });
  return o;
}

function nacistAutoryFotek_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.fotky.nazev);
  if (!list) return {};
  var c = sloupce_(SCHEMA.fotky), n = posledniRadek_(list) - 1, o = {};
  if (n > 0) list.getRange(2, 1, n, SCHEMA.fotky.sloupce.length).getValues().forEach(function (r) {
    var a = String(r[c.autor] || '').trim();
    if (a && a !== 'admin' && r[c.stav] === 'schváleno') o[a] = (o[a] || 0) + 1;
  });
  return o;
}

/** Katalog odznaků pro web: kód → [název, ikona, popis, bonus bodů, hodnota]. */
function katalogOdznaku_(odznaky) {
  var k = {};
  odznaky.forEach(function (o) { k[o.kod] = [o.nazev, o.ikona, o.popis, o.body, o.hodnota]; });
  return k;
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Odznaky'] = '331c5ae6';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
