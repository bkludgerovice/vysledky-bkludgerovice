/**
 * #BehyLudgery – profil, avatar, fotky výběhů a „Najdi se na fotce“ (Fáze 11, 12, 12a).
 *
 * GET  ?akce=profil&clen=M001   – veřejný profil (jméno, avatar, úroveň, odznaky, účasti). Nikdy kontakty.
 * GET  ?akce=vybehy             – přehled konaných výběhů pro galerii (počet z fotky, kolik je pojmenovaných)
 * GET  ?akce=vybeh&cislo=150    – kdo na výběhu byl (jen veřejná jména)
 * GET  ?akce=nahled&cislo=150   – zmenšená fotka výběhu (base64). Drive zůstává soukromý.
 * POST {akce:'avatar', clen, avatar}             – klubový avatar (a01–a16) nebo '' = iniciály
 * POST {akce:'bylJsem', clen, cislo, aktivita}   – doplnění historické účasti podle fotky
 * POST {akce:'nebylJsem', clen, cislo}           – zrušení vlastního doplnění (jen zdroj „fotka“)
 *
 * Režim trenéra (klíč z menu, platí do zrušení):
 * GET  ?akce=trener&klic=…                              – ověření klíče
 * POST {akce:'trenerPridat', klic, cislo, clen, aktivita} – připíše kohokoli (zdroj „admin“, bez limitu fotky)
 * POST {akce:'trenerOdebrat', klic, cislo, clen}          – odebere účast (ne QR)
 */

var AVATAR_PLATNY = /^a(0[1-9]|1[0-9]|2[0-8])$/;   // a01–a16 + znamení zvěrokruhu a17–a28
var CACHE_VYBEHY = 'vybehy-v2';
var NAHLED_SIRKA = 1200;
var NAHLED_CACHE_S = 21600;   // 6 h
var NAHLED_KUS = 90000;       // mezipaměť bere max. 100 kB na klíč

/** Počasí výběhu pro web (viz Pocasi.gs): [ikona, teplota °C nebo null, nepříznivý 1/0], nebo 0. */
function pocasiProWeb_(p) { return p ? [p.i, p.t, p.n ? 1 : 0] : 0; }

function datumText_(d) { return Utilities.formatDate(d, 'Europe/Prague', 'd. M. yyyy'); }

/* ---------- profil ---------- */

function profil_(clenId, ted) {
  var d = nacistData_(ted), clen = d.cil(String(clenId || '').trim());
  if (!clen || !verejny_(clen)) return { ok: false, kod: 'neznamy_clen', zprava: 'Tenhle profil neexistuje.' };
  var hod = hodnoceni_(d), h = hod.lide[clen.id], kat = katalogOdznaku_(hod.odznaky);
  var o = osobniStatistika_(clen.id, ted, d), rok = +Utilities.formatDate(ted, 'Europe/Prague', 'yyyy');
  var popsat = function (x) { var k = kat[x.kod] || [x.kod, '🏅', '']; return { kod: x.kod, nazev: k[0], ikona: k[1], popis: k[2], cislo: x.cislo }; };

  var ucasti = [], roky = {}, celkem = { n: 0, km: 0, kmOdhad: 0 };
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    v.ucasti.forEach(function (x) {
      if (x.clen !== clen.id) return;
      var r = roky[v.rok] || (roky[v.rok] = { n: 0, km: 0, kmOdhad: 0 });
      r.n++; r.km += x.km; celkem.n++; celkem.km += x.km;
      if (x.odhad) { r.kmOdhad += x.km; celkem.kmOdhad += x.km; }
      ucasti.push({ cislo: cislo, datum: datumText_(v.datum), aktivita: x.aktivita, km: km1_(x.km), odhad: x.odhad,
        zdroj: x.zdroj, foto: v.foto, lidi: Math.max(v.pocet, v.ucasti.length), pocasi: pocasiProWeb_(v.pocasi) });
    });
  });
  Object.keys(roky).forEach(function (r) { roky[r].km = km1_(roky[r].km); roky[r].kmOdhad = km1_(roky[r].kmOdhad); });
  celkem.km = km1_(celkem.km); celkem.kmOdhad = km1_(celkem.kmOdhad);
  ucasti.reverse();

  return {
    ok: true,
    clen: { id: clen.id, jmeno: clen.jmeno, avatar: clen.avatar || '', rod: rod_(clen.jmeno), osloveni: osloveni_(clen.jmeno) },
    rok: rok, roky: roky, celkem: celkem, serie: o.serie, nejdelsi: o.nejdelsi, parta: o.parta,
    prvni: ucasti.length ? ucasti[ucasti.length - 1] : null,
    body: h ? h.body : 0, letos: h ? h.roky[rok] || 0 : 0, uroven: h ? h.uroven : '', urovenOd: h ? h.urovenOd : 0, dalsi: h ? h.dalsi : null,
    odznaky: h ? h.odznaky.map(popsat).reverse() : [],
    blizko: h ? h.blizko.map(function (x) { var p = popsat(x); p.ma = x.ma; p.cil = x.cil; return p; }) : [],
    ucasti: ucasti,
    shrnuti: shrnutiClena_(clen.id, d, h, popsat, ted),
    losovani: losovaniProClena_(clen.id, d, ted)   // kartička „Losování X. čtvrtletí“ (web ji ukáže jen tomu, komu profil patří)
  };
}

/* ---------- roční a měsíční shrnutí („Můj rok na #BehyLudgery“) ---------- */

/** Rok a měsíc („2026-12“) příští středy po dnešku – podle ní se pozná, které období už skončilo. */
function pristiStreda_(ted, nast) {
  var prvni = denniIndex_(nast.prvni_vybeh_datum || '2023-01-04'), dnes = denniIndex_(ted || new Date());
  var cislo = (+nast.prvni_vybeh_cislo || 1) + Math.floor((dnes - prvni) / 7) + 1;
  return Utilities.formatDate(datumVybehu(cislo, nast), 'Europe/Prague', 'yyyy-MM-dd');
}

/** Je počasí a horší než b? Nejdřív „Ani pes by nevyšel“, pak nižší teplota. */
function horsiPocasi_(a, b) {
  if (!a || !a.i) return false;
  if (!b) return true;
  if (!!a.n !== !!b.n) return !!a.n;
  var ta = a.t === null || a.t === undefined ? 99 : a.t, tb = b.t === null || b.t === undefined ? 99 : b.t;
  return ta < tb;
}

/**
 * Shrnutí člena po letech a měsících: účasti, z kolika konaných střed, km, nejdelší série v období,
 * nejdrsnější středa, s kým nejčastěji (jen křestní jména viditelných lidí) a odznaky získané v období.
 * hotovo = v období už žádná středa nezbývá (jinak web ukáže „zatím“).
 */
function shrnutiClena_(clenId, d, h, popsat, ted) {
  var obdobi = {}, dalsi = pristiStreda_(ted, d.nast);
  var nove = function () { return { n: 0, z: 0, km: 0, kmOdhad: 0, serie: 0, s: 0, byl: false, drsna: null, spolu: {} }; };
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe) return;   // zrušená středa se nepočítá a sérii nepřeruší
    var mes = Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM'), x = null;
    v.ucasti.forEach(function (u) { if (u.clen === clenId) x = u; });
    [String(v.rok), mes].forEach(function (k) {
      var p = obdobi[k] || (obdobi[k] = nove());
      p.z++;
      if (!x) { p.byl = false; return; }
      p.n++; p.km += x.km; if (x.odhad) p.kmOdhad += x.km;
      p.s = p.byl ? p.s + 1 : 1; p.serie = Math.max(p.serie, p.s); p.byl = true;
      if (v.pocasi && horsiPocasi_(v.pocasi, p.drsna && p.drsna.p)) p.drsna = { p: v.pocasi, cislo: cislo, datum: Utilities.formatDate(v.datum, 'Europe/Prague', 'd. M.') };
      v.ucasti.forEach(function (u) {
        var c = d.clenove[u.clen];
        if (u.clen === clenId || !viditelny_(c)) return;
        var j = String(c.jmeno || '').trim().split(/\s+/)[0];
        if (j) p.spolu[j] = (p.spolu[j] || 0) + 1;
      });
    });
  });
  var odznaky = {};
  (h ? h.odznaky : []).forEach(function (o) {
    var v = d.vybehy[o.cislo]; if (!v) return;
    var p = popsat(o), z = { kod: p.kod, nazev: p.nazev, ikona: p.ikona };
    [String(v.rok), Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM')].forEach(function (k) { (odznaky[k] = odznaky[k] || []).push(z); });
  });
  var roky = {}, mesice = {};
  Object.keys(obdobi).forEach(function (k) {
    var p = obdobi[k];
    if (!p.n) return;
    var jeRok = k.length === 4;
    var parta = Object.keys(p.spolu).sort(function (a, b) { return p.spolu[b] - p.spolu[a] || a.localeCompare(b, 'cs'); }).slice(0, 3);
    (jeRok ? roky : mesice)[k] = {
      n: p.n, z: p.z, km: km1_(p.km), kmOdhad: km1_(p.kmOdhad), serie: p.serie, parta: parta,
      drsna: p.drsna ? { cislo: p.drsna.cislo, datum: p.drsna.datum, pocasi: pocasiProWeb_(p.drsna.p) } : null,
      odznaky: odznaky[k] || [],
      hotovo: jeRok ? dalsi.slice(0, 4) > k : dalsi.slice(0, 7) > k
    };
  });
  return { roky: roky, mesice: mesice, pristiStreda: dalsi };
}

/* ---------- avatar ---------- */

function ulozitAvatar_(p, test) {
  var avatar = String(p.avatar || '').trim();
  if (avatar && !AVATAR_PLATNY.test(avatar)) return { ok: false, kod: 'avatar', zprava: 'Takový avatar nemáme.' };
  var clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var bezKlice = overitKlicClena_(clen, p.klicClena); if (bezKlice) return bezKlice;
  if (test) return { ok: true, test: true, avatar: avatar, zprava: 'ZKOUŠKA – avatar se neuložil.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
    var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1;
    var ids = list.getRange(2, c.id + 1, n, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === clen.id) {
      list.getRange(i + 2, c.avatar + 1).setValue(avatar);
      smazatMezipameti_();
      return { ok: true, avatar: avatar, zprava: avatar ? 'Avatar uložen.' : 'Místo avatara se ukážou iniciály.' };
    }
    return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  } finally { lock.releaseLock(); }
}

function smazatMezipameti_() {
  var cache = CacheService.getScriptCache();
  [CACHE_ZEBRICEK, CACHE_VYBEHY, CACHE_CLENOVE].forEach(function (k) { cache.remove(k); });
}

/* ---------- výběhy a fotky ---------- */

/** Přehled konaných výběhů: [číslo, datum, lidí (z fotky nebo zápisů), pojmenovaných, má fotku 1/0, počasí [ikona, °C, nepřízeň] nebo 0]. */
function prehledVybehu_(ted) {
  var cache = CacheService.getScriptCache(), ulozeno = !ted && cache.get(CACHE_VYBEHY);
  if (ulozeno) return JSON.parse(ulozeno);
  var d = nacistData_(ted || new Date()), o = [];
  d.cisla.forEach(function (cislo) {
    var v = d.vybehy[cislo];
    if (!v.konalSe) return;
    o.push([cislo, Utilities.formatDate(v.datum, 'Europe/Prague', 'yyyy-MM-dd'), Math.max(v.pocet, v.ucasti.length), v.ucasti.length, v.foto ? 1 : 0, pocasiProWeb_(v.pocasi)]);
  });
  var vysledek = { ok: true, nwOd: +d.nast.nw_od_cisla || 0, vybehy: o.reverse() };
  if (!ted) try { cache.put(CACHE_VYBEHY, JSON.stringify(vysledek), 600); } catch (e) {}
  return vysledek;
}

function detailVybehu_(cislo, ted, p) {
  var d = nacistData_(ted), v = d.vybehy[cislo];
  if (!v) return { ok: false, kod: 'neznamy_vybeh', zprava: 'Takový výběh nemáme.' };
  var lide = v.ucasti.filter(function (x) { return viditelny_(d.clenove[x.clen]); }).map(function (x) {
    var c = d.clenove[x.clen];
    return { id: c.id, j: c.jmeno, a: c.avatar || '', akt: x.aktivita, z: x.zdroj, f: x.fotograf ? 1 : 0 };
  }).sort(function (a, b) { return a.j.localeCompare(b.j, 'cs'); });
  var f = fotkyVybehu_(cislo, d, p);
  return { ok: true, cislo: cislo, datum: datumText_(v.datum), konalSe: v.konalSe, foto: v.foto, fotky: f.fotky, cekaji: f.cekaji, mojeCekaji: f.mojeCekaji,
    lidi: Math.max(v.pocet, v.ucasti.length), pojmenovano: v.ucasti.length, nw: jeNw_(cislo, d.nast), lide: lide, pocasi: pocasiProWeb_(v.pocasi) };
}

/** Zmenšená fotka výběhu jako base64 (veřejně, jen fotky výběhů z listu Výběhy). */
function nahledFotky_(p) {
  if (p.foto) return nahledFotkyClena_(p);
  var cislo = +p.cislo, v = cislo > 0 && najitVybeh_(cislo), id = v && idSouboruZOdkazu_(v.foto);
  if (!id && cislo > 0) {   // klubová fotka chybí → první schválená fotka od členů
    var f = nacistFotkyClenu_().filter(function (x) { return x.vybeh === cislo && x.stav === 'schváleno'; })[0];
    id = f && idSouboruZOdkazu_(f.url);
  }
  if (!id) return { ok: false, kod: 'bez_fotky', zprava: 'K tomuhle výběhu fotku nemáme.' };
  var sirka = Math.max(200, Math.min(+p.w || NAHLED_SIRKA, 1600));
  return { ok: true, cislo: cislo, mime: 'image/jpeg', data: nahledZMezipameti_(id, sirka) };
}

/** Náhled souboru z Drivu v dané šířce, v mezipaměti po kouscích na 6 h. */
function nahledZMezipameti_(id, sirka) {
  var cache = CacheService.getScriptCache(), klic = 'nahled-' + id + '-' + sirka, pocet = +cache.get(klic) || 0, data = '';
  for (var i = 0; i < pocet; i++) { var kus = cache.get(klic + '-' + i); if (kus === null) { data = ''; break; } data += kus; }
  if (!data) {
    data = stahnoutNahled_(id, sirka);
    try {
      var kusu = Math.ceil(data.length / NAHLED_KUS);
      for (var k = 0; k < kusu; k++) cache.put(klic + '-' + k, data.substr(k * NAHLED_KUS, NAHLED_KUS), NAHLED_CACHE_S);
      cache.put(klic, String(kusu), NAHLED_CACHE_S);
    } catch (e) { Logger.log('Náhled se nevešel do mezipaměti: ' + e.message); }
  }
  return data;
}

/** Náhled z Drivu (thumbnailLink v požadované šířce); když nejde, celý soubor. */
function stahnoutNahled_(id, sirka) {
  var hlavicky = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  try {
    var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?fields=thumbnailLink&supportsAllDrives=true',
      { headers: hlavicky, muteHttpExceptions: true });
    var odkaz = meta.getResponseCode() === 200 && JSON.parse(meta.getContentText()).thumbnailLink;
    if (odkaz) {
      var r = UrlFetchApp.fetch(odkaz.replace(/=s\d+(-c)?$/, '') + '=s' + sirka, { headers: hlavicky, muteHttpExceptions: true });
      if (r.getResponseCode() === 200) return Utilities.base64Encode(r.getContent());
    }
  } catch (e) { Logger.log('Náhled z Drivu nešel: ' + e.message); }
  return Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes());
}

/** Menu: vyzkouší náhled jedné fotky (a při prvním spuštění si vyžádá oprávnění). */
function vyzkousetNahledFotky() {
  var d = prehledVybehu_(new Date()), s = d.vybehy.filter(function (x) { return x[4]; })[0];
  if (!s) return oznamit_('Žádný výběh nemá odkaz na fotku.');
  var t = Date.now(), n = nahledFotky_({ cislo: s[0] });
  oznamit_(n.ok ? 'Náhled fotky výběhu č. ' + s[0] + ' funguje (' + Math.round(n.data.length * 3 / 4 / 1024) + ' kB, ' + (Date.now() - t) + ' ms). Fotky se teď ukážou na webu.'
    : 'Náhled nefunguje: ' + n.zprava);
}

/* ---------- Najdi se na fotce ---------- */

function bylJsem_(p, test) {
  var ted = test && p.cas ? casZParametru_(p) : ted_(), nast = nacistNastaveni();
  var cislo = +p.cislo, clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var bezKlice = overitKlicClena_(clen, p.klicClena); if (bezKlice) return bezKlice;
  if (!(cislo > 0)) return { ok: false, kod: 'neznamy_vybeh', zprava: 'Takový výběh nemáme.' };
  if (denniIndex_(datumVybehu(cislo, nast)) >= denniIndex_(ted))
    return { ok: false, kod: 'budouci', zprava: 'Dnešní a budoucí výběhy se zapisují přes QR kód na místě.' };
  var v = najitVybeh_(cislo);
  if (!v) return { ok: false, kod: 'neznamy_vybeh', zprava: 'Takový výběh nemáme.' };
  if (v.stav === 'zrušen') return { ok: false, kod: 'zrusen', zprava: 'Výběh č. ' + cislo + ' se nekonal.' };
  var aktivita = normalizovatAktivitu_(p.aktivita) || 'běh';
  if (aktivita === 'NW' && !jeNw_(cislo, nast)) return { ok: false, kod: 'aktivita', zprava: 'U výběhu č. ' + cislo + ' se Nordic walking ještě neevidoval.' };

  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c, lide = {}, uz = false;
    u.data.forEach(function (r) {
      if (+r[c.vybeh] !== cislo) return;
      var id = String(r[c.clen]); lide[id] = true;
      if (ids[id]) uz = true;
    });
    if (uz) return { ok: false, kod: 'uz_zapsan', zprava: 'U výběhu č. ' + cislo + ' už zapsaný/á jsi.' };
    var pocet = +v.pocet || 0, pojmenovano = Object.keys(lide).length;
    if (pocet > 0 && pojmenovano >= pocet)
      return { ok: false, kod: 'plno', zprava: 'Na fotce ' + (pocet < 5 ? 'jsou ' + pocet + ' lidé' : 'je ' + pocet + ' lidí') + ' a všichni už mají jméno. Jestli jsi tam byl/a, napiš trenérovi – opraví to.' };
    var km = kmProVybeh_(cislo, aktivita);
    var vysledek = { ok: true, test: test, cislo: cislo, aktivita: aktivita, km: km,
      zprava: (test ? 'ZKOUŠKA – nic se nezapsalo. ' : '') + 'Díky, ' + osloveni_(clen.jmeno) + '! Výběh č. ' + cislo + ' ti připisujeme (' + popisAktivity_(aktivita) + ', ≈ ' + km + ' km).' };
    if (test) return vysledek;
    zapsatUcast_(cislo, clen.id, aktivita, km, ted, 'Doplněno přes „Najdi se na fotce“', 'fotka');
    smazatMezipameti_();
    return vysledek;
  } finally { lock.releaseLock(); }
}

function nebylJsem_(p, test) {
  var cislo = +p.cislo, clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var bezKlice = overitKlicClena_(clen, p.klicClena); if (bezKlice) return bezKlice;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c;
    for (var i = u.data.length - 1; i >= 0; i--) {
      var r = u.data[i];
      if (+r[c.vybeh] !== cislo || !ids[String(r[c.clen])]) continue;
      if (r[c.zdroj] !== 'fotka') return { ok: false, kod: 'jiny_zdroj', zprava: 'Tahle účast nebyla doplněná z fotky – opravit ji může trenér.' };
      if (test) return { ok: true, test: true, zprava: 'ZKOUŠKA – nic se nesmazalo.' };
      u.list.deleteRow(i + 2);
      smazatMezipameti_();
      return { ok: true, zprava: 'Výběh č. ' + cislo + ' už ti nepřipisujeme.' };
    }
    return { ok: false, kod: 'neni', zprava: 'U výběhu č. ' + cislo + ' zapsaný/á nejsi.' };
  } finally { lock.releaseLock(); }
}

/* ---------- režim trenéra ---------- */

function zapnoutRezimTrenera() {
  var klic = Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('trener_klic', klic);
  oznamit_('Klíč pro režim trenéra:\n\n' + klic + '\n\nNa stránce „Najdi se na fotce“ klepni dole na „Režim trenéra“ a vlož ho. ' +
    'Zapamatuje se v tom prohlížeči. Klíč nikomu nedávej – kdo ho má, může připisovat a mazat účasti. ' +
    'Nový klíč (menu znovu) nebo „Vypnout režim trenéra“ starý okamžitě zneplatní.');
}

function vypnoutRezimTrenera() {
  PropertiesService.getScriptProperties().deleteProperty('trener_klic');
  oznamit_('Režim trenéra je vypnutý, klíč už neplatí.');
}

function overitTrenera_(klic) {
  var ok = PropertiesService.getScriptProperties().getProperty('trener_klic');
  return !!ok && !!klic && String(klic) === ok;
}

function trenerOvereni_(p) {
  return overitTrenera_(p.klic) ? { ok: true } : { ok: false, kod: 'klic', zprava: 'Neplatný klíč trenéra.' };
}

function trenerPridat_(p, test) {
  if (!overitTrenera_(p.klic)) return { ok: false, kod: 'klic', zprava: 'Neplatný klíč trenéra.' };
  var ted = test && p.cas ? casZParametru_(p) : ted_(), nast = nacistNastaveni();
  var cislo = +p.cislo, clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  if (!(cislo > 0) || denniIndex_(datumVybehu(cislo, nast)) > denniIndex_(ted)) return { ok: false, kod: 'budouci', zprava: 'Budoucí výběh zapsat nejde.' };
  var v = najitVybeh_(cislo);
  if (!v) return { ok: false, kod: 'neznamy_vybeh', zprava: 'Takový výběh nemáme.' };
  if (v.stav === 'zrušen') return { ok: false, kod: 'zrusen', zprava: 'Výběh č. ' + cislo + ' se nekonal.' };
  var aktivita = normalizovatAktivitu_(p.aktivita) || (clen.aktivita === 'NW' && jeNw_(cislo, nast) ? 'NW' : 'běh');
  if (aktivita === 'NW' && !jeNw_(cislo, nast)) aktivita = 'běh';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c;
    if (u.data.some(function (r) { return +r[c.vybeh] === cislo && ids[String(r[c.clen])]; }))
      return { ok: false, kod: 'uz_zapsan', zprava: clen.jmeno + ' už u výběhu č. ' + cislo + ' je.' };
    var km = kmProVybeh_(cislo, aktivita);
    var fotograf = p.fotograf === true || p.fotograf === 1 || p.fotograf === '1' || p.fotograf === 'true';
    var o = { ok: true, test: test, cislo: cislo, clen: { id: clen.id, j: clen.jmeno, a: clen.avatar || '', akt: aktivita, z: 'admin', f: fotograf ? 1 : 0 },
      zprava: (test ? 'ZKOUŠKA – ' : '') + clen.jmeno + ' připsán/a k výběhu č. ' + cislo + ' (' + popisAktivity_(aktivita) + ')' +
        (fotograf ? ' jako fotograf – počet lidí +1.' : '.') };
    if (test) return o;
    if (fotograf) zmenitPocetVybehu_(v, 1);
    zapsatUcast_(cislo, clen.id, aktivita, km, ted, fotograf ? POZNAMKA_FOTOGRAF : 'Doplnil trenér podle fotky', 'admin');
    smazatMezipameti_();
    return o;
  } finally { lock.releaseLock(); }
}

/** Kdo fotil, na fotce není – jeho účast zvedne „Počet celkem“ o 1 (a odebrání ho zase sníží). */
var POZNAMKA_FOTOGRAF = 'Fotograf – není na fotce (doplnil trenér)';
function jeFotograf_(poznamka) { return String(poznamka || '').indexOf('Fotograf') === 0; }
function zmenitPocetVybehu_(v, o) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy), bunka = list.getRange(v.radek, c.pocet + 1);
  bunka.setValue(Math.max(0, (+bunka.getValue() || 0) + o));
}

function trenerOdebrat_(p, test) {
  if (!overitTrenera_(p.klic)) return { ok: false, kod: 'klic', zprava: 'Neplatný klíč trenéra.' };
  var cislo = +p.cislo, clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c;
    for (var i = u.data.length - 1; i >= 0; i--) {
      var r = u.data[i];
      if (+r[c.vybeh] !== cislo || !ids[String(r[c.clen])]) continue;
      if (r[c.zdroj] === 'QR') return { ok: false, kod: 'jiny_zdroj', zprava: clen.jmeno + ' se zapsal/a přes QR – takovou účast oprav v tabulce.' };
      if (test) return { ok: true, test: true, zprava: 'ZKOUŠKA – nic se nesmazalo.' };
      var fotograf = jeFotograf_(r[c.poznamka]);
      u.list.deleteRow(i + 2);
      if (fotograf) { var v = najitVybeh_(cislo); if (v) zmenitPocetVybehu_(v, -1); }
      smazatMezipameti_();
      return { ok: true, fotograf: fotograf, zprava: clen.jmeno + ' odebrán/a z výběhu č. ' + cislo + (fotograf ? ' (fotograf – počet lidí −1).' : '.') };
    }
    return { ok: false, kod: 'neni', zprava: clen.jmeno + ' u výběhu č. ' + cislo + ' není.' };
  } finally { lock.releaseLock(); }
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Profil'] = 'c356a041';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
