/**
 * #BehyLudgery – odkazy na fotky z výběhů z Google Drive.
 *
 * Projde složku z Nastavení (fotky_slozka_id) včetně podsložek. Soubor
 * pojmenovaný číslem výběhu (57.jpg) se zapíše do sloupce „Odkaz na fotku“
 * v listu Výběhy. Další fotky téhož výběhu (96a.jpg, 96b.jpg, nebo stejné číslo
 * v jiné podsložce) se zapíšou do listu Fotky jako schválené.
 * Ostatní soubory (IMG_1234.jpg…) se jen vypíšou. Nic se nepřepisuje ani nemaže.
 * Spouští se z menu a automaticky s nočním přepočtem (21:00 a 2:00, viz prepocitatUcasti).
 */

var FOTKA_NAZEV = /^(\d{1,4})([a-z])?\.(jpe?g|png|heic|webp)$/i;

/** Menu: s podrobným hlášením. */
function doplnitFotkyZDrive() { return oznamit_(doplnitFotkyZDrive_(false)); }

/** Vrátí text hlášení. kratce = jen souhrn (pro noční přepočet), bez seznamu výběhů bez fotky. */
function doplnitFotkyZDrive_(kratce) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var nast = nacistNastaveni();
  if (!nast.fotky_slozka_id) return 'V Nastavení chybí fotky_slozka_id.';

  var slozka;
  try {
    slozka = DriveApp.getFolderById(nast.fotky_slozka_id);
  } catch (e) {
    return 'Ke složce s fotkami nemám přístup. Nasdílej ji účtu, pod kterým běží tento skript ' +
      '(stačí „Čtenář“), nebo zkontroluj fotky_slozka_id v Nastavení.\n\n' + e.message;
  }

  // Posbírat soubory: { číslo: [ {id, nazev, pismeno, url} ] }
  var podleCisla = {}, ostatni = [];
  projitSlozku_(slozka, function (f) {
    var m = f.getName().match(FOTKA_NAZEV);
    if (!m) { ostatni.push(f.getName()); return; }
    var cislo = +m[1];
    (podleCisla[cislo] = podleCisla[cislo] || []).push({
      id: f.getId(), nazev: f.getName(), pismeno: (m[2] || '').toLowerCase(),
      url: 'https://drive.google.com/file/d/' + f.getId() + '/view'
    });
  });
  Object.keys(podleCisla).forEach(function (k) {
    podleCisla[k].sort(function (a, b) { return a.pismeno < b.pismeno ? -1 : a.pismeno > b.pismeno ? 1 : 0; });
  });

  // Hlavní fotka do listu Výběhy (jen do prázdné buňky).
  var vy = ss.getSheetByName(SCHEMA.vybehy.nazev), cv = sloupce_(SCHEMA.vybehy);
  var n = posledniRadek_(vy) - 1;
  if (n < 1) return 'List Výběhy je prázdný. Nejdřív spusť „Vygenerovat výběhy do dneška“.';
  var sloupecFoto = vy.getRange(2, cv.foto + 1, n, 1).getValues();
  var cisla = vy.getRange(2, cv.cislo + 1, n, 1).getValues();
  var zapsanoHlavnich = 0, bezFotky = [], pouzite = {};
  cisla.forEach(function (r, i) {
    var cislo = +r[0];
    if (!cislo) return;
    var soubory = podleCisla[cislo];
    if (!soubory) { if (!sloupecFoto[i][0]) bezFotky.push(cislo); return; }
    var existujici = String(sloupecFoto[i][0]);
    if (!existujici) {
      sloupecFoto[i][0] = soubory[0].url;
      pouzite[soubory[0].id] = true;
      zapsanoHlavnich++;
    } else {
      soubory.forEach(function (s) { if (existujici.indexOf(s.id) >= 0) pouzite[s.id] = true; });
    }
  });
  if (zapsanoHlavnich) vy.getRange(2, cv.foto + 1, n, 1).setValues(sloupecFoto);

  // Další fotky do listu Fotky (bez duplicit podle ID souboru).
  var fl = ss.getSheetByName(SCHEMA.fotky.nazev), cf = sloupce_(SCHEMA.fotky);
  var nf = posledniRadek_(fl) - 1;
  var stavajici = nf > 0 ? fl.getRange(2, 1, nf, SCHEMA.fotky.sloupce.length).getValues() : [];
  var znamaId = {}, maxId = 0;
  stavajici.forEach(function (r) {
    var m = String(r[cf.url]).match(/\/d\/([^/]+)/);
    if (m) znamaId[m[1]] = true;
    var k = String(r[cf.id]).match(/^F(\d+)$/);
    if (k) maxId = Math.max(maxId, +k[1]);
  });
  var nove = [], ted = new Date();
  Object.keys(podleCisla).forEach(function (k) {
    podleCisla[k].forEach(function (s) {
      if (pouzite[s.id] || znamaId[s.id]) return;
      var r = SCHEMA.fotky.sloupce.map(function () { return ''; });
      r[cf.id] = 'F' + pad_(++maxId, 4);
      r[cf.vybeh] = +k;
      r[cf.autor] = 'admin';
      r[cf.url] = s.url;
      r[cf.stav] = 'schváleno';
      r[cf.nahrano] = ted;
      r[cf.poznamka] = 'Drive: ' + s.nazev;
      nove.push(r);
    });
  });
  if (nove.length) fl.getRange(nf + 2, 1, nove.length, nove[0].length).setValues(nove);

  var zprava = [
    'Doplněno hlavních fotek do listu Výběhy: ' + zapsanoHlavnich + '.',
    'Dalších fotek do listu Fotky: ' + nove.length + '.'
  ];
  if (kratce) return 'Fotky z Drivu: hlavních ' + zapsanoHlavnich + ', dalších ' + nove.length +
    (ostatni.length ? ', bez čísla v názvu ' + ostatni.length : '') + '.';
  if (bezFotky.length) zprava.push('Bez fotky jsou výběhy č.: ' + bezFotky.join(', ') + '.');
  if (ostatni.length) zprava.push('Soubory bez čísla výběhu v názvu (' + ostatni.length + '), např.: ' +
    ostatni.slice(0, 8).join(', ') + (ostatni.length > 8 ? ' …' : '') +
    '\nPřejmenuj je na číslo výběhu (např. 58.jpg) a spusť znovu.');
  return zprava.join('\n');
}

function projitSlozku_(slozka, fn) {
  var soubory = slozka.getFiles();
  while (soubory.hasNext()) fn(soubory.next());
  var podslozky = slozka.getFolders();
  while (podslozky.hasNext()) projitSlozku_(podslozky.next(), fn);
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['FotkyDrive'] = 'df48a36e';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
