/**
 * #BehyLudgery – připomínka kilometrů e-mailem.
 *
 * Ve středu večer (Nastavení: pripominka_cas, výchozí 20:00) dostane e-mail každý, kdo se na dnešní
 * výběh zapsal, má v listu Členové e-mail a ještě nedoplnil skutečné km (má jen odhad).
 * Vypnout jde v Nastavení: pripominka_zapnuta = ne. Kdo připomínky nechce, odpoví na e-mail
 * a admin mu smaže e-mail v listu Členové.
 * Každý výběh se připomíná jen jednou (vlastnost pripominka_<číslo>).
 */

var PRIPOMINKA_ODKAZ = 'https://vysledky.bkludgerovice.cz/behyludgery/zapis/';
var EMAIL_VZOR = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Komu připomenout: [{id, jmeno, email, km, aktivita}]. E-maily jen odsud, nikdy do API. */
function komuPripomenoutKm_(cislo) {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1, lide = {};
  if (n > 0) list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues().forEach(function (r) {
    var email = String(r[c.email] || '').trim();
    if (r[c.id] && r[c.stav] !== 'sloučen' && EMAIL_VZOR.test(email))
      lide[String(r[c.id])] = { id: String(r[c.id]), jmeno: String(r[c.jmeno]).trim(), email: email };
  });
  var u = nacistUcasti_(), cu = u.c, o = [], uz = {};
  u.data.forEach(function (r) {
    var clen = lide[String(r[cu.clen])];
    if (+r[cu.vybeh] !== cislo || !clen || uz[clen.id]) return;
    if (!(r[cu.km_odhad] === true || r[cu.km] === '')) return;   // skutečné km už má
    uz[clen.id] = true;
    o.push({ id: clen.id, jmeno: clen.jmeno, email: clen.email, km: r[cu.km], aktivita: r[cu.aktivita] === 'NW' ? 'NW' : 'běh' });
  });
  return o;
}

/** Text e-mailu: {predmet, text, html}. */
function textPripominky_(x, cislo) {
  var nw = x.aktivita === 'NW', jm = osloveni_(x.jmeno) || x.jmeno;
  var sloveso = nw ? podleRodu_(x.jmeno, 'ušel', 'ušla') : podleRodu_(x.jmeno, 'uběhl', 'uběhla');
  var zapsal = podleRodu_(x.jmeno, 'zapsal', 'zapsala');
  var odhad = x.km !== '' && x.km !== null ? 'Zatím máš zapsaný odhad ' + String(x.km).replace('.', ',') + ' km.' : 'Kilometry zatím zapsané nemáš.';
  var predmet = 'Kolik jsi dnes ' + sloveso + '? 🏃 #BehyLudgery';
  var text = 'Ahoj ' + jm + ',\n\ndíky za dnešní výběh č. ' + cislo + '! ' + odhad + '\n' +
    'Kolik to bylo doopravdy? Doplň to z hodinek nebo aplikace, klidně do 7 dní:\n\n' + PRIPOMINKA_ODKAZ + '\n\n' +
    'Nejlíp v telefonu, ve kterém ses ' + zapsal + ' – pamatuje si tvé jméno.\n\n' +
    'Sportu zdar,\nBK Ludgeřovice\n\n—\nPřipomínky nechceš? Stačí odpovědět na tento e-mail.';
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#111">' +
    '<p>Ahoj ' + jm + ',</p><p>díky za dnešní výběh č. ' + cislo + '! ' + odhad + '<br>Kolik to bylo doopravdy? Doplň to z hodinek nebo aplikace, klidně do 7 dní.</p>' +
    '<p><a href="' + PRIPOMINKA_ODKAZ + '" style="display:inline-block;background:#DB131E;color:#fff;font-weight:bold;text-decoration:none;padding:11px 18px;border-radius:4px">Doplnit kilometry</a></p>' +
    '<p style="color:#5d5857;font-size:13px">Nejlíp v telefonu, ve kterém ses ' + zapsal + ' – pamatuje si tvé jméno.</p>' +
    '<p>Sportu zdar,<br><b>BK Ludgeřovice</b></p>' +
    '<p style="color:#8a8483;font-size:12px">Připomínky nechceš? Stačí odpovědět na tento e-mail.</p></div>';
  return { predmet: predmet, text: text, html: html };
}

/** Odeslání pro daný čas. Vrátí text pro log / menu. */
function pripomenoutKm_(ted, vynutit) {
  var nast = nacistNastaveni();
  if (nast.pripominka_zapnuta === 'ne') return 'Připomínky jsou v Nastavení vypnuté.';
  var den = Utilities.formatDate(ted, 'Europe/Prague', 'yyyy-MM-dd'), cislo = cisloVybehuProDatum(den, nast);
  if (!cislo) return 'Dnes není výběh.';
  var v = najitVybeh_(cislo);
  if (v && v.stav === 'zrušen') return 'Výběh č. ' + cislo + ' je zrušený.';
  var pr = PropertiesService.getScriptProperties(), klic = 'pripominka_' + cislo;
  if (pr.getProperty(klic) && !vynutit) return 'Připomínka k výběhu č. ' + cislo + ' už odešla.';

  var komu = komuPripomenoutKm_(cislo), poslano = 0, chyby = 0;
  var zbyva = typeof MailApp.getRemainingDailyQuota === 'function' ? MailApp.getRemainingDailyQuota() : 1e9;
  komu.forEach(function (x) {
    if (poslano >= zbyva) { chyby++; return; }
    var t = textPripominky_(x, cislo);
    var volby = { name: 'BK Ludgeřovice – #BehyLudgery', htmlBody: t.html };
    if (nast.admin_email) volby.replyTo = nast.admin_email;
    try { MailApp.sendEmail(x.email, t.predmet, t.text, volby); poslano++; }
    catch (e) { chyby++; Logger.log('Připomínka pro ' + x.id + ' neodešla: ' + e.message); }
  });
  pr.setProperty(klic, Utilities.formatDate(ted, 'Europe/Prague', 'd. M. yyyy HH:mm') + ' – ' + poslano);
  return 'Připomínka km k výběhu č. ' + cislo + ': odesláno ' + poslano + (chyby ? ', neodešlo ' + chyby : '') + '.';
}

/** Spouští časovač ve středu večer. */
function pripomenoutKm() { Logger.log(pripomenoutKm_(ted_(), false)); }

/** Menu: časovač každou středu v hodinu z Nastavení (pripominka_cas). */
function zapnoutPripominkyKm() {
  var nast = nacistNastaveni(), h = parseInt(String(nast.pripominka_cas || '20').split(':')[0], 10);
  if (!(h >= 0 && h <= 23)) h = 20;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'pripomenoutKm') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('pripomenoutKm').timeBased().onWeekDay(ScriptApp.WeekDay.WEDNESDAY).atHour(h)
    .inTimezone('Europe/Prague').create();
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev), c = sloupce_(SCHEMA.clenove);
  var n = posledniRadek_(list) - 1, sEmailem = 0;
  if (n > 0) list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues().forEach(function (r) {
    if (r[c.id] && r[c.stav] !== 'sloučen' && EMAIL_VZOR.test(String(r[c.email] || '').trim())) sEmailem++;
  });
  oznamit_('Připomínky km zapnuté ✓\nKaždou středu mezi ' + h + ':00 a ' + (h + 1) + ':00 dostane e-mail, kdo se zapsal a ještě nedoplnil skutečné km.\n\n' +
    'E-mail má v listu Členové ' + sEmailem + ' lidí. Hosté bez e-mailu připomínku nedostanou.' +
    (nast.pripominka_zapnuta === 'ne' ? '\n\nPOZOR: v Nastavení je pripominka_zapnuta = ne, nic neodejde.' : '') +
    '\n\nUkázku si pošli přes menu „Poslat mi ukázku připomínky km“.');
}

/** Menu: ukázka na admin_email. */
function ukazkaPripominkyKm() {
  var nast = nacistNastaveni();
  if (!nast.admin_email) return oznamit_('V Nastavení chybí admin_email.');
  var t = textPripominky_({ jmeno: 'Jana Zkušební', km: 8, aktivita: 'běh' }, cisloVybehuProDatum(
    Utilities.formatDate(ted_(), 'Europe/Prague', 'yyyy-MM-dd'), nast) || 206);
  MailApp.sendEmail(nast.admin_email, '[UKÁZKA] ' + t.predmet, t.text, { name: 'BK Ludgeřovice – #BehyLudgery', htmlBody: t.html });
  oznamit_('Ukázka odeslána na ' + nast.admin_email + '.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Pripominky'] = '4e83d241';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
