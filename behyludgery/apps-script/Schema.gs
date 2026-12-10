/**
 * #BehyLudgery – popis struktury Google Sheetu.
 *
 * Jediné místo, kde jsou definované listy a sloupce. Používá ho zakládací
 * skript (Setup.gs) a později i backend (API), aby se názvy nikde neopisovaly.
 *
 * Pravidlo pro sloupce typu „vzorec“: jsou vždy až za datovými sloupci.
 * Skript i admin zapisují jen do datových sloupců, vzorce se dopočítají samy.
 */

var AKTIVITY = ['běh', 'NW'];

var SCHEMA = {
  clenove: {
    nazev: 'Členové',
    barva: '#c71720',
    sloupce: [
      { klic: 'id',               nazev: 'ID',                 sirka: 70,  popis: 'M001… pro členy, H001… pro hosty. Doplní menu Členové a klíče → „Doplnit ID a výchozí hodnoty členům“.' },
      { klic: 'jmeno',            nazev: 'Celé jméno',         sirka: 190, popis: 'Jméno a příjmení. Tohle se zobrazuje všude.' },
      { klic: 'prezdivka',        nazev: 'Přezdívka (interní)', sirka: 120, popis: 'Jen pomůcka pro přiřazení jmen z fotek. Nikde se nezobrazuje.' },
      { klic: 'aktivita',         nazev: 'Výchozí aktivita',   sirka: 110, volby: AKTIVITY, popis: 'Předvybere se při odpípnutí.' },
      { klic: 'stav',             nazev: 'Stav',               sirka: 120, volby: ['člen', 'host_čeká', 'host_schválen', 'sloučen'] },
      { klic: 'slouceno_do',      nazev: 'Sloučit do ID',      sirka: 100, popis: 'U duplicitního hosta ID člena, kterému patří. Účasti se přepíšou na něj.' },
      { klic: 'aktivni',          nazev: 'Aktivní',            sirka: 70,  zaskrtavatko: true, popis: 'Neaktivní se nenabízí v seznamu při odpípnutí, ale zůstává v historii.' },
      { klic: 'email',            nazev: 'E-mail',             sirka: 200, popis: 'Neveřejné. Jen pro připomínky kilometrů. Může doplnit admin nebo člen sám.' },
      { klic: 'avatar',           nazev: 'Avatar',             sirka: 90,  popis: 'Kód avatara z nabídky (např. avatar-03). Prázdné = iniciály.' },
      { klic: 'fotka',            nazev: 'Profilová fotka',    sirka: 160, popis: 'Odkaz na nahranou fotku (Google Drive).' },
      { klic: 'fotka_skryta',     nazev: 'Fotka skrytá',       sirka: 90,  zaskrtavatko: true, popis: 'Admin skryje nevhodnou fotku.' },
      { klic: 'pozval',           nazev: 'Pozval (ID)',        sirka: 90,  popis: 'Kdo nového člověka přivedl. Pro odznak „Přiveď parťáka“.' },
      { klic: 'pridano',          nazev: 'Přidáno',            sirka: 130, format: 'd.m.yyyy H:mm' },
      { klic: 'poznamka',         nazev: 'Poznámka',           sirka: 200 },
      { klic: 'skryt',            nazev: 'Skrýt v žebříčku',   sirka: 90,  zaskrtavatko: true, popis: 'Člověk si nepřeje být veřejně vidět. Body, odznaky i losování se mu počítají dál, jen jeho jméno se neukáže v žebříčku, u výběhů ani u ostatních.' },
      { klic: 'klic_hash',        nazev: 'Klíč zařízení (otisk)', sirka: 110, popis: 'Neveřejné. Otisk tajného klíče, se kterým člen upravuje svůj profil. Vznikne při prvním zápisu u kontejneru. Nepřepisovat – vydat nový nebo zneplatnit jde přes menu Členové a klíče.' }
    ],
    ukazka: [
      ['M001', 'Jan Ukázka', 'Honza', 'běh', 'člen', '', true, '', '', '', false, '', '', 'UKÁZKOVÝ ŘÁDEK – smaž', false, ''],
      ['M002', 'Eva Příkladová', '', 'NW', 'člen', '', true, '', '', '', false, 'M001', '', 'UKÁZKOVÝ ŘÁDEK – smaž', false, '']
    ]
  },

  vybehy: {
    nazev: 'Výběhy',
    barva: '#1f6f43',
    sloupce: [
      { klic: 'cislo',        nazev: 'Číslo výběhu',     sirka: 80,  format: '0' },
      { klic: 'datum',        nazev: 'Datum',            sirka: 95,  format: 'd.m.yyyy' },
      { klic: 'stav',         nazev: 'Stav',             sirka: 90,  volby: ['konal se', 'zrušen'] },
      { klic: 'okno_od',      nazev: 'Zápis od',         sirka: 75,  format: '@', popis: 'Výjimka pro tuto středu (HH:MM). Prázdné = podle Nastavení.' },
      { klic: 'okno_do',      nazev: 'Zápis do',         sirka: 75,  format: '@', popis: 'Výjimka pro tuto středu (HH:MM). Prázdné = podle Nastavení.' },
      { klic: 'pocet',        nazev: 'Počet celkem',     sirka: 85,  format: '0', popis: 'Hlavní číslo pro klubové statistiky. Přepočet ho jen zvyšuje: na víc z (zápisy) a (odhad z fotek běh + NW + fotograf). Ručně opravené číslo chraň zaškrtnutím „Počet ručně“ (za šedými sloupci).' },
      { klic: 'pocet_beh',    nazev: 'Počet běh',        sirka: 75,  format: '0' },
      { klic: 'pocet_nw',     nazev: 'Počet NW',         sirka: 75,  format: '0' },
      { klic: 'km_beh',       nazev: 'Km běh',           sirka: 70,  format: '0.0', popis: 'Typická trasa běhu. Předvyplní se do Účastí.' },
      { klic: 'km_nw',        nazev: 'Km NW',            sirka: 70,  format: '0.0', popis: 'Typická trasa NW. Předvyplní se do Účastí.' },
      { klic: 'km_odhad',     nazev: 'Km je odhad',      sirka: 80,  zaskrtavatko: true },
      { klic: 'foto',         nazev: 'Odkaz na fotku',   sirka: 200 },
      { klic: 'poznamka',     nazev: 'Poznámka',         sirka: 200 }
    ],
    vzorce: [
      { nazev: 'Pojmenovaných', sirka: 100, popis: 'Počet řádků v Účastech pro tento výběh.',
        vzorec: '=ARRAYFORMULA(IF(A2:A="",,COUNTIF(\'Účasti\'!B2:B,A2:A)))' },
      { nazev: 'Neidentifikovaných', sirka: 120, popis: 'Počet z fotky minus pojmenovaní.',
        vzorec: '=ARRAYFORMULA(IF((A2:A="")+(F2:F=""),,IF(F2:F<COUNTIF(\'Účasti\'!B2:B,A2:A),0,F2:F-COUNTIF(\'Účasti\'!B2:B,A2:A))))' }
    ],
    // Až za vzorci (přidané později). Odhady plní noční přepočet z listu Fotky (Gemini), „Počet ručně“ zaškrtává admin.
    zaVzorci: [
      { klic: 'ai_beh',      nazev: 'Odhad z fotek – běh', sirka: 90, format: '0', popis: 'Kolik lidí napočítala AI (Gemini) na společné fotce běžců. Má-li výběh hlavní fotku z Disku, platí jen ta; jinak z fotek běžců z webu ta s nejvíc lidmi. Fotky se nesčítají. Jen informace, počty z něj dopočítá přepočet.' },
      { klic: 'ai_nw',       nazev: 'Odhad z fotek – NW',  sirka: 90, format: '0', popis: 'Kolik lidí napočítala AI (Gemini) na společné fotce Nordic walkingu.' },
      { klic: 'pocet_rucne', nazev: 'Počet ručně',         sirka: 80, zaskrtavatko: true, popis: 'Zaškrtnuto = počty lidí u tohoto výběhu jsou opravené ručně a přepočet je už nemění (ani podle fotek, ani podle zápisů).' },
      { klic: 'foto_lidi',   nazev: 'Lidí na hlavní fotce (AI)', sirka: 100, format: '0', popis: 'Hlavní fotka z Disku (Odkaz na fotku) = společná fotka BĚŽCŮ. Spočítá ji Gemini v nočním přepočtu (jen výběhy od gemini_od_vybehu). Smazáním se spočítá znovu, opravit jde i ručně.' },
      { klic: 'foto_stav',   nazev: 'Hlavní fotka – stav',  sirka: 160, popis: 'Kdy se hlavní fotka počítala, případně chyba. Po 3 chybách konec (smaž buňku = zkusit znovu).' }
    ],
    ukazka: [
      [1, '2023-01-04', 'konal se', '', '', 12, 9, 3, 7, 5, true, '', 'UKÁZKOVÝ ŘÁDEK – smaž']
    ]
  },

  ucasti: {
    nazev: 'Účasti',
    barva: '#1d4f91',
    sloupce: [
      { klic: 'id',        nazev: 'ID záznamu',     sirka: 90 },
      { klic: 'vybeh',     nazev: 'Číslo výběhu',   sirka: 80, format: '0' },
      { klic: 'clen',      nazev: 'ID člena',       sirka: 75 },
      { klic: 'aktivita',  nazev: 'Aktivita',       sirka: 75, volby: AKTIVITY },
      { klic: 'km',        nazev: 'Km',             sirka: 60, format: '0.0' },
      { klic: 'km_odhad',  nazev: 'Km je odhad',    sirka: 80, zaskrtavatko: true },
      { klic: 'zdroj',     nazev: 'Zdroj',          sirka: 70, volby: ['fotka', 'QR', 'admin'] },
      { klic: 'cas',       nazev: 'Čas zápisu',     sirka: 130, format: 'd.m.yyyy H:mm' },
      { klic: 'poznamka',  nazev: 'Poznámka',       sirka: 180 }
    ],
    vzorce: [
      { nazev: 'Jméno (dopočet)', sirka: 170, popis: 'Jen pro čitelnost, nepřepisovat.',
        vzorec: '=ARRAYFORMULA(IF(C2:C="",,IFERROR(VLOOKUP(C2:C,\'Členové\'!A2:B,2,FALSE),"? neznámé ID")))' },
      { nazev: 'Datum (dopočet)', sirka: 100, format: 'd.m.yyyy', popis: 'Jen pro čitelnost, nepřepisovat.',
        vzorec: '=ARRAYFORMULA(IF(B2:B="",,IFERROR(VLOOKUP(B2:B,\'Výběhy\'!A2:B,2,FALSE),"? neznámý výběh")))' }
    ],
    // Datové sloupce AŽ ZA vzorci (přidané později, aby se vzorce nemusely posouvat). Plní je jen zápis přes QR.
    zaVzorci: [
      { klic: 'poloha',     nazev: 'Poloha (GPS)',            sirka: 170, popis: 'Poloha telefonu při zápisu přes QR (šířka, délka). Neveřejné, jen pro kontrolu, že zápis proběhl u startu.' },
      { klic: 'vzdalenost', nazev: 'Vzdálenost od startu (m)', sirka: 100, format: '0', popis: 'Jak daleko od kontejneru (Nastavení, sekce Poloha) byl telefon při zápisu.' },
      { klic: 'presnost',   nazev: 'Přesnost GPS (m)',        sirka: 90,  format: '0', popis: 'Přesnost polohy, kterou hlásil telefon (±m).' }
    ],
    ukazka: [
      ['U00001', 1, 'M001', 'běh', 7, true, 'fotka', '', 'UKÁZKOVÝ ŘÁDEK – smaž'],
      ['U00002', 1, 'M002', 'NW', 5, true, 'fotka', '', 'UKÁZKOVÝ ŘÁDEK – smaž']
    ]
  },

  odznaky: {
    nazev: 'Odznaky',
    barva: '#b8860b',
    sloupce: [
      { klic: 'kod',      nazev: 'Kód',         sirka: 120 },
      { klic: 'nazev',    nazev: 'Název',       sirka: 180 },
      { klic: 'typ',      nazev: 'Typ',         sirka: 90, volby: ['účasti', 'km', 'série', 'speciální'] },
      { klic: 'aktivita', nazev: 'Aktivita',    sirka: 80, volby: ['běh', 'NW', 'celkem'] },
      { klic: 'hodnota',  nazev: 'Hodnota',     sirka: 70, popis: 'Kolik účastí / km / středí v řadě. U speciálních parametr pravidla.' },
      { klic: 'body',     nazev: 'Bonus bodů',  sirka: 80, format: '0' },
      { klic: 'ikona',    nazev: 'Ikona',       sirka: 60 },
      { klic: 'popis',    nazev: 'Popis pro členy', sirka: 300 },
      { klic: 'aktivni',  nazev: 'Aktivní',     sirka: 70, zaskrtavatko: true }
    ],
    ukazka: [] // výchozí sada se doplní v Setup.gs (vychoziOdznaky)
  },

  nastaveni: {
    nazev: 'Nastavení',
    barva: '#555555',
    sloupce: [
      { klic: 'sekce',   nazev: 'Sekce',    sirka: 110 },
      { klic: 'klic',    nazev: 'Klíč',     sirka: 190 },
      { klic: 'hodnota', nazev: 'Hodnota',  sirka: 160, format: '@' },
      { klic: 'popis',   nazev: 'Popis',    sirka: 420 }
    ],
    ukazka: [] // výchozí hodnoty v Setup.gs (vychoziNastaveni)
  },

  fotky: {
    nazev: 'Fotky',
    barva: '#7a3e9d',
    sloupce: [
      { klic: 'id',      nazev: 'ID',            sirka: 80 },
      { klic: 'vybeh',   nazev: 'Číslo výběhu',  sirka: 80, format: '0' },
      { klic: 'autor',   nazev: 'Autor (ID)',    sirka: 80 },
      { klic: 'url',     nazev: 'Odkaz',         sirka: 240 },
      { klic: 'stav',    nazev: 'Stav',          sirka: 90, volby: ['čeká', 'schváleno', 'skryto'] },
      { klic: 'nahrano', nazev: 'Nahráno',       sirka: 130, format: 'd.m.yyyy H:mm' },
      { klic: 'poznamka', nazev: 'Poznámka',     sirka: 180 }
    ],
    // Přidané později – jako „za vzorci“, aby starší zálohy listu Fotky šly obnovit.
    zaVzorci: [
      { klic: 'druh',      nazev: 'Co je na fotce',      sirka: 100, volby: ['běh', 'NW', 'jiná'], popis: 'běh / NW = společná fotka skupiny, z ní se počítají lidi. jiná = cokoli jiného (nepočítá se). Vybírá člen při nahrání, admin může opravit.' },
      { klic: 'lidi',      nazev: 'Lidí na fotce (AI)',  sirka: 90,  format: '0', popis: 'Napočítala AI (Gemini) při nočním přepočtu. Smazáním se fotka spočítá znovu. Opravit jde i ručně – číslo se pak bere tak, jak je.' },
      { klic: 'lidi_stav', nazev: 'Počítání – stav',     sirka: 170, popis: 'Kdy a čím se počítalo, případně chyba. Po 3 chybách se to už nezkouší (smaž buňku = zkusit znovu).' }
    ],
    ukazka: []
  },

  // Počasí k výběhům (Pocasi.gs). Vlastní list, aby se do Výběhů nemusely vkládat sloupce
  // před dopočítávané vzorce. Plní ho večerní přepočet z Open-Meteo, trenér jen přepisuje „Nepřízeň – trenér“.
  pocasi: {
    nazev: 'Počasí',
    barva: '#3f6e8c',
    volitelnyVZaloze: true,   // starší zálohy tenhle list nemají
    sloupce: [
      { klic: 'cislo',    nazev: 'Číslo výběhu',      sirka: 80,  format: '0' },
      { klic: 'datum',    nazev: 'Datum',             sirka: 95,  format: 'd.m.yyyy' },
      { klic: 'teplota',  nazev: 'Teplota °C',        sirka: 85,  format: '0.0', popis: 'Nejnižší teplota během výběhu (Open-Meteo).' },
      { klic: 'srazky',   nazev: 'Srážky mm',         sirka: 80,  format: '0.0', popis: 'Déšť a sníh během výběhu (Open-Meteo, v mm vody).' },
      { klic: 'kod',      nazev: 'Kód počasí',        sirka: 80,  format: '0', popis: 'Kód WMO od Open-Meteo (0 jasno … 61 déšť … 71 sníh … 95 bouřka).' },
      { klic: 'ikona',    nazev: 'Ikona',             sirka: 60,  popis: 'Ukáže se u výběhu na webu. Můžeš přepsat.' },
      { klic: 'auto',     nazev: 'Nepřízeň (automaticky)', sirka: 110, zaskrtavatko: true, popis: 'Spočítá skript podle hranic v Nastavení (sekce Počasí). Nepřepisovat – použij sloupec vedle.' },
      { klic: 'rucne',    nazev: 'Nepřízeň – trenér', sirka: 110, volby: ['ano', 'ne'], popis: 'Ruční přepis: ano / ne. Prázdné = platí automatický výpočet. Skript tenhle sloupec nikdy nemění.' },
      { klic: 'zdroj',    nazev: 'Zdroj',             sirka: 90,  popis: 'předpověď = první odhad večer po výběhu, archiv = přesnější data (stáhne se zhruba po týdnu samo).' },
      { klic: 'stazeno',  nazev: 'Staženo',           sirka: 130, format: 'd.m.yyyy H:mm' },
      { klic: 'poznamka', nazev: 'Poznámka',          sirka: 200 }
    ],
    ukazka: []
  },

  /* Kilometry pro dobrou věc (Charita.gs): kdo kolik dá za km a hlasy o příjemci. */
  darci: {
    nazev: 'Dárci',
    barva: '#b8860b',
    volitelnyVZaloze: true,
    sloupce: [
      { klic: 'jmeno',     nazev: 'Dárce',              sirka: 200, popis: 'Jméno nebo název firmy / obce.' },
      { klic: 'sazba',     nazev: 'Kč za km',           sirka: 80,  format: '0.00', popis: 'Kolik dárce dá za každý kilometr.' },
      { klic: 'strop',     nazev: 'Strop Kč za pololetí', sirka: 110, format: '0', popis: 'Nejvýš tolik zaplatí za jedno pololetí. Prázdné = bez stropu.' },
      { klic: 'pololeti',  nazev: 'Pololetí',           sirka: 110, format: '@', popis: 'Pro která pololetí platí, např. 2027/1 nebo 2027/1; 2027/2. Prázdné = všechna.' },
      { klic: 'logo',      nazev: 'Logo (odkaz)',       sirka: 160, popis: 'Nepovinné. Odkaz na obrázek loga (https://…).' },
      { klic: 'zverejnit', nazev: 'Zveřejnit jméno',    sirka: 90,  zaskrtavatko: true, popis: 'Jen se souhlasem dárce. Bez zaškrtnutí se na webu ukáže „Nejmenovaný dárce“.' },
      { klic: 'aktivni',   nazev: 'Aktivní',            sirka: 70,  zaskrtavatko: true, popis: 'Počítá se jen aktivní dárce. Karta na webu se ukáže, až je aspoň jeden aktivní.' },
      { klic: 'poznamka',  nazev: 'Poznámka (neveřejná)', sirka: 220 }
    ],
    ukazka: []
  },

  hlasy: {
    nazev: 'Hlasy',
    barva: '#6b4f8c',
    volitelnyVZaloze: true,
    sloupce: [
      { klic: 'pololeti', nazev: 'Pololetí',   sirka: 80, format: '@' },
      { klic: 'clen',     nazev: 'Člen (ID)',  sirka: 80 },
      { klic: 'volba',    nazev: 'Volba',      sirka: 220 },
      { klic: 'vybeh',    nazev: 'Výběh',      sirka: 70, format: '0' },
      { klic: 'cas',      nazev: 'Čas',        sirka: 130, format: 'd.m.yyyy H:mm' }
    ],
    ukazka: []
  }
};

/** Pořadí listů v sešitu. */
var PORADI_LISTU = ['clenove', 'vybehy', 'ucasti', 'odznaky', 'nastaveni', 'fotky', 'pocasi', 'darci', 'hlasy'];
