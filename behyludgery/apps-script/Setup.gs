/**
 * #BehyLudgery – založení a údržba Google Sheetu (Fáze 1).
 *
 * Použití: v prázdném Google Sheetu Rozšíření → Apps Script, vložit soubory
 * Schema.gs a Setup.gs, uložit, obnovit tabulku. V tabulce se objeví menu
 * „#BehyLudgery“. Funkce jsou opakovatelné: nic nesmažou, jen doplní, co chybí.
 */

function onOpen() {
  // Kopie-záloha (má list „_Vlastnosti skriptu“, viz Zaloha.gs) dostane jen vysvětlení, ať se v ní nic nespouští.
  if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName('_Vlastnosti skriptu')) {
    SpreadsheetApp.getUi().createMenu('#BehyLudgery – ZÁLOHA').addItem('Co je tahle tabulka?', 'oZaloze').addToUi();
    return;
  }
  var ui = SpreadsheetApp.getUi();
  // Podmenu, ať se menu vejde na obrazovku. Běžně stačí hlavní položky nahoře.
  var clenove = ui.createMenu('Členové a klíče')
    .addItem('Doplnit ID a výchozí hodnoty členům', 'doplnitIdClenum')
    .addItem('Zkontrolovat seznam členů', 'zkontrolovatClenyMenu')
    .addItem('Vydat nový klíč členovi (kód pro telefon)…', 'vydatKlicMenu')
    .addItem('Zneplatnit klíč členovi…', 'zneplatnitKlicMenu');
  var fotky = ui.createMenu('Fotky')
    .addItem('Spočítat lidi na fotkách teď (Gemini)', 'spocitatLidiMenu')
    .addItem('Doplnit odkazy na fotky z Google Drive', 'doplnitFotkyZDrive')
    .addItem('Vyzkoušet fotky na webu', 'vyzkousetNahledFotky')
    .addItem('Vyzkoušet fotky od členů', 'vyzkousetFotkyClenu')
    .addItem('Povolit Claudovi stáhnout fotky (3 hodiny)', 'povolitStazeniFotek')
    .addItem('Zrušit klíč pro fotky', 'zrusitKlicFotek');
  var auto = ui.createMenu('Automatické úlohy')
    .addItem('Zapnout automatický přepočet (21:00 a 2:00)', 'zapnoutAutomatickyPrepocet')
    .addItem('Zapnout připomínky km e-mailem (středa večer)', 'zapnoutPripominkyKm')
    .addItem('Zapnout automatické zálohy (čtvrtek 3:00)', 'zapnoutAutomatickeZalohy')
    .addItem('Poslat mi ukázku připomínky km', 'ukazkaPripominkyKm');
  var servis = ui.createMenu('Servis')
    .addItem('Založit / opravit strukturu', 'zalozitStrukturu')
    .addItem('Vygenerovat výběhy do dneška', 'vygenerovatVybehy')
    .addItem('Stáhnout počasí k výběhům (i historii)', 'stahnoutPocasiMenu')
    .addItem('Nahrát data za rok 2023', 'nahratRok2023')
    .addItem('Obnovit list Losování', 'obnovitPrehledLosovaniMenu')
    .addSeparator()
    .addItem('Obnovit ze zálohy…', 'obnovitZeZalohy');
  ui.createMenu('#BehyLudgery')
    .addItem('Přepočítat účasti a počty', 'prepocitatUcastiMenu')
    .addItem('Schválit čekající hosty', 'schvalitHosty')
    .addSeparator()
    .addItem('Zapnout režim trenéra (nový klíč)', 'zapnoutRezimTrenera')
    .addItem('Vypnout režim trenéra', 'vypnoutRezimTrenera')
    .addSeparator()
    .addItem('Zálohovat teď', 'zalohovatTed')
    .addItem('Vylosovat výherce kvartálu', 'vylosovatVyherce')
    .addSeparator()
    .addSubMenu(clenove)
    .addSubMenu(fotky)
    .addSubMenu(auto)
    .addSubMenu(servis)
    .addToUi();
}

/** Založí chybějící listy, hlavičky, formáty a výchozí data. Nic nemaže. */
function zalozitStrukturu() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Europe/Prague');
  var zprava = [];

  PORADI_LISTU.forEach(function (klic, i) {
    var def = SCHEMA[klic];
    var list = ss.getSheetByName(def.nazev);
    if (!list) {
      list = ss.insertSheet(def.nazev, i);
      zprava.push('Založen list ' + def.nazev + '.');
    }
    var hlavicka = zalozitHlavicku_(list, def);
    if (hlavicka) zprava.push(hlavicka);
    nastavitFormaty_(list, def);
    list.setTabColor(def.barva);
  });

  // Výchozí obsah jen do prázdných listů (případně doplnit chybějící klíče Nastavení).
  doplnitUkazky_(ss);
  var noveKlice = doplnitNastaveni_(ss.getSheetByName(SCHEMA.nastaveni.nazev));
  if (noveKlice) zprava.push('Do Nastavení doplněno klíčů: ' + noveKlice + '.');
  var noveOdznaky = doplnitOdznaky_(ss.getSheetByName(SCHEMA.odznaky.nazev));
  if (noveOdznaky) zprava.push('Do Odznaků doplněno: ' + noveOdznaky + '.');

  // Výchozí prázdný „List 1“ odstranit, pokud je opravdu prázdný.
  ['List 1', 'Sheet1', 'List1'].forEach(function (n) {
    var l = ss.getSheetByName(n);
    if (l && l.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(l);
  });

  var text = zprava.length ? zprava.join('\n') : 'Struktura je v pořádku, nic nebylo potřeba měnit.';
  oznamit_(text);
  return text;
}

/** Zapíše hlavičku, pokud je list prázdný. Existující odlišnou hlavičku nepřepisuje. */
function zalozitHlavicku_(list, def) {
  var nazvy = def.sloupce.map(function (s) { return s.nazev; });
  var vzorce = def.vzorce || [];
  var za = def.zaVzorci || [];
  var sirkaCelkem = nazvy.length + vzorce.length + za.length;

  if (list.getMaxColumns() < sirkaCelkem) {
    list.insertColumnsAfter(list.getMaxColumns(), sirkaCelkem - list.getMaxColumns());
  }

  var stavajici = list.getRange(1, 1, 1, nazvy.length).getValues()[0];
  var prazdna = stavajici.every(function (v) { return v === ''; });
  var shodna = stavajici.every(function (v, i) { return v === nazvy[i]; });
  var hlaseni = '';
  // Nový sloupec na konci listu bez vzorců (např. „Skrýt v žebříčku“ u Členů): začátek sedí, zbytek je prázdný → doplnit.
  var prvniPrazdny = stavajici.indexOf('');
  var doplnit = !prazdna && !shodna && !vzorce.length && prvniPrazdny > 0 &&
    stavajici.every(function (v, i) { return i < prvniPrazdny ? v === nazvy[i] : v === ''; });

  if (prazdna || doplnit) {
    list.getRange(1, 1, 1, nazvy.length).setValues([nazvy]);
    if (doplnit) hlaseni = 'Na listu ' + def.nazev + ' doplněny nové sloupce: ' + nazvy.filter(function (n, i) { return stavajici[i] === ''; }).join(', ') + '.';
  } else if (!shodna) {
    return 'POZOR: list ' + def.nazev + ' má jinou hlavičku, než skript čeká. Nic jsem neměnil, zkontroluj ji ručně.\n' +
      '  Čekám: ' + nazvy.join(' | ');
  }

  // Dopočítávané sloupce: vzorec v buňce hlavičky, aby nezmizel smazáním řádků.
  vzorce.forEach(function (v, j) {
    var bunka = list.getRange(1, nazvy.length + 1 + j);
    var vzorec = '={"' + v.nazev + '";' + v.vzorec.substring(1) + '}';
    // Funkční vzorec ukazuje v záhlaví svůj název – pak se nesahá. Jinak zapsat; když tabulka v české
    // lokalizaci čárky nebere (#ERROR!), zapsat variantu se středníky.
    if (bunka.getDisplayValue() !== v.nazev) {
      bunka.setFormula(vzorec);
      SpreadsheetApp.flush();
      if (bunka.getDisplayValue() !== v.nazev) bunka.setFormula(vzorecSeStredniky_(vzorec));
      hlaseni = 'Na listu ' + def.nazev + ' nastaveny dopočítávané sloupce.';
    }
  });

  // Datové sloupce za vzorci (např. poloha u Účastí): prázdnou buňku hlavičky doplnit, cizí text nepřepsat.
  za.forEach(function (s, j) {
    var bunka = list.getRange(1, nazvy.length + vzorce.length + 1 + j), text = bunka.getValue();
    if (text === '') {
      bunka.setValue(s.nazev);
      hlaseni = (hlaseni ? hlaseni + '\n' : '') + 'Na listu ' + def.nazev + ' doplněn sloupec ' + s.nazev + '.';
    } else if (text !== s.nazev) {
      hlaseni = (hlaseni ? hlaseni + '\n' : '') + 'POZOR: na listu ' + def.nazev + ' je ve sloupci ' + (nazvy.length + vzorce.length + 1 + j) +
        ' „' + text + '“, čekám „' + s.nazev + '“. Nic jsem neměnil.';
    }
  });

  var hlavicka = list.getRange(1, 1, 1, sirkaCelkem);
  hlavicka.setFontWeight('bold').setBackground(def.barva).setFontColor('#ffffff').setWrap(true)
    .setVerticalAlignment('middle');
  if (vzorce.length) {
    list.getRange(1, nazvy.length + 1, 1, vzorce.length).setBackground('#9e9e9e');
  }
  list.setFrozenRows(1);
  list.setFrozenColumns(def === SCHEMA.nastaveni ? 0 : 2);
  return hlaseni;
}

/** Šířky sloupců, formáty čísel, rozbalovací volby, zaškrtávátka a poznámky v hlavičce. */
function nastavitFormaty_(list, def) {
  var radku = Math.max(list.getMaxRows() - 1, 1);
  def.sloupce.forEach(function (s, i) {
    var sloupec = i + 1;
    list.setColumnWidth(sloupec, s.sirka || 100);
    var rozsah = list.getRange(2, sloupec, radku, 1);
    if (s.format) rozsah.setNumberFormat(s.format);
    if (s.volby) {
      rozsah.setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInList(s.volby, true).setAllowInvalid(false).build());
    }
    if (s.zaskrtavatko) {
      rozsah.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    }
    var hlav = list.getRange(1, sloupec);
    if (s.popis && hlav.getNote() !== s.popis) hlav.setNote(s.popis);
  });
  (def.vzorce || []).forEach(function (v, j) {
    var sloupec = def.sloupce.length + 1 + j;
    list.setColumnWidth(sloupec, v.sirka || 100);
    if (v.format) list.getRange(2, sloupec, radku, 1).setNumberFormat(v.format);
    if (v.popis) list.getRange(1, sloupec).setNote(v.popis);
  });
  (def.zaVzorci || []).forEach(function (s, j) {
    var sloupec = def.sloupce.length + (def.vzorce || []).length + 1 + j;
    list.setColumnWidth(sloupec, s.sirka || 100);
    var rozsah = list.getRange(2, sloupec, radku, 1);
    if (s.format) rozsah.setNumberFormat(s.format);
    if (s.volby) rozsah.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(s.volby, true).setAllowInvalid(false).build());
    if (s.zaskrtavatko) rozsah.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    var hlav = list.getRange(1, sloupec);
    if (s.popis && hlav.getNote() !== s.popis) hlav.setNote(s.popis);
  });
}

/** Ukázkové řádky jen do listů, které ještě nemají žádná data. */
function doplnitUkazky_(ss) {
  PORADI_LISTU.forEach(function (klic) {
    var def = SCHEMA[klic];
    if (!def.ukazka || !def.ukazka.length) return;
    var list = ss.getSheetByName(def.nazev);
    if (maData_(list, def)) return;
    var radky = def.ukazka.map(function (r) { return r.map(prevestDatum_); });
    list.getRange(2, 1, radky.length, def.sloupce.length).setValues(radky);
  });
}

function maData_(list, def) {
  var posledni = posledniRadek_(list);
  if (posledni < 2) return false;
  var hodnoty = list.getRange(2, 1, posledni - 1, def.sloupce.length).getValues();
  return hodnoty.some(function (r) { return r.some(function (v) { return v !== '' && v !== false; }); });
}

function prevestDatum_(v) {
  var m = typeof v === 'string' && v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : v;
}

/* ------------------------------------------------------------------ */
/* Nastavení a herní pravidla                                          */
/* ------------------------------------------------------------------ */

/**
 * Výchozí nastavení. Čísla označená „PŘÍKLAD“ jsou návrh k úpravě.
 * Doplňují se jen chybějící klíče, tvoje úpravy se nikdy nepřepíšou.
 */
function vychoziNastaveni() {
  return [
    // sekce, klíč, hodnota, popis
    ['Zápis', 'den_v_tydnu', '3', 'Den výběhů: 1 = pondělí … 3 = středa.'],
    ['Zápis', 'start_nw', '17:00', 'Start Nordic walking.'],
    ['Zápis', 'start_beh', '17:30', 'Start běhu.'],
    ['Zápis', 'zapis_od', '16:45', 'Od kdy jde odpípnout (HH:MM). Platí pro obě aktivity. Výjimku pro jednu středu zadej v listu Výběhy.'],
    ['Zápis', 'zapis_do', '17:45', 'Do kdy jde odpípnout (HH:MM).'],
    ['Zápis', 'casove_pasmo', 'Europe/Prague', 'Neměnit.'],

    ['Kilometry', 'km_beh_vychozi', '', 'Typická délka běhu v km. Předvyplní se, když u výběhu není zadáno jinak.'],
    ['Kilometry', 'km_nw_vychozi', '', 'Typická délka NW v km.'],
    ['Kilometry', 'km_min', '1', 'Dolní hranice pro ruční zadání km.'],
    ['Kilometry', 'km_max', '30', 'Horní hranice pro ruční zadání (ochrana proti překlepu 70 místo 7).'],
    ['Kilometry', 'pripominka_cas', '20:00', 'Kdy ve středu večer odejde připomínka kilometrů.'],
    ['Kilometry', 'pripominka_zapnuta', 'ano', 'ano / ne'],

    ['Správa', 'admin_email', '', 'Kam chodí upozornění na nové hosty. Vyplň.'],
    ['Správa', 'upozornit_na_hosta', 'ano', 'ano / ne'],
    ['Správa', 'klic_povinny', 'ne', 'Úpravy profilu (avatar, km, Najdi se na fotce, fotky) jen ze zařízení s klíčem? ano = vždy. ne = přechodně: kdo klíč ještě nemá (nezapsal se od změny u kontejneru), upravuje jako dřív; kdo ho má, už jen se svým klíčem.'],

    ['Sezóna', 'sezona', 'kalendářní rok', 'Sezóna = 1. 1. – 31. 12.'],

    ['Historie', 'prvni_vybeh_datum', '2023-01-04', 'Datum výběhu č. 1 (RRRR-MM-DD). Od té doby se konal každou středu, číslo se z data dopočítá.'],
    ['Historie', 'prvni_vybeh_cislo', '1', 'Číslo prvního výběhu.'],
    ['Historie', 'nw_od_cisla', '', 'Číslo výběhu, od kterého se chodí Nordic walking. Před ním se km NW nevyplňují.'],
    ['Historie', 'fotky_slozka_id', '1IqYMPySgvTaSXQWBVJpuw27bNjLewzc-', 'ID složky s fotkami na Google Drive (z odkazu …/folders/ID). Fotky pojmenované číslem výběhu: 57.jpg, 96a.jpg…'],

    ['Body', 'body_ucast', '10', 'Body za každou účast.'],
    ['Body', 'body_km', '1', 'Body za každý zadaný kilometr (odhadnuté km z historie se počítají také).'],
    ['Body', 'body_serie_od', '4', 'Od kolikáté středy v řadě se přidává bonus za sérii.'],
    ['Body', 'body_serie_bonus', '5', 'Bonus za každou další středu v sérii.'],
    ['Body', 'body_parta', '20', 'Bonus za přivedeného parťáka, jakmile má 3 účasti.'],
    ['Body', 'body_parta_prvni', '5', 'Bonus za přivedeného člověka hned po jeho první účasti.'],

    ['Úrovně', 'Nováček', '0', 'Úroveň podle celkových bodů (za celou historii). Název = klíč, hodnota = potřebné body.'],
    ['Úrovně', 'Středeční pravidelník', '150', 'PŘÍKLAD – uprav podle chuti.'],
    ['Úrovně', 'Ludgeřovická stálice', '400', 'PŘÍKLAD'],
    ['Úrovně', 'Vytrvalec', '800', 'PŘÍKLAD'],
    ['Úrovně', 'Železná středa', '1500', 'PŘÍKLAD'],
    ['Úrovně', 'Legenda #BehyLudgery', '2500', 'PŘÍKLAD'],
    ['Úrovně', 'Nesmrtelný středař', '4000', 'PŘÍKLAD'],
    ['Úrovně', 'Ludgeřovická ikona', '6500', 'PŘÍKLAD'],
    ['Úrovně', 'Strážce středy', '10000', 'PŘÍKLAD'],

    ['Odměny', 'kral_ucasti', '', 'Odměna za nejvíc účastí v sezóně – zvlášť běh a NW. Prázdné = na webu se nezobrazí.'],
    ['Odměny', 'kral_km', '', 'Odměna za nejvíc km v sezóně – zvlášť běh a NW. Prázdné = na webu se nezobrazí.'],
    ['Odměny', 'nejdelsi_serie', 'klubové triko', 'Nejdelší série v sezóně. PŘÍKLAD.'],
    ['Odměny', 'objev_sezony', 'klubová čelenka', 'Nejvíc účastí z těch, kdo v sezóně přišli poprvé. PŘÍKLAD.'],
    ['Odměny', 'losovani_kvartal_min', '9', 'Kvartální losování o ceny – 1. cesta do osudí: aspoň tolik účastí v kvartálu (běh i NW dohromady) = 1 lístek. Ceny se vyplňují v listu Ceny, losuje se v menu #BehyLudgery → Vylosovat výherce kvartálu.'],
    ['Odměny', 'losovani_kvartal_min_body', '150', 'Kvartální losování – 2. cesta do osudí: aspoň tolik bodů získaných v kvartálu = 1 lístek. Kdo splní obě podmínky, má 2 lístky. 0 = cesta přes body vypnutá.'],
    ['Odměny', 'losovani_od', '2027', 'Od které sezóny (nebo kvartálu, např. 2027-2) se losuje. Dřív web jen oznámí první losování.'],
    ['Odměny', 'losovani_zapnuto', 'ano', 'ne = losování se na webu vůbec neukáže a nechodí připomínky.'],
    ['Odměny', 'partneri_odkaz', 'https://www.bkludgerovice.cz/kontakt/', 'Kam vede výzva „Chcete nás podpořit? Darujte ceny do losování“ v žebříčku. Prázdné = výzva se neukáže. Žádný osobní e-mail – web je veřejný.'],
    ['Odměny', 'klubova_vyzva_km', '5000', 'Společný cíl klubu na sezónu v km (ukazatel na webu). PŘÍKLAD.'],
    ['Odměny', 'klubova_vyzva_nazev', 'Společně kolem republiky', 'Název klubové výzvy. PŘÍKLAD.'],
    ['Odměny', 'klubova_cesta', 'maratony', 'Virtuální cesta klubu po mapě: maratony = po maratonských městech až do Athén (7 126 km), evropa = okruh Evropou (7 053 km), afrika = na Kilimandžáro (8 053 km). Prázdné = jen ukazatel podle klubova_vyzva_km.'],
    ['Odměny', 'klubova_cesta_od', '2027', 'Od které sezóny se cesta počítá. Dřív web ukáže jen mapu se startem.'],

    ['Počasí', 'pocasi_zapnuto', 'ano', 'ano / ne. Večerní přepočet stáhne z Open-Meteo (zdarma, bez registrace) počasí během výběhu do listu Počasí.'],
    ['Počasí', 'pocasi_od', '17:00', 'Začátek výběhu pro počasí (HH:MM).'],
    ['Počasí', 'pocasi_do', '18:30', 'Konec výběhu pro počasí (HH:MM).'],
    ['Počasí', 'pocasi_srazky_mm', '0.5', 'Nepříznivý výběh: aspoň tolik mm srážek (déšť nebo sníh) během výběhu.'],
    ['Počasí', 'pocasi_teplota_pod', '0', 'Nepříznivý výběh: teplota pod touto hranicí (°C).'],
    ['Počasí', 'pocasi_sirka', '49.89', 'Zeměpisná šířka místa výběhů (Ludgeřovice).'],
    ['Počasí', 'pocasi_delka', '18.24', 'Zeměpisná délka místa výběhů (Ludgeřovice).'],

    ['Poloha', 'poloha_sirka', '', 'Zeměpisná šířka kontejneru (startu), např. 49.891234. Jde vložit i obojí z Map Google („49.891234, 18.241234“). PRÁZDNÉ = kontrola polohy při zápisu je vypnutá.'],
    ['Poloha', 'poloha_delka', '', 'Zeměpisná délka kontejneru, např. 18.241234.'],
    ['Poloha', 'poloha_okruh_m', '150', 'Zápis přes QR jen do této vzdálenosti od kontejneru (metry).'],
    ['Poloha', 'poloha_presnost_m', '100', 'Zápis jen když telefon zná polohu přesněji než na tolik metrů.'],
    ['Poloha', 'poloha_i_dodatecne', 'ano', 'ano = polohu chtít i u dodatečného zápisu po skončení okna (do půlnoci). ne = dodatečný zápis jde i z domu.'],

    ['Lidé na fotkách', 'gemini_pocitat', 'ano', 'ano = noční přepočet spočítá lidi na společných fotkách běžců a NW přes Gemini (AI od Googlu). Klíč patří do Vlastností skriptu jako gemini_klic, NIKDY ne sem. ne = vypnuto.'],
    ['Lidé na fotkách', 'gemini_od_vybehu', '206', 'Hlavní fotky z Disku (Odkaz na fotku ve Výběhách) se počítají jako fotka běžců až od tohoto výběhu – starší mají počty z dřívějška.'],
    ['Lidé na fotkách', 'gemini_model', 'gemini-flash-latest', 'Model Gemini. Měnit jen když Google model zruší (hláška v listu Fotky, sloupec „Počítání – stav“).']
  ];
}

function doplnitNastaveni_(list) {
  var posledni = posledniRadek_(list);
  var existujici = {};
  if (posledni > 1) {
    list.getRange(2, 1, posledni - 1, 2).getValues().forEach(function (r) {
      existujici[r[0] + '|' + r[1]] = true;
    });
  }
  var chybi = vychoziNastaveni().filter(function (r) { return !existujici[r[0] + '|' + r[1]]; });
  if (chybi.length) {
    list.getRange(posledni + 1, 1, chybi.length, 4).setNumberFormat('@').setValues(chybi);
  }
  return chybi.length;
}

/** Výchozí sada odznaků. Speciální odznaky vyhodnotí backend podle kódu. */
function vychoziOdznaky() {
  var o = [];
  // kód, název, typ, aktivita, hodnota, bonus bodů, ikona, popis
  // Za první účast je jen jeden uvítací odznak (🌱 První výběh níže), proto účasti až od 10.
  [10, 25, 50, 100, 150, 200, 300].forEach(function (n) {
    ['běh', 'NW'].forEach(function (a) {
      o.push(['ucast-' + (a === 'běh' ? 'beh' : 'nw') + '-' + n, n + '. účast',
        'účasti', a, n, n >= 50 ? 50 : 10, '🏅', n + ' účastí na #BehyLudgery (' + a + ').']);
    });
  });
  [50, 100, 250, 500, 1000, 2000].forEach(function (n) {
    ['běh', 'NW'].forEach(function (a) {
      o.push(['km-' + (a === 'běh' ? 'beh' : 'nw') + '-' + n, n + ' km', 'km', a, n,
        n >= 500 ? 50 : 20, '🛣️', 'Celkem ' + n + ' km na středečních výbězích (' + a + ').']);
    });
  });
  [4, 8, 12, 26].forEach(function (n) {
    o.push(['serie-' + n, n + (n < 5 ? ' středy' : ' střed') + ' v řadě', 'série', 'celkem', n, n * 5, '🔥',
      n + ' konaných výběhů v řadě bez vynechání. Zrušená středa sérii nepřeruší.']);
  });
  o.push(['prvni', 'První výběh', 'speciální', 'celkem', 1, 5, '🌱', 'Vítej na #BehyLudgery! Tvoje první středa s námi.']);
  o.push(['zimni', 'Zimní drsňák', 'speciální', 'celkem', 8, 30, '❄️', 'Aspoň 8 účastí v jedné zimě (prosinec–únor).']);
  o.push(['cely-mesic', 'Celý měsíc', 'speciální', 'celkem', '', 15, '📅', 'Všechny konané středy v jednom kalendářním měsíci.']);
  o.push(['jubilejni', 'Jubilejní výběh', 'speciální', 'celkem', 50, 10, '🎉', 'Účast na jubilejním výběhu (každý 50. – 250., 300. …).']);
  o.push(['partak', 'Parťák', 'speciální', 'celkem', 25, 20, '🤝', 'Běžel/a jsi aspoň s 25 různými lidmi.']);
  o.push(['privedl', 'Přiveď parťáka', 'speciální', 'celkem', 1, 0, '📣', 'Přivedl/a jsi nového člověka a ten má aspoň 3 účasti.']);
  o.push(['obojzivelnik', 'Obojživelník', 'speciální', 'celkem', 5, 20, '🔁', 'Aspoň 5× běh a 5× Nordic walking.']);
  o.push(['fotograf', 'Fotograf', 'speciální', 'celkem', 1, 10, '📸', 'Admin schválil tvou fotku z výběhu.']);
  o.push(['pametnik', 'Pamětník', 'speciální', 'celkem', 10, 20, '🗂️', 'Našel/našla ses na 10 historických fotkách (Najdi se na fotce).']);
  o.push(['navrat', 'Návrat', 'speciální', 'celkem', 8, 10, '↩️', 'Vrátil/a ses po pauze delší než 8 týdnů.']);
  [[1, 'bronz', 10], [5, 'stříbro', 25], [10, 'zlato', 50]].forEach(function (x) {
    o.push(['pes-' + x[0], 'Ani pes by nevyšel – ' + x[1], 'speciální', 'celkem', x[0], x[2], '🐕',
      x[0] === 1 ? 'Přišel/přišla jsi na výběh v dešti, sněhu nebo mrazu.' : x[0] + ' výběhů v dešti, sněhu nebo mrazu.']);
  });
  return o.map(function (r) { return r.concat([true]); });
}

function doplnitOdznaky_(list) {
  var posledni = posledniRadek_(list);
  var kody = {};
  if (posledni > 1) {
    list.getRange(2, 1, posledni - 1, 1).getValues().forEach(function (r) { kody[r[0]] = true; });
  }
  var chybi = vychoziOdznaky().filter(function (r) { return !kody[r[0]]; });
  if (chybi.length) list.getRange(posledni + 1, 1, chybi.length, chybi[0].length).setValues(chybi);
  return chybi.length;
}

/* ------------------------------------------------------------------ */
/* Seznam členů                                                        */
/* ------------------------------------------------------------------ */

/**
 * U řádků se jménem a bez ID doplní ID (M001…), stav „člen“, Aktivní a datum.
 * Ořízne mezery kolem jmen. Výchozí aktivitu nedoplňuje – tu musí určit admin.
 * Bývalé členy, kteří už nechodí, stačí po doplnění ID odškrtnout v „Aktivní“.
 */
function doplnitIdClenum() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var n = posledniRadek_(list) - 1;
  if (n < 1) return oznamit_('List Členové je prázdný.');
  var sirka = SCHEMA.clenove.sloupce.length;
  var data = list.getRange(2, 1, n, sirka).getValues();
  var c = sloupce_(SCHEMA.clenove);

  var maxM = 0, maxH = 0;
  data.forEach(function (r) {
    var m = String(r[c.id]).match(/^([MH])(\d+)$/);
    if (m && m[1] === 'M') maxM = Math.max(maxM, +m[2]);
    if (m && m[1] === 'H') maxH = Math.max(maxH, +m[2]);
  });

  var doplneno = 0, ted = new Date();
  data.forEach(function (r) {
    if (typeof r[c.jmeno] === 'string') r[c.jmeno] = r[c.jmeno].replace(/\s+/g, ' ').trim();
    if (!r[c.jmeno] || r[c.id]) return;
    var host = String(r[c.stav]).indexOf('host') === 0;
    r[c.id] = host ? 'H' + pad_(++maxH, 3) : 'M' + pad_(++maxM, 3);
    if (!r[c.stav]) r[c.stav] = 'člen';
    // Prázdné zaškrtávátko vrací FALSE, takže nový člen se vždy nastaví jako aktivní.
    r[c.aktivni] = true;
    if (!r[c.pridano]) r[c.pridano] = ted;
    doplneno++;
  });
  list.getRange(2, 1, n, sirka).setValues(data);
  var text = 'Doplněno ID: ' + doplneno + '.\n\n' + zkontrolovatCleny();
  oznamit_(text);
  return text;
}

function zkontrolovatClenyMenu() { oznamit_(zkontrolovatCleny()); }

/** Vrátí textový přehled problémů v seznamu členů. */
function zkontrolovatCleny() {
  var list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var n = posledniRadek_(list) - 1;
  if (n < 1) return 'List Členové je prázdný.';
  var c = sloupce_(SCHEMA.clenove);
  var data = list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues();
  var problemy = [], jmena = {}, idcka = {};

  data.forEach(function (r, i) {
    var radek = i + 2, jmeno = r[c.jmeno];
    if (!jmeno && !r[c.id]) return;
    if (!jmeno) problemy.push('Řádek ' + radek + ': chybí jméno.');
    else if (String(jmeno).trim().split(/\s+/).length < 2) problemy.push('Řádek ' + radek + ': „' + jmeno + '“ není celé jméno.');
    if (!r[c.id]) problemy.push('Řádek ' + radek + ': chybí ID (použij „Doplnit ID“).');
    if (r[c.id] && idcka[r[c.id]]) problemy.push('Řádek ' + radek + ': ID ' + r[c.id] + ' už je na řádku ' + idcka[r[c.id]] + '.');
    if (r[c.id]) idcka[r[c.id]] = radek;
    if (AKTIVITY.indexOf(r[c.aktivita]) < 0 && r[c.stav] !== 'sloučen') problemy.push('Řádek ' + radek + ' (' + jmeno + '): chybí výchozí aktivita.');
    if (r[c.email] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r[c.email])) problemy.push('Řádek ' + radek + ': podezřelý e-mail.');
    if (jmeno) {
      var k = normalizovatJmeno(jmeno);
      if (jmena[k]) problemy.push('Řádek ' + radek + ': „' + jmeno + '“ je možná duplicita řádku ' + jmena[k] + '.');
      else jmena[k] = radek;
    }
  });
  var pocet = Object.keys(idcka).length;
  return 'Členů s ID: ' + pocet + '.\n' + (problemy.length
    ? 'Nalezeno ' + problemy.length + ' problémů:\n' + problemy.slice(0, 40).join('\n') + (problemy.length > 40 ? '\n…' : '')
    : 'Žádné problémy.');
}

/** Klíč pro porovnání jmen: bez diakritiky, malými písmeny, slova seřazená. */
function normalizovatJmeno(jmeno) {
  return String(jmeno).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .split(/\s+/).filter(String).sort().join(' ');
}

/* ------------------------------------------------------------------ */

/**
 * Poslední řádek, kde je něco v prvních dvou sloupcích. getLastRow() nestačí:
 * zaškrtávátka (FALSE) a vzorce by ho posunuly až na konec listu.
 */
function posledniRadek_(list) {
  var max = list.getLastRow();
  if (max < 1) return 0;
  var hodnoty = list.getRange(1, 1, max, 2).getValues();
  for (var i = hodnoty.length - 1; i >= 0; i--) {
    if (hodnoty[i][0] !== '' || hodnoty[i][1] !== '') return i + 1;
  }
  return 0;
}

/** Čárky mezi argumenty → středníky (lokalizace s desetinnou čárkou). Text v uvozovkách nemění. */
function vzorecSeStredniky_(vzorec) {
  return vzorec.split('"').map(function (kus, i) { return i % 2 ? kus : kus.replace(/,/g, ';'); }).join('"');
}

function sloupce_(def) {
  var c = {};
  def.sloupce.forEach(function (s, i) { c[s.klic] = i; });
  return c;
}

function pad_(n, d) { var s = String(n); while (s.length < d) s = '0' + s; return s; }

function oznamit_(text) {
  try { SpreadsheetApp.getUi().alert(text); } catch (e) { Logger.log(text); }
  return text;
}

/**
 * Menu: všechny hosty se stavem „host_čeká“ přepne na „host_schválen“ (objeví se v žebříčku).
 * Před potvrzením ukáže seznam jmen – duplicitu raději nejdřív slouč (Sloučit do ID + Stav = sloučen).
 */
function schvalitHosty() {
  var ui = SpreadsheetApp.getUi(), list = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMA.clenove.nazev);
  var c = sloupce_(SCHEMA.clenove), n = posledniRadek_(list) - 1;
  if (n < 1) { ui.alert('Seznam členů je prázdný.'); return; }
  var data = list.getRange(2, 1, n, SCHEMA.clenove.sloupce.length).getValues(), cekaji = [];
  data.forEach(function (r, i) { if (r[c.stav] === 'host_čeká') cekaji.push(i); });
  if (!cekaji.length) { ui.alert('Žádný host nečeká na schválení.'); return; }
  var jmena = cekaji.map(function (i) { return '• ' + data[i][c.jmeno] + ' (' + data[i][c.id] + ')'; }).join('\n');
  var o = ui.alert('Schválit hosty (' + cekaji.length + ')', jmena + '\n\nJe někdo z nich už v seznamu pod jiným jménem? Toho nejdřív slouč (Sloučit do ID + Stav = sloučen).\n\nSchválit všechny?', ui.ButtonSet.YES_NO);
  if (o !== ui.Button.YES) return;
  cekaji.forEach(function (i) { list.getRange(i + 2, c.stav + 1).setValue('host_schválen'); });
  smazatMezipameti_();
  ui.alert('Schváleno hostů: ' + cekaji.length + '. V žebříčku budou do pár minut.');
}

var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['Setup'] = '80d9b7df';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js
