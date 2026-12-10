/**
 * #BehyLudgery – webové API pro odpípnutí účasti (Fáze 3).
 *
 * Nasazení: Apps Script → Nasadit → Nové nasazení → Webová aplikace,
 * Spustit jako: Já, Kdo má přístup: Kdokoli. Adresa končí /exec.
 *
 * GET  ?akce=stav                        – je teď otevřený zápis? který výběh?
 * GET  ?akce=clenove                     – seznam jmen pro výběr (bez e-mailů)
 * GET  ?akce=zapis&clen=M001&aktivita=běh&test=1          – zkouška zápisu (nic nezapíše)
 * GET  ?akce=host&jmeno=Jana Nová&aktivita=NW&test=1      – zkouška hosta (nic nezapíše)
 *      Při zkoušce jde přidat &cas=2026-12-09T17:10 a nasimulovat čas.
 * POST {"akce":"zapis","clen":"M001","aktivita":"běh"}    – skutečný zápis
 * POST {"akce":"host","jmeno":"Jana Nová","aktivita":"NW"} – nový host + zápis
 *      + "dodatecne":true – zapomenutý zápis po skončení okna (týž den do půlnoci)
 *      + "poloha":{"sirka":49.89,"delka":18.24,"presnost":12} – poloha telefonu (Geolocation API).
 *        Když jsou v Nastavení vyplněné souřadnice startu (poloha_sirka/poloha_delka), server
 *        zápis přijme jen v okruhu poloha_okruh_m a s přesností pod poloha_presnost_m.
 * GET  ?akce=moje&clen=M001              – moje poslední účasti a km (Kilometry.gs)
 * GET  ?akce=zebricek                    – žebříčky a klubové statistiky (Statistiky.gs)
 * GET  ?akce=cesta                       – km klubu v sezóně pro virtuální cestu
 * POST {"akce":"km","clen":"M001","ucast":"U00012","km":9.4} – skutečné km (do 7 dní)
 * GET  ?akce=verze                     – otisky nasazených souborů (kontrola nasazení, stránka behyludgery/kontrola/)
 *
 * Skutečný zápis jde jen přes POST a jen v časovém okně. Server kontroluje vše
 * sám (čas, jedna účast na výběh, aktivita), prohlížeči se nevěří.
 */

var MAX_HOSTU_NA_VYBEH = 20;
var CACHE_CLENOVE = 'clenove-v1';

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.akce === 'stav') return json_(stavZapisu_(casZParametru_(p)));
    if (p.akce === 'verze') return json_(verzeSkriptu_());
    if (p.akce === 'clenove') return json_({ ok: true, clenove: seznamClenu_() });
    if (p.akce === 'moje') return json_(mojeUcasti_(p.clen, casZParametru_(p)));
    if (p.akce === 'zebricek') return json_(zebricek_(p.cas ? casZParametru_(p) : null));
    if (p.akce === 'cesta') return json_(cesta_(p.cas ? casZParametru_(p) : null));
    if (p.akce === 'profil') return json_(profil_(p.clen, casZParametru_(p)));
    if (p.akce === 'vybehy') return json_(prehledVybehu_(p.cas ? casZParametru_(p) : null));
    if (p.akce === 'vybeh') return json_(detailVybehu_(+p.cislo, casZParametru_(p), p));
    if (p.akce === 'nahled') return json_(nahledFotky_(p));
    if (p.akce === 'trener') return json_(trenerOvereni_(p));
    if (p.akce === 'foto') return json_(fotkaVybehu_(p));        // jen s dočasným klíčem (FotkyPocet.gs)
    if (p.akce === 'fotky') return json_(seznamFotek_(p));
    if (p.akce === 'km') return json_(ulozitKm_(p, true));   // přes GET jen zkouška
    if (p.akce === 'zapis' || p.akce === 'host') {
      // Přes GET jen zkouška – skutečný zápis musí přijít POSTem.
      return json_(zpracovat_(p, true));
    }
    return json_({ ok: false, kod: 'neznama_akce', zprava: 'Neznámá akce. Použij akce=stav, clenove, moje, profil, zebricek, vybehy, vybeh, nahled, zapis, host nebo km.' });
  } catch (err) {
    return json_(chyba_(err));
  }
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}') || {};   // tělo „null“ → prázdný požadavek
    var test = data.test === true || data.test === 1 || data.test === '1';
    if (data.akce === 'km') return json_(ulozitKm_(data, test));
    if (data.akce === 'avatar') return json_(ulozitAvatar_(data, test));
    if (data.akce === 'kodZarizeni') return json_(kodZarizeni_(data));
    if (data.akce === 'sparovat') return json_(sparovatZarizeni_(data));
    if (data.akce === 'bylJsem') return json_(bylJsem_(data, test));
    if (data.akce === 'nebylJsem') return json_(nebylJsem_(data, test));
    if (data.akce === 'trenerPridat') return json_(trenerPridat_(data, test));
    if (data.akce === 'nahratFotku') return json_(nahratFotku_(data, test));
    if (data.akce === 'trenerFotka') return json_(trenerFotka_(data, test));
    if (data.akce === 'trenerOdebrat') return json_(trenerOdebrat_(data, test));
    return json_(zpracovat_(data, test));
  } catch (err) {
    return json_(chyba_(err));
  }
}

/* ------------------------------------------------------------------ */

function zpracovat_(p, test) {
  var ted = test ? casZParametru_(p) : ted_();
  var stav = stavZapisu_(ted);
  var pozde = !stav.otevreno && stav.dodatecne && ano_(p.dodatecne);
  if (!stav.otevreno && !pozde) return { ok: false, kod: 'mimo_okno', zprava: stav.zprava, stav: stav, test: test };

  var aktivita = normalizovatAktivitu_(p.aktivita);
  if (!aktivita) return { ok: false, kod: 'aktivita', zprava: 'Vyber aktivitu: běh, nebo Nordic walking.' };
  if (aktivita === 'NW' && !stav.nw) return { ok: false, kod: 'aktivita', zprava: 'U tohoto výběhu se Nordic walking neeviduje.' };

  var zamek = LockService.getScriptLock();
  zamek.waitLock(20000);
  try {
    var clen;
    if (p.akce === 'host') {
      var host = pripravitHosta_(p.jmeno, aktivita, stav, test);
      if (!host.ok) return host;
      clen = host.clen;
      if (clen.novy && p.pozval) {   // kdo hosta přivedl – jen existující veřejný člen
        var kdo = najitClena_(String(p.pozval).trim());
        if (kdo && kdo.id !== clen.id && (kdo.stav === 'člen' || kdo.stav === 'host_schválen')) clen.pozval = kdo.id;
      }
    } else {
      clen = najitClena_(String(p.clen || '').trim());
      if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není. Vyber ho znovu, nebo se zapiš jako nový účastník.' };
    }

    var existujici = najitUcast_(stav.vybeh, clen.id);
    if (existujici) {
      var uz = { ok: false, kod: 'uz_zapsan', zprava: osloveni_(clen.jmeno) + ', dnes už jsi ' + podleRodu_(clen.jmeno, 'zapsaný', 'zapsaná') + ' (' + popisAktivity_(existujici.aktivita) + ').',
        clen: verejnyClen_(clen), vybeh: stav.vybeh };
      // Zapsal ho trenér, ale je tu sám se svým telefonem → i tak dostane klíč (jen s ověřenou polohou).
      if (!test && ano_(p.jsemTo) && !clen.klicHash && !clen.novy && overitPolohu_(p.poloha, pozde, false).ok) uz.klicClena = vydatKlic_(clen.id);
      return uz;
    }

    var poloha = overitPolohu_(p.poloha, pozde, test);   // až po „už zapsán“ – opakovaný sken z domu nestraší
    if (!poloha.ok) return poloha;

    var km = kmProVybeh_(stav.vybeh, aktivita);
    var vysledek = { ok: true, test: test, vybeh: stav.vybeh, datum: stav.datum, aktivita: aktivita,
      clen: verejnyClen_(clen), novyHost: !!clen.novy, km: km,
      dodatecne: pozde,
      zprava: (test ? 'ZKOUŠKA – nic se nezapsalo. ' : '') + 'Díky, ' + osloveni_(clen.jmeno) +
        '! Jsi ' + (pozde ? 'dodatečně ' : '') + podleRodu_(clen.jmeno, 'zapsaný', 'zapsaná') + ' na výběh č. ' + stav.vybeh + ' (' + popisAktivity_(aktivita) + ').' +
        (test && poloha.zapis ? ' Poloha: ' + poloha.zapis.vzdalenost + ' m od startu, přesnost ±' + poloha.zapis.presnost + ' m.' : '') };
    if (test) return vysledek;

    if (clen.novy) ulozitHosta_(clen);
    zajistitVybeh_(stav.vybeh);
    zapsatUcast_(stav.vybeh, clen.id, aktivita, km, ted, pozde ? 'Zapsáno dodatečně po skončení zápisu' : '', '', poloha.zapis);
    if (clen.novy) upozornitNaHosta_(clen, stav);
    // Svůj vlastní zápis u kontejneru (ověřená poloha) → telefon dostane klíč k profilu, pokud ho člen ještě nemá.
    if (ano_(p.jsemTo) && !clen.klicHash) vysledek.klicClena = vydatKlic_(clen.id);
    return vysledek;
  } finally {
    zamek.releaseLock();
  }
}

/**
 * Je teď otevřený zápis? Vrací číslo výběhu, okno a texty pro stránku.
 * Výjimku (jiné okno, zrušený výběh) lze zadat u výběhu v listu Výběhy.
 */
function stavZapisu_(ted) {
  var nast = nacistNastaveni();
  ['start_nw', 'start_beh', 'zapis_od', 'zapis_do'].forEach(function (k) { nast[k] = casHHMM_(nast[k]); });
  var tz = nast.casove_pasmo || 'Europe/Prague';
  var den = +Utilities.formatDate(ted, tz, 'u');          // 1 = pondělí … 7 = neděle
  var hodiny = Utilities.formatDate(ted, tz, 'HH:mm');
  var datum = Utilities.formatDate(ted, tz, 'yyyy-MM-dd');
  var vybeh = cisloVybehuProDatum(datum, nast);
  var np = nastaveniPolohy_(nast);
  var o = { ok: true, otevreno: false, ted: Utilities.formatDate(ted, tz, 'd. M. yyyy HH:mm'),
    startNw: nast.start_nw, startBeh: nast.start_beh, zapisOd: nast.zapis_od, zapisDo: nast.zapis_do,
    poloha: np.zapnuto, polohaDodatecne: np.zapnuto && np.dodatecne, polohaPresnost: np.presnost };

  if (den !== (+nast.den_v_tydnu || 3) || !vybeh) {
    o.dalsi = dalsiVybeh_(ted, nast);
    o.zprava = 'Zápis je otevřený jen ve středu ' + nast.zapis_od + '–' + nast.zapis_do + '. Další výběh: ' + o.dalsi.text + '.';
    return o;
  }

  var radek = najitVybeh_(vybeh);
  var od = (radek && radek.okno_od) || nast.zapis_od;
  var dO = (radek && radek.okno_do) || nast.zapis_do;
  o.vybeh = vybeh;
  o.datum = Utilities.formatDate(datumVybehu(vybeh, nast), tz, 'd. M. yyyy');
  o.zapisOd = od; o.zapisDo = dO;
  o.nw = jeNw_(vybeh, nast);

  if (radek && radek.stav === 'zrušen') {
    o.zprava = 'Dnešní výběh č. ' + vybeh + ' je zrušený.';
    return o;
  }
  if (hodiny < casHHMM_(od)) { o.zprava = 'Zápis na výběh č. ' + vybeh + ' se otevře v ' + od + '.'; return o; }
  if (hodiny > casHHMM_(dO)) {
    o.dodatecne = true;   // zapomenutý zápis jde doplnit do půlnoci
    o.zprava = 'Zápis na dnešní výběh skončil v ' + dO + '.';
    return o;
  }
  o.otevreno = true;
  o.zprava = 'Zápis na výběh č. ' + vybeh + ' je otevřený do ' + dO + '.';
  return o;
}

/* ------------------------------------------------------------------ */
/* Poloha – zápis jen u startu (kontejneru)                            */
/* ------------------------------------------------------------------ */

var HLASKA_TRENER_ = ' Když to nepůjde, řekni trenérovi, zapíše tě ručně.';

/**
 * Nastavení kontroly polohy. Souřadnice startu jsou jen v tabulce (list Nastavení, sekce Poloha),
 * nikdy ve veřejném kódu. Prázdné souřadnice = kontrola vypnutá.
 */
function nastaveniPolohy_(nast) {
  nast = nast || nacistNastaveni();
  var cislo = function (v) { var x = parseFloat(String(v == null ? '' : v).trim().replace(',', '.')); return isNaN(x) ? null : x; };
  var sirka = cislo(nast.poloha_sirka), delka = cislo(nast.poloha_delka);
  // Vložené rovnou z Map Google do jedné buňky: „49.89123, 18.24567“
  var obe = String(nast.poloha_sirka || '').match(/(-?\d+\.\d+)\s*[,;]\s*(-?\d+\.\d+)/);
  if (obe && (delka === null || String(nast.poloha_delka || '').trim() === '')) { sirka = +obe[1]; delka = +obe[2]; }
  var zapnuto = sirka !== null && delka !== null && Math.abs(sirka) <= 90 && Math.abs(delka) <= 180 && !(sirka === 0 && delka === 0);
  return { zapnuto: zapnuto, sirka: sirka, delka: delka,
    okruh: cislo(nast.poloha_okruh_m) || 150, presnost: cislo(nast.poloha_presnost_m) || 100,
    dodatecne: String(nast.poloha_i_dodatecne || 'ano').trim().toLowerCase() !== 'ne' };
}

/** Vzdálenost dvou bodů na Zemi v metrech (haversine). */
function vzdalenostM_(s1, d1, s2, d2) {
  var R = 6371000, rad = Math.PI / 180;
  var ds = (s2 - s1) * rad, dd = (d2 - d1) * rad;
  var a = Math.sin(ds / 2) * Math.sin(ds / 2) + Math.cos(s1 * rad) * Math.cos(s2 * rad) * Math.sin(dd / 2) * Math.sin(dd / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Ověří polohu telefonu při zápisu přes QR. Vrací {ok:true, zapis:{poloha, vzdalenost, presnost}}
 * (zapis chybí, když je kontrola vypnutá), nebo {ok:false, kod:'poloha', zprava}.
 */
function overitPolohu_(poloha, dodatecne, test) {
  var np = nastaveniPolohy_();
  if (!np.zapnuto || (dodatecne && !np.dodatecne)) return { ok: true };
  var p = poloha || {};
  var sirka = +p.sirka, delka = +p.delka, presnost = +p.presnost;
  var chyba = function (zprava, dalsi) {
    var o = { ok: false, kod: 'poloha', zprava: (test ? 'ZKOUŠKA – ' : '') + zprava + HLASKA_TRENER_, test: test };
    for (var k in dalsi || {}) o[k] = dalsi[k];
    return o;
  };
  if (!isFinite(sirka) || !isFinite(delka) || p.sirka === '' || p.sirka == null || p.delka === '' || p.delka == null ||
      Math.abs(sirka) > 90 || Math.abs(delka) > 180) {
    return chyba('Bez polohy tě zapsat nejde. Povol polohu a zkus to u kontejneru.');
  }
  if (!isFinite(presnost) || presnost <= 0 || presnost >= np.presnost) {
    return chyba('Poloha je zatím moc nepřesná' + (isFinite(presnost) && presnost > 0 ? ' (±' + Math.round(presnost) + ' m)' : '') +
      '. Počkej chvilku venku u kontejneru a zkus to znovu.', { presnost: isFinite(presnost) ? Math.round(presnost) : null });
  }
  var vzd = Math.round(vzdalenostM_(np.sirka, np.delka, sirka, delka));
  if (vzd > np.okruh) {
    return chyba('Jsi moc daleko od startu. Povol polohu a zkus to u kontejneru.', test ? { vzdalenost: vzd } : null);
  }
  return { ok: true, zapis: { poloha: sirka.toFixed(6) + ', ' + delka.toFixed(6), vzdalenost: vzd, presnost: Math.round(presnost) } };
}

function dalsiVybeh_(ted, nast) {
  var tz = nast.casove_pasmo || 'Europe/Prague';
  var idx = denniIndex_(Utilities.formatDate(ted, tz, 'yyyy-MM-dd'));
  for (var i = 0; i < 8; i++) {
    var d = indexNaDatum_(idx + i);
    var cislo = cisloVybehuProDatum(d, nast);
    if (cislo && (i > 0 || Utilities.formatDate(ted, tz, 'HH:mm') <= casHHMM_(nast.zapis_do))) {
      return { vybeh: cislo, text: 'středa ' + Utilities.formatDate(d, tz, 'd. M.') + ' (č. ' + cislo + ')' };
    }
  }
  return { text: 'příští středa' };
}

/* ------------------------------------------------------------------ */
/* Klíč člena – kdo smí upravovat profil                               */
/* ------------------------------------------------------------------ */
// Telefon dostane tajný klíč při prvním vlastním zápisu u kontejneru. V tabulce je jen jeho otisk (SHA-256).
// Úpravy za konkrétního člena (avatar, km, Najdi se na fotce, fotky) server bez platného klíče odmítne.
// Další zařízení: na profilu v mobilu „Přidat zařízení“ → kód na 10 minut. Admin: menu Členové a klíče.

var PAROVANI_PREDPONA = 'parovani-', PAROVANI_POKUSY = 'parovani-pokusy', PAROVANI_MAX_POKUSU = 30;
var HLASKA_KLIC_ = 'Profil jde upravit jen ze zařízení, kterým ses zapsal/a u kontejneru. Na dalším zařízení zadej kód z mobilu (profil → Přidat zařízení), nebo řekni trenérovi.';

function hashKlice_(klic) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(klic), Utilities.Charset.UTF_8));
}

function klicPovinny_() { return String(nacistNastaveni().klic_povinny || 'ne').trim().toLowerCase() === 'ano'; }

/** null = smí; jinak odpověď s chybou. Kdo klíč ještě nemá, smí upravovat jen dokud klic_povinny = ne. */
function overitKlicClena_(clen, klic) {
  if (!clen) return null;
  if (!clen.klicHash) return klicPovinny_() ? { ok: false, kod: 'klic_clena', zprava: HLASKA_KLIC_ } : null;
  if (klic && hashKlice_(klic) === clen.klicHash) return null;
  return { ok: false, kod: 'klic_clena', zprava: HLASKA_KLIC_ };
}

function ulozitOtiskKlice_(clenId, otisk) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1;
  if (n < 1) return false;
  var ids = list.getRange(2, c.id + 1, n, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === clenId) {
    list.getRange(i + 2, c.klic_hash + 1).setValue(otisk);
    return true;
  }
  return false;
}

/** Nový klíč členovi (starý tím přestane platit). Vrací klíč – ten se ukáže jen jednou. */
function vydatKlic_(clenId) {
  var klic = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  return ulozitOtiskKlice_(clenId, hashKlice_(klic)) ? klic : '';
}

function novyKodParovani_(clenId, klic, sekund) {
  var cache = CacheService.getScriptCache(), kod;
  for (var i = 0; i < 10; i++) {
    kod = String(Math.floor(100000 + Math.random() * 900000));
    if (!cache.get(PAROVANI_PREDPONA + kod)) break;
  }
  cache.put(PAROVANI_PREDPONA + kod, JSON.stringify({ clen: clenId, klic: klic }), sekund);
  return kod;
}

/** POST {akce:'kodZarizeni', clen, klicClena} – mobil s klíčem vydá kód pro další zařízení (10 minut). */
function kodZarizeni_(p) {
  var clen = najitClena_(String(p.clen || '').trim());
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Tohle jméno v seznamu není.' };
  if (!clen.klicHash) return { ok: false, kod: 'klic_clena', zprava: 'Tvůj profil ještě nemá klíč. Zapiš se jednou tímhle telefonem u kontejneru a pak to půjde.' };
  if (overitKlicClena_(clen, p.klicClena)) return { ok: false, kod: 'klic_clena', zprava: 'Tohle zařízení nemá klíč k tvému profilu, kód z něj vydat nejde.' };
  return { ok: true, kod: novyKodParovani_(clen.id, String(p.klicClena), 600), minut: 10 };
}

/** POST {akce:'sparovat', kod} – zařízení zadá kód a dostane klíč. */
function sparovatZarizeni_(p) {
  var cache = CacheService.getScriptCache(), pokusy = +(cache.get(PAROVANI_POKUSY) || 0);
  if (pokusy >= PAROVANI_MAX_POKUSU) return { ok: false, kod: 'pokusy', zprava: 'Moc špatných pokusů. Zkus to znovu za 10 minut.' };
  var kod = String(p.kod || '').replace(/\D/g, '');
  var ulozeno = kod.length === 6 ? cache.get(PAROVANI_PREDPONA + kod) : null;
  if (!ulozeno) {
    cache.put(PAROVANI_POKUSY, String(pokusy + 1), 600);
    return { ok: false, kod: 'kod', zprava: 'Tenhle kód neplatí. Zkontroluj ho, nebo si v mobilu vydej nový (platí 10 minut).' };
  }
  cache.remove(PAROVANI_PREDPONA + kod);
  var o = JSON.parse(ulozeno), clen = najitClena_(o.clen);
  if (!clen || !clen.klicHash || hashKlice_(o.klic) !== clen.klicHash) return { ok: false, kod: 'kod', zprava: 'Tenhle kód už neplatí. Vydej si nový.' };
  return { ok: true, clen: verejnyClen_(clen), klicClena: o.klic, zprava: 'Hotovo, ' + osloveni_(clen.jmeno) + '! Tohle zařízení teď může upravovat tvůj profil.' };
}

/** Menu Členové a klíče: nový klíč členovi (např. nový telefon) – ukáže kód pro jeho zařízení, platí 6 hodin. */
function vydatKlicMenu() {
  var ui = SpreadsheetApp.getUi();
  var a = ui.prompt('Vydat nový klíč členovi', 'ID člena (např. M005). Staré zařízení tím ztratí možnost upravovat profil.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var clen = najitClena_(a.getResponseText().trim().toUpperCase());
  if (!clen) return ui.alert('Člena s ID „' + a.getResponseText() + '“ nemám.');
  var klic = vydatKlic_(clen.id);
  if (!klic) return ui.alert('Klíč se nepodařilo uložit.');
  var kod = novyKodParovani_(clen.id, klic, 21600);
  ui.alert('Kód pro ' + clen.jmeno, 'Kód: ' + kod.slice(0, 3) + ' ' + kod.slice(3) + '\n\nČlen otevře na svém telefonu svůj profil, klepne na „Jsi to ty?“ a zadá kód. Platí 6 hodin a jen jednou.', ui.ButtonSet.OK);
}

/** Menu Členové a klíče: zneplatnit klíč – člen dostane nový při příštím vlastním zápisu u kontejneru. */
function zneplatnitKlicMenu() {
  var ui = SpreadsheetApp.getUi();
  var a = ui.prompt('Zneplatnit klíč členovi', 'ID člena (např. M005). Všechna jeho zařízení ztratí možnost upravovat profil; nový klíč dostane při příštím zápisu u kontejneru.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var clen = najitClena_(a.getResponseText().trim().toUpperCase());
  if (!clen) return ui.alert('Člena s ID „' + a.getResponseText() + '“ nemám.');
  ulozitOtiskKlice_(clen.id, '');
  ui.alert('Klíč člena ' + clen.jmeno + ' je zneplatněný.');
}

/* ------------------------------------------------------------------ */
/* Členové                                                             */
/* ------------------------------------------------------------------ */

function nacistCleny_() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1;
  if (n < 1) return [];
  return list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues()
    .filter(function (r) { return r[c.id] && r[c.jmeno]; })
    .map(function (r) {
      return { id: String(r[c.id]), jmeno: String(r[c.jmeno]).trim(), aktivita: r[c.aktivita] || 'běh',
        stav: r[c.stav], slouceno: String(r[c.slouceno_do] || ''), aktivni: r[c.aktivni] === true,
        avatar: String(r[c.avatar] || ''), skryt: r[c.skryt] === true, klicHash: String(r[c.klic_hash] || ''), radek: 0 };
    });
}

/** Veřejný seznam pro výběr jména: jen aktivní a nesloučení, bez e-mailů. */
function seznamClenu_() {
  var cache = CacheService.getScriptCache();
  var ulozeno = cache.get(CACHE_CLENOVE);
  if (ulozeno) return JSON.parse(ulozeno);
  var seznam = nacistCleny_()
    .filter(function (c) { return c.aktivni && c.stav !== 'sloučen'; })
    .map(verejnyClen_)
    .sort(function (a, b) { return a.jmeno.localeCompare(b.jmeno, 'cs'); });
  cache.put(CACHE_CLENOVE, JSON.stringify(seznam), 300);
  return seznam;
}

function verejnyClen_(c) { return { id: c.id, jmeno: c.jmeno, aktivita: c.aktivita, osloveni: osloveni_(c.jmeno), avatar: c.avatar || '' }; }

/* ---------- oslovení (5. pád křestního jména) a rod ---------- */

// Ženská jména, která nekončí na -a (5. pád = 1. pád).
var ZENSKA_JMENA_ = ['dagmar', 'ingrid', 'miriam', 'ester', 'karin', 'ruth', 'carmen', 'nikol', 'ivet', 'mariam', 'doris', 'edith', 'judit', 'rút'];
// Mužská jména na -a (5. pád -o, ale rod mužský).
var MUZSKA_NA_A_ = ['nikola', 'saša', 'sáša', 'ilja', 'luca', 'kuba', 'honza', 'jirka', 'pepa', 'míša', 'baťa'];

/** 'z' žena, 'm' muž, '' nevím. Podle příjmení (-á) a křestního jména. */
function rod_(celeJmeno) {
  var casti = String(celeJmeno || '').trim().toLowerCase().split(/\s+/);
  var krestni = casti[0] || '', prijmeni = casti.length > 1 ? casti[casti.length - 1] : '';
  if (/á$/.test(prijmeni)) return 'z';
  if (ZENSKA_JMENA_.indexOf(krestni) >= 0 || /(ie|ice)$/.test(krestni)) return 'z';
  if (/a$/.test(krestni)) return MUZSKA_NA_A_.indexOf(krestni) >= 0 ? '' : 'z';
  if (/[^aeiouyáéíóúůý]$/.test(krestni) || /[oéí]$/.test(krestni)) return 'm';   // Petr, Hugo, René, Jiří
  return '';
}

function podleRodu_(celeJmeno, muz, zena) {
  var r = rod_(celeJmeno);
  return r === 'z' ? zena : r === 'm' ? muz : muz + '/' + zena.slice(-1);
}

/** Křestní jméno v 5. pádě: Zuzana → Zuzano, Petr → Petře, Tomáš → Tomáši, Marek → Marku. */
function osloveni_(celeJmeno) {
  var j = String(celeJmeno || '').trim().split(/\s+/)[0] || '';
  if (!j) return '';
  var m = j.toLowerCase(), r = rod_(celeJmeno);
  var nahrad = function (pocet, konec) { return j.slice(0, j.length - pocet) + konec; };
  if (/a$/.test(m)) return nahrad(1, 'o');                              // Zuzana, Jana, Honza
  if (r === 'z') return j;                                              // Marie, Dagmar
  if (/[eěiíoóuůyýé]$/.test(m)) return j;                               // Jiří, René, Hugo, Ivo
  if (m === 'jan') return nahrad(2, 'ene');                             // Jan → Jene (ne „Jane“)
  if (/něk$/.test(m)) return nahrad(3, 'ňku');                          // Zdeněk, Zbyněk
  if (/děk$/.test(m)) return nahrad(3, 'ďku');                          // Luděk
  if (/těk$/.test(m)) return nahrad(3, 'ťku');
  if (/[^aeiouyáéíóúůý]ek$/.test(m)) return nahrad(2, 'ku');            // Marek, Radek, Vašek
  if (/[vr]el$/.test(m)) return nahrad(2, 'le');                        // Pavel, Karel
  if (/[aeiouy]el$/.test(m) || /cel$/.test(m)) return j + 'i';          // Daniel, Michael, Marcel
  if (/[^aeiouyáéíóúůý]r$/.test(m)) return nahrad(1, 'ře');             // Petr, Alexandr
  if (/(ch|h|k|g)$/.test(m)) return j + 'u';                            // Vojtěch, Dominik, Oleg
  if (/[žščřcjďťňsxz]$/.test(m)) return j + 'i';                        // Tomáš, Ondřej, Matěj, Max
  return j + 'e';                                                       // Jan, Adam, Martin, Igor, Václav
}

/** Najde člena podle ID; sloučeného přesměruje na cílového. */
function najitClena_(id) {
  if (!id) return null;
  var vsichni = nacistCleny_(), podleId = {};
  vsichni.forEach(function (c) { podleId[c.id] = c; });
  var c = podleId[id], kroku = 0;
  while (c && c.stav === 'sloučen' && c.slouceno && podleId[c.slouceno] && kroku++ < 5) c = podleId[c.slouceno];
  return c || null;
}

/** Ověří jméno nového účastníka. Když už v seznamu je, vrátí existujícího. */
function pripravitHosta_(jmeno, aktivita, stav, test) {
  jmeno = String(jmeno || '').replace(/\s+/g, ' ').trim();
  var slova = jmeno.split(' ');
  if (slova.length < 2 || jmeno.length > 60 || !/^[\p{L}][\p{L}' .-]*$/u.test(jmeno) ||
      slova.some(function (s) { return s.replace(/[.'-]/g, '').length < 2; })) {
    return { ok: false, kod: 'jmeno', zprava: 'Napiš prosím celé jméno a příjmení (např. Jana Nováková).' };
  }
  jmeno = slova.map(function (s) { return s.charAt(0).toLocaleUpperCase('cs') + s.slice(1); }).join(' ');

  var klic = normalizovatJmeno(jmeno);
  var shoda = nacistCleny_().filter(function (c) { return normalizovatJmeno(c.jmeno) === klic; })[0];
  if (shoda) return { ok: true, clen: najitClena_(shoda.id) || shoda };

  if (pocetNovychHostu_(stav.vybeh) >= MAX_HOSTU_NA_VYBEH) {
    return { ok: false, kod: 'limit', zprava: 'Dnes už se zapsalo hodně nových lidí. Řekni to prosím trenérovi, zapíše tě ručně.' };
  }
  return { ok: true, clen: { id: test ? 'H???' : dalsiIdHosta_(), jmeno: jmeno, aktivita: aktivita, stav: 'host_čeká', novy: true } };
}

function dalsiIdHosta_() {
  var max = 0;
  nacistCleny_().forEach(function (c) { var m = c.id.match(/^H(\d+)$/); if (m) max = Math.max(max, +m[1]); });
  return 'H' + pad_(max + 1, 3);
}

function ulozitHosta_(clen) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove);
  var r = SCHEMA.clenove.sloupce.map(function () { return ''; });
  r[c.id] = clen.id; r[c.jmeno] = clen.jmeno; r[c.aktivita] = clen.aktivita; r[c.stav] = 'host_čeká';
  r[c.aktivni] = true; r[c.fotka_skryta] = false; r[c.pridano] = new Date(); r[c.poznamka] = 'Zapsal/a se sám/sama přes QR';
  if (clen.pozval) r[c.pozval] = clen.pozval;
  list.getRange(posledniRadek_(list) + 1, 1, 1, r.length).setValues([r]);
  CacheService.getScriptCache().remove(CACHE_CLENOVE);
}

function pocetNovychHostu_(vybeh) {
  var datum = denniIndex_(datumVybehu(vybeh));
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1;
  if (n < 1) return 0;
  return list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues().filter(function (r) {
    return String(r[c.id]).charAt(0) === 'H' && r[c.pridano] instanceof Date && denniIndex_(r[c.pridano]) === datum;
  }).length;
}

function upozornitNaHosta_(clen, stav) {
  var nast = nacistNastaveni();
  if (!nast.admin_email || nast.upozornit_na_hosta === 'ne') return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  try {
    MailApp.sendEmail(nast.admin_email, '#BehyLudgery: nový účastník ' + clen.jmeno,
      'Na výběh č. ' + stav.vybeh + ' (' + stav.datum + ') se zapsal/a nový účastník:\n\n' +
      clen.jmeno + ' (' + popisAktivity_(clen.aktivita) + '), ID ' + clen.id + '\n\n' +
      'V listu Členové ho/ji schval (Stav = host_schválen), nebo při duplicitě vyplň „Sloučit do ID“ a Stav = sloučen.\n\n' +
      ss.getUrl());
  } catch (e) {
    Logger.log('E-mail o hostovi se nepodařilo odeslat: ' + e.message);
  }
}

/* ------------------------------------------------------------------ */
/* Výběhy a účasti                                                     */
/* ------------------------------------------------------------------ */

function najitVybeh_(cislo) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy), n = posledniRadek_(list) - 1;
  if (n < 1) return null;
  var data = list.getRange(2, 1, n, SCHEMA.vybehy.sloupce.length).getValues();
  for (var i = 0; i < data.length; i++) {
    if (+data[i][c.cislo] === cislo) {
      var r = data[i], o = { radek: i + 2 };
      SCHEMA.vybehy.sloupce.forEach(function (s, j) { o[s.klic] = r[j]; });
      o.okno_od = casText_(o.okno_od); o.okno_do = casText_(o.okno_do);
      return o;
    }
  }
  return null;
}

/** Když dnešní výběh v listu ještě není, přidá ho na konec. */
function zajistitVybeh_(cislo) {
  if (najitVybeh_(cislo)) return;
  var nast = nacistNastaveni();
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev);
  var c = sloupce_(SCHEMA.vybehy);
  var r = SCHEMA.vybehy.sloupce.map(function () { return ''; });
  r[c.cislo] = cislo; r[c.datum] = datumVybehu(cislo, nast); r[c.stav] = 'konal se';
  r[c.km_beh] = cisloNeboPrazdne_(nast.km_beh_vychozi);
  r[c.km_nw] = jeNw_(cislo, nast) ? cisloNeboPrazdne_(nast.km_nw_vychozi) : '';
  r[c.km_odhad] = true;
  list.getRange(posledniRadek_(list) + 1, 1, 1, r.length).setValues([r]);
}

function kmProVybeh_(cislo, aktivita) {
  var v = najitVybeh_(cislo), nast = nacistNastaveni();
  var km = v ? (aktivita === 'NW' ? v.km_nw : v.km_beh) : '';
  if (km === '' || km === null) km = aktivita === 'NW' ? nast.km_nw_vychozi : nast.km_beh_vychozi;
  return cisloNeboPrazdne_(km);
}

function najitUcast_(vybeh, clenId) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.ucasti.nazev);
  var c = sloupce_(SCHEMA.ucasti), n = posledniRadek_(list) - 1;
  if (n < 1) return null;
  var data = list.getRange(2, 1, n, SCHEMA.ucasti.sloupce.length).getValues();
  for (var i = data.length - 1; i >= 0; i--) {
    if (+data[i][c.vybeh] === vybeh && String(data[i][c.clen]) === clenId) return { aktivita: data[i][c.aktivita] };
  }
  return null;
}

function zapsatUcast_(vybeh, clenId, aktivita, km, ted, poznamka, zdroj, poloha) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.ucasti.nazev);
  var c = sloupce_(SCHEMA.ucasti), n = posledniRadek_(list);
  var max = 0;
  if (n > 1) list.getRange(2, c.id + 1, n - 1, 1).getValues().forEach(function (r) {
    var m = String(r[0]).match(/^U(\d+)$/); if (m) max = Math.max(max, +m[1]);
  });
  var r = SCHEMA.ucasti.sloupce.map(function () { return ''; });
  r[c.id] = 'U' + pad_(max + 1, 5); r[c.vybeh] = vybeh; r[c.clen] = clenId; r[c.aktivita] = aktivita;
  r[c.km] = km; r[c.km_odhad] = true; r[c.zdroj] = zdroj || 'QR'; r[c.cas] = ted; r[c.poznamka] = poznamka || '';
  list.getRange(n + 1, 1, 1, r.length).setValues([r]);
  // Poloha jde do sloupců až za dopočítávanými vzorci (Schema: zaVzorci), vzorce zůstanou netknuté.
  if (poloha) {
    var za = SCHEMA.ucasti.zaVzorci, prvni = SCHEMA.ucasti.sloupce.length + SCHEMA.ucasti.vzorce.length + 1;
    list.getRange(n + 1, prvni, 1, za.length).setValues([za.map(function (s) { return poloha[s.klic] === undefined ? '' : poloha[s.klic]; })]);
  }
}

/* ------------------------------------------------------------------ */
/* Pomocné                                                             */
/* ------------------------------------------------------------------ */

function normalizovatAktivitu_(a) {
  a = String(a || '').trim().toLowerCase();
  if (a === 'běh' || a === 'beh') return 'běh';
  if (a === 'nw' || a === 'nordic walking' || a === 'nordic') return 'NW';
  return null;
}

function popisAktivity_(a) { return a === 'NW' ? 'Nordic walking' : 'běh'; }

/** „17:5“, Date (buňka s časem) nebo „17:05“ → „17:05“. */
function casText_(v) {
  if (v === '' || v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, 'Europe/Prague', 'HH:mm');
  return casHHMM_(v);
}

function casHHMM_(t) {
  var m = String(t).match(/(\d{1,2})[:.](\d{1,2})/);
  return m ? pad_(+m[1], 2) + ':' + pad_(+m[2], 2) : String(t);
}

function cisloNeboPrazdne_(v) {
  if (v === '' || v === null || v === undefined) return '';
  var x = +String(v).replace(',', '.');
  return isNaN(x) ? '' : x;
}

function ted_() { return new Date(); }

function ano_(v) { return v === true || v === 1 || v === '1' || v === 'true' || v === 'ano'; }

/** Pro zkoušky: &cas=2026-12-09T17:10 (pražský čas). Jinak teď. */
function casZParametru_(p) {
  var m = p && String(p.cas || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})$/);
  if (!m) return new Date();
  var utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Posun Prahy proti UTC v daný den (zima +1, léto +2).
  var posun = +Utilities.formatDate(new Date(utc), 'Europe/Prague', 'Z').replace(/^([+-])(\d\d)(\d\d)$/, function (_, s, h, mm) {
    return (s === '-' ? -1 : 1) * (+h * 60 + +mm);
  });
  return new Date(utc - posun * 60000);
}

function chyba_(err) {
  Logger.log(err && err.stack || err);
  var o = { ok: false, kod: 'chyba', zprava: 'Něco se pokazilo, zkus to prosím znovu. Když to nepůjde, řekni trenérovi.' };
  // Chybějící funkce = skoro vždy neúplně nahraný Apps Script (soubor chybí nebo je starý). Řekni to rovnou.
  if (err && err.name === 'ReferenceError') {
    o.kod = 'chyba_nasazeni';
    o.detail = String(err.message || err);
    o.zprava = 'Na serveru chybí část aplikace (' + o.detail + '). Dej prosím vědět správci – zkontroluje to na stránce /behyludgery/kontrola/.';
  }
  return o;
}

/** Otisky nasazených souborů (každý .gs je na posledním řádku zapisuje do VERZE_SOUBORU_). */
function verzeSkriptu_() {
  var o = {};
  if (typeof VERZE_SOUBORU_ !== 'undefined') for (var k in VERZE_SOUBORU_) o[k] = VERZE_SOUBORU_[k];
  return { ok: true, soubory: o };
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Api'] = '6db6842d';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
