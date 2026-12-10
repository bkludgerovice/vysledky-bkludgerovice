/**
 * #BehyLudgery – napojení na Stravu.
 *
 * Člen si na svém profilu propojí Stravu. Po středě mu stránka zápisu nabídne km ze Stravy
 * („Strava: 8,4 km – Použít“) – vidí je jen on (podmínky Stravy) a uloží je jako svůj vlastní zápis km.
 * Ze Stravy se nic dalšího neukládá: jen tokeny pro přístup (vlastnosti skriptu, vidí je jen editoři).
 *
 * GET  ?akce=strava&clen=M001[&klic=…][&jenStav=1]  – je Strava zapnutá / propojená, návrhy km
 * GET  ?akce=stravaStart&clen=M001[&zpet=zapis]    – adresa pro přihlášení do Stravy
 * GET  ?state=…&code=…                              – Strava vrací uživatele po přihlášení (HTML stránka)
 * POST {akce:'stravaOdpojit', clen, klic}
 *
 * Client ID a Secret: menu #BehyLudgery → Nastavit Stravu (uloží se do vlastností skriptu, nikdy do repozitáře).
 */

var STRAVA_AUTH = 'https://www.strava.com/oauth/authorize';
var STRAVA_TOKEN = 'https://www.strava.com/oauth/token';
var STRAVA_DEAUTH = 'https://www.strava.com/oauth/deauthorize';
var STRAVA_API = 'https://www.strava.com/api/v3';
var STRAVA_WEB = 'https://vysledky.bkludgerovice.cz/behyludgery/';
var STRAVA_TYPY = { Run: 1, TrailRun: 1, Walk: 1, Hike: 1 };
var STRAVA_OKNO_OD = 16 * 60, STRAVA_OKNO_DO = 20 * 60 + 30;   // začátek aktivity ve středu (místní čas)
var STRAVA_CACHE_S = 300;

function stravaKlient_() {
  var pr = PropertiesService.getScriptProperties();
  var id = pr.getProperty('strava_client_id'), secret = pr.getProperty('strava_client_secret');
  return id && secret ? { id: id, secret: secret } : null;
}

function stravaUlozeny_(clenId) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('strava_' + clenId) || 'null'); } catch (e) { return null; }
}
function stravaUlozit_(clenId, o) { PropertiesService.getScriptProperties().setProperty('strava_' + clenId, JSON.stringify(o)); }
function stravaSmazat_(clenId) {
  PropertiesService.getScriptProperties().deleteProperty('strava_' + clenId);
  CacheService.getScriptCache().remove('strava-navrhy-' + clenId);
}

function stravaClen_(id) {
  var c = najitClena_(String(id || '').trim());
  return c && (c.stav === 'člen' || c.stav === 'host_schválen' || c.stav === 'host_čeká') ? c : null;
}

/** Adresa pro „Propojit se Stravou“. Stav (state) platí 15 minut a nese, kdo se propojuje. */
function stravaStart_(p) {
  var k = stravaKlient_();
  if (!k) return { ok: false, kod: 'nenastaveno', zprava: 'Strava zatím není zapnutá.' };
  var clen = stravaClen_(p.clen);
  if (!clen) return { ok: false, kod: 'neznamy_clen', zprava: 'Nejdřív si vyber své jméno.' };
  var stav = Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('strava-stav-' + stav, JSON.stringify({ clen: clen.id, zpet: p.zpet === 'zapis' ? 'zapis' : 'profil' }), 900);
  var url = STRAVA_AUTH + '?client_id=' + encodeURIComponent(k.id) + '&response_type=code&approval_prompt=auto&scope=activity%3Aread' +
    '&redirect_uri=' + encodeURIComponent(ScriptApp.getService().getUrl()) + '&state=' + stav;
  return { ok: true, url: url };
}

/** Strava vrátí člověka sem (?state&code nebo ?error). Vymění kód za tokeny a pošle ho zpět na web. */
function stravaNavrat_(p) {
  var c = CacheService.getScriptCache(), s = null;
  try { s = JSON.parse(c.get('strava-stav-' + p.state) || 'null'); } catch (e) {}
  if (!s) return stravaStranka_('Odkaz vypršel', 'Propojení trvalo moc dlouho. Zkus to prosím znovu z profilu.', STRAVA_WEB + 'profil/');
  c.remove('strava-stav-' + p.state);
  var zpet = STRAVA_WEB + s.zpet + '/?id=' + encodeURIComponent(s.clen);
  if (p.error) return stravaStranka_('Propojení zrušeno', 'Nic se nepropojilo. Kdykoli to můžeš zkusit znovu.', zpet);
  if (String(p.scope || '').indexOf('activity:read') < 0)
    return stravaStranka_('Chybí povolení', 'Bez povolení „číst aktivity“ ti km nabídnout nemůžu. Zkus to znovu a políčko nech zaškrtnuté.', zpet);
  var k = stravaKlient_();
  if (!k) return stravaStranka_('Strava není zapnutá', 'Řekni trenérovi.', zpet);
  var r = UrlFetchApp.fetch(STRAVA_TOKEN, { method: 'post', muteHttpExceptions: true,
    payload: { client_id: k.id, client_secret: k.secret, code: String(p.code || ''), grant_type: 'authorization_code' } });
  var text = r.getContentText(), j = null;
  try { j = JSON.parse(text); } catch (e) {}
  if (r.getResponseCode() !== 200 || !j || !j.access_token) {
    Logger.log('Strava token: ' + r.getResponseCode() + ' ' + text);
    if (/limit/i.test(text)) return stravaStranka_('Strava zatím nepustí víc lidí',
      'Naše aplikace ve Stravě zatím smí mít jen pár propojených lidí – čekáme, až ji Strava schválí pro celý klub. Dáme vědět!', zpet);
    return stravaStranka_('Nepovedlo se', 'Strava propojení nepotvrdila. Zkus to prosím za chvíli znovu.', zpet);
  }
  var klic = Utilities.getUuid().replace(/-/g, '');
  stravaUlozit_(s.clen, { a: j.athlete && j.athlete.id || '', at: j.access_token, rt: j.refresh_token, exp: j.expires_at, k: klic, od: new Date().toISOString() });
  CacheService.getScriptCache().remove('strava-navrhy-' + s.clen);
  return stravaStranka_('Propojeno se Stravou ✓', 'Po středečním výběhu ti na stránce zápisu nabídnu km ze Stravy. Vidíš je jen ty.',
    zpet + '&strava=ok#strava=' + klic);
}

function stravaStranka_(nadpis, text, odkaz) {
  var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var html = '<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font-family:Barlow,Arial,sans-serif;background:#f6f3f2;color:#1d1a19;margin:0;padding:40px 16px;text-align:center}' +
    'h1{font-size:26px;margin:0 0 12px}p{font-size:17px;line-height:1.45;max-width:420px;margin:0 auto 24px}' +
    'a{display:inline-block;background:#c71720;color:#fff;font-weight:700;font-size:18px;padding:14px 26px;border-radius:999px;text-decoration:none}</style></head>' +
    '<body><h1>' + esc(nadpis) + '</h1><p>' + esc(text) + '</p><a href="' + esc(odkaz) + '" target="_top">Zpět na #BehyLudgery →</a>' +
    '<script>try{window.top.location.href=' + JSON.stringify(odkaz).replace(/</g, '\\u003c') + '}catch(e){}</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('#BehyLudgery – Strava')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Platný přístupový token (případně obnovený). null = propojení už neplatí (člověk ho ve Stravě zrušil). */
function stravaToken_(clenId, u) {
  if (u.exp && u.exp - 300 > Date.now() / 1000) return u.at;
  var k = stravaKlient_(); if (!k) return null;
  var r = UrlFetchApp.fetch(STRAVA_TOKEN, { method: 'post', muteHttpExceptions: true,
    payload: { client_id: k.id, client_secret: k.secret, grant_type: 'refresh_token', refresh_token: u.rt } });
  var j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() === 200 && j && j.access_token) {
    u.at = j.access_token; u.rt = j.refresh_token || u.rt; u.exp = j.expires_at;
    stravaUlozit_(clenId, u);
    return u.at;
  }
  if (r.getResponseCode() === 400 || r.getResponseCode() === 401) stravaSmazat_(clenId);
  return null;
}

/** Účasti člena, u kterých jsou km jen odhadem a ještě se dají upravit. */
function stravaKandidati_(clen, ted) {
  var nast = nacistNastaveni(), ids = idStejnehoClena_(clen), u = nacistUcasti_(), c = u.c, o = [];
  u.data.forEach(function (r) {
    if (!ids[String(r[c.clen])] || !r[c.id]) return;
    var vybeh = +r[c.vybeh], km = cisloNeboPrazdne_(r[c.km]);
    if (!(vybeh > 0) || !lzeUpravitKm_(vybeh, ted, nast) || !(r[c.km_odhad] === true || km === '')) return;
    o.push({ ucast: String(r[c.id]), vybeh: vybeh, datum: Utilities.formatDate(datumVybehu(vybeh, nast), 'Europe/Prague', 'yyyy-MM-dd') });
  });
  return o;
}

function stravaNavrhy_(p, ted) {
  var zapnuto = !!stravaKlient_(), clen = stravaClen_(p.clen);
  var o = { ok: true, zapnuto: zapnuto, propojeno: false, navrhy: [] };
  if (!zapnuto || !clen) return o;
  var u = stravaUlozeny_(clen.id);
  if (!u || !p.klic || String(p.klic) !== u.k) return o;
  o.propojeno = true;
  if (ano_(p.jenStav)) return o;

  var cache = CacheService.getScriptCache(), klicCache = 'strava-navrhy-' + clen.id, ulozene = cache.get(klicCache);
  if (ulozene) { o.navrhy = JSON.parse(ulozene); return o; }
  var kand = stravaKandidati_(clen, ted);
  if (!kand.length) { cache.put(klicCache, '[]', STRAVA_CACHE_S); return o; }

  var token = stravaToken_(clen.id, u);
  if (!token) { o.propojeno = false; return o; }
  var od = kand.reduce(function (m, k) { return k.datum < m ? k.datum : m; }, kand[0].datum);
  var after = Math.floor(new Date(od + 'T00:00:00Z').getTime() / 1000) - 86400;
  var r = UrlFetchApp.fetch(STRAVA_API + '/athlete/activities?per_page=60&after=' + after,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() === 401) { stravaSmazat_(clen.id); o.propojeno = false; return o; }
  if (r.getResponseCode() !== 200) { Logger.log('Strava aktivity: ' + r.getResponseCode()); o.zprava = 'Strava teď neodpovídá, zkus to později.'; return o; }
  var akt = []; try { akt = JSON.parse(r.getContentText()) || []; } catch (e) {}

  kand.forEach(function (k) {
    var nej = null;
    akt.forEach(function (a) {
      var typ = a.sport_type || a.type, l = String(a.start_date_local || '');
      if (!STRAVA_TYPY[typ] || l.slice(0, 10) !== k.datum || !(a.distance > 0)) return;
      var min = +l.slice(11, 13) * 60 + +l.slice(14, 16);
      if (min < STRAVA_OKNO_OD || min > STRAVA_OKNO_DO) return;
      if (!nej || a.distance > nej.distance) nej = a;
    });
    if (nej) {
      var km = Math.round(nej.distance / 100) / 10;
      if (km >= KM_MIN && km <= KM_MAX)
        o.navrhy.push({ ucast: k.ucast, vybeh: k.vybeh, km: km, cas: String(nej.start_date_local).slice(11, 16),
          typ: nej.sport_type === 'Walk' || nej.sport_type === 'Hike' || nej.type === 'Walk' || nej.type === 'Hike' ? 'chůze' : 'běh' });
    }
  });
  cache.put(klicCache, JSON.stringify(o.navrhy), STRAVA_CACHE_S);
  return o;
}

function stravaOdpojit_(p, test) {
  var clen = stravaClen_(p.clen), u = clen && stravaUlozeny_(clen.id);
  if (!u || !p.klic || String(p.klic) !== u.k) return { ok: false, kod: 'klic', zprava: 'Propojení se Stravou jsem nenašel.' };
  if (test) return { ok: true, test: true, zprava: 'ZKOUŠKA – nic se neodpojilo.' };
  try { UrlFetchApp.fetch(STRAVA_DEAUTH, { method: 'post', muteHttpExceptions: true, payload: { access_token: u.at } }); } catch (e) {}
  stravaSmazat_(clen.id);
  return { ok: true, zprava: 'Strava je odpojená. Žádné údaje ze Stravy u nás nezůstaly.' };
}

/* ---------- menu ---------- */

function stravaNastavit() {
  var ui = SpreadsheetApp.getUi();
  var a = ui.prompt('Strava – Client ID', 'Najdeš na strava.com/settings/api (číslo „Client ID“).', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var id = a.getResponseText().trim();
  var b = ui.prompt('Strava – Client Secret', 'Na stejné stránce klepni u „Client Secret“ na „Show“ a zkopíruj ho sem. Uloží se jen do vlastností skriptu.', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  var secret = b.getResponseText().trim();
  if (!/^\d+$/.test(id) || secret.length < 20) return ui.alert('Tohle nevypadá správně (Client ID je číslo, Secret dlouhý kód). Nic jsem neuložil.');
  PropertiesService.getScriptProperties().setProperties({ strava_client_id: id, strava_client_secret: secret });
  ui.alert('Strava je zapnutá ✓\n\nVe Stravě musí být „Authorization Callback Domain“ = script.google.com.\n\nTeď si na webu otevři svůj profil a klepni na „Propojit se Stravou“.');
}

function stravaPrehled() {
  var pr = PropertiesService.getScriptProperties().getProperties(), jmena = [];
  Object.keys(pr).forEach(function (k) {
    var m = k.match(/^strava_(M\d+|H\d+|[A-Z]\d+)$/); if (!m) return;
    var c = najitClena_(m[1]); jmena.push(c ? c.jmeno : m[1]);
  });
  oznamit_((stravaKlient_() ? 'Strava je zapnutá.' : 'Strava není nastavená – menu Nastavit Stravu.') +
    '\n\nPropojeno: ' + jmena.length + (jmena.length ? '\n' + jmena.sort().join('\n') : ''));
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Strava'] = '41847ea2';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
