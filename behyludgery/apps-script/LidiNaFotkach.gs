/**
 * #BehyLudgery – kolik lidí je na společné fotce běžců a NW (Gemini, AI od Googlu).
 *
 * Noční přepočet (prepocitatUcasti) projde list Fotky: fotky s „Co je na fotce“ = běh / NW,
 * které nejsou skryté a ještě nemají „Lidí na fotce (AI)“, pošle do Gemini a číslo zapíše.
 * Totéž s hlavní fotkou z Disku (Výběhy, Odkaz na fotku) od výběhu gemini_od_vybehu – ta je fotka běžců.
 * Z čísel pak přepočet doplní Odhad z fotek a počty lidí ve Výběhech (viz prepocitatUcasti_).
 *
 * Klíč: Vlastnosti skriptu → gemini_klic (nikdy ne do tabulky ani do repozitáře).
 * Používat jen s placenou verzí Gemini API – pak Google fotky nepoužívá k trénování.
 */

var GEMINI_MAX_NA_BEH = 8;     // fotek za jeden přepočet (pojistka času běhu skriptu)
var GEMINI_MAX_POKUSU = 3;
var GEMINI_ZADANI =
  'Count the people in this group photo from an evening club run (runners or Nordic walkers). ' +
  'Count every person who is at least partly visible: people in the back rows, partly hidden, wearing hoods, hats or headlamps, ' +
  'facing away, or crouching in front. It may be dark and lit by flash or headlamps. Count each person exactly once. ' +
  'Do not count people on posters, screens or reflections. Reply with JSON only: {"lidi": <integer>}.';

/** Vrátí krátké hlášení (prázdné = nic k práci / vypnuto). */
function spocitatLidiNaFotkach_(limit) {
  var nast = nacistNastaveni(), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (String(nast.gemini_pocitat || 'ano').toLowerCase() === 'ne') return '';
  // Úkoly: { url, stav, zapsat(n, stav), chyba(stav) } – fotky z webu (list Fotky) i hlavní fotky z Disku (Výběhy).
  var fotky = [];
  var lf = ss.getSheetByName(SCHEMA.fotky.nazev), zaF = SCHEMA.fotky.sloupce.length + 1;
  nacistFotkyClenu_().forEach(function (f) {
    if (!(f.druh === 'běh' || f.druh === 'NW') || f.stav === 'skryto' || f.lidi !== '' || pokusuGemini_(f.lidiStav) >= GEMINI_MAX_POKUSU) return;
    fotky.push({ url: f.url, stav: f.lidiStav,
      zapsat: function (n, t) { lf.getRange(f.radek, zaF + 1, 1, 2).setValues([[n, t]]); },
      chyba: function (t) { lf.getRange(f.radek, zaF + 2).setValue(t); } });
  });
  hlavniFotkyKPocitani_(nast).forEach(function (x) { fotky.push(x); });
  if (!fotky.length) return '';
  var klic = PropertiesService.getScriptProperties().getProperty('gemini_klic');
  if (!klic) return 'Lidi na fotkách: čeká ' + fotky.length + ' fotek, ale ve Vlastnostech skriptu chybí gemini_klic.';
  var model = String(nast.gemini_model || 'gemini-flash-latest').trim();
  var hotovo = 0, chyb = 0, posledniChyba = '';
  fotky.slice(0, limit || GEMINI_MAX_NA_BEH).forEach(function (f) {
    try {
      var id = idSouboruZOdkazu_(f.url);
      if (!id) throw new Error('fotka nemá odkaz na Drive');
      var n = zeptatSeGemini_(klic, model, obrazekProPocitani_(id));
      f.zapsat(n, 'Gemini ' + Utilities.formatDate(new Date(), 'Europe/Prague', 'd. M. yyyy HH:mm'));
      hotovo++;
    } catch (e) {
      chyb++; posledniChyba = e.message;
      f.chyba('Chyba (pokus ' + (pokusuGemini_(f.stav) + 1) + '/' + GEMINI_MAX_POKUSU + '): ' + String(e.message).substring(0, 150));
    }
  });
  return 'Lidi na fotkách: spočítáno ' + hotovo + (chyb ? ', chyb ' + chyb + ' (' + posledniChyba + ')' : '') +
    (fotky.length > hotovo + chyb ? ', zbývá ' + (fotky.length - hotovo - chyb) + ' na příště' : '') + '.';
}

/** Hlavní fotky z Disku (sloupec Odkaz na fotku ve Výběhách) od výběhu gemini_od_vybehu, ještě nespočítané. Počítají se jako fotka běžců. */
function hlavniFotkyKPocitani_(nast) {
  var od = +String(nast.gemini_od_vybehu === undefined || nast.gemini_od_vybehu === '' ? 206 : nast.gemini_od_vybehu).trim();
  var lv = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.vybehy.nazev), def = SCHEMA.vybehy;
  var n = posledniRadek_(lv) - 1, zaOd = def.sloupce.length + def.vzorce.length + 1, nZa = def.zaVzorci.length;
  if (n < 1 || !(od > 0) || lv.getMaxColumns() < zaOd + nZa - 1) return [];
  var cv = sloupce_(def), data = lv.getRange(2, 1, n, def.sloupce.length).getValues(), za = lv.getRange(2, zaOd, n, nZa).getValues(), o = [];
  data.forEach(function (r, i) {
    var cislo = +r[cv.cislo], lidi = za[i][3], stav = String(za[i][4] || '');
    if (!(cislo >= od) || r[cv.stav] === 'zrušen' || !idSouboruZOdkazu_(r[cv.foto]) || (lidi !== '' && lidi !== null) || pokusuGemini_(stav) >= GEMINI_MAX_POKUSU) return;
    o.push({ url: String(r[cv.foto]), stav: stav,
      zapsat: function (x, t) { lv.getRange(i + 2, zaOd + 3, 1, 2).setValues([[x, t]]); },
      chyba: function (t) { lv.getRange(i + 2, zaOd + 4).setValue(t); } });
  });
  return o;
}

function pokusuGemini_(stav) {
  var m = String(stav || '').match(/pokus (\d+)/);
  return m ? +m[1] : 0;
}

/** Typ obrázku podle prvních bajtů (náhled z Drivu je JPEG; když náhled ještě není, přijde originál – PNG, WEBP, HEIC z mobilu). */
function mimeZBase64_(data) {
  var z = String(data).substring(0, 16);
  if (z.indexOf('/9j/') === 0) return 'image/jpeg';
  if (z.indexOf('iVBOR') === 0) return 'image/png';
  if (z.indexOf('UklGR') === 0) return 'image/webp';
  if (/^AAAA..Z0eX/.test(z)) return 'image/heic';   // „ftyp“ kontejner (HEIC z iPhonu)
  return 'image/jpeg';
}

/** Fotka zmenšená na 1600 px (náhled z Drivu), base64. */
function obrazekProPocitani_(id) { return stahnoutNahled_(id, 1600); }

/** Jedna fotka → počet lidí (celé číslo). Při chybě vyhodí výjimku s lidskou hláškou. */
function zeptatSeGemini_(klic, model, data) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  var telo = {
    contents: [{ parts: [{ text: GEMINI_ZADANI }, { inline_data: { mime_type: mimeZBase64_(data), data: data } }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json',
      responseSchema: { type: 'OBJECT', properties: { lidi: { type: 'INTEGER' } }, required: ['lidi'] } }
  };
  var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': klic },
    payload: JSON.stringify(telo), muteHttpExceptions: true });
  var kod = r.getResponseCode(), text = r.getContentText(), o;
  try { o = JSON.parse(text); } catch (e) { throw new Error('Gemini vrátil nečitelnou odpověď (HTTP ' + kod + ')'); }
  if (kod !== 200) throw new Error('Gemini HTTP ' + kod + ': ' + ((o.error && o.error.message) || '').substring(0, 120));
  var c = o.candidates && o.candidates[0], casti = (c && c.content && c.content.parts) || [];
  var odpoved = casti.map(function (x) { return x.text || ''; }).join('').trim();
  var n;
  try { n = JSON.parse(odpoved).lidi; } catch (e) { var m = odpoved.match(/\d+/); n = m ? +m[0] : NaN; }
  n = Math.round(+n);
  if (!(n >= 0 && n <= 300)) throw new Error('Gemini nevrátil počet lidí' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
  return n;
}

/** Menu Fotky: spočítat teď (i jako zkouška klíče) a hned přepočítat počty. */
function spocitatLidiMenu() {
  if (!PropertiesService.getScriptProperties().getProperty('gemini_klic'))
    return oznamit_('Chybí klíč Gemini.\n\nApps Script → Nastavení projektu (ozubené kolo) → Vlastnosti skriptu → Přidat:\nnázev gemini_klic, hodnota = klíč z aistudio.google.com.');
  var t = spocitatLidiNaFotkach_(20) || 'Žádná společná fotka (běh / NW ani hlavní fotka z Disku) nečeká na spočítání.';
  var zamek = LockService.getScriptLock(); zamek.waitLock(30000);
  try { t += '\n\n' + prepocitatUcasti_(); } finally { zamek.releaseLock(); }
  oznamit_(t);
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['LidiNaFotkach'] = '0624be50';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
