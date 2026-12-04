# Zadání – evidence účasti #BehyLudgery

Přepis zadání z dokumentu „Zadání – evidence účasti #BehyLudgery“. **Rozhodnutí na konci mají přednost** před původním textem.

## Cíl

Webová aplikace na klubovém webu BK Ludgeřovice pro evidenci účasti na středečních společných výbězích #BehyLudgery. Součástí je žebříček, odznaky, statistiky a import historie. Komunikuj česky, postupuj krok za krokem (tabulka → skript → frontend), přidej návod na nasazení a když si nejsi jistý, zeptej se místo hádání.

## Technologie

- Google Sheet jako databáze (členové, účasti, kilometry, odznaky, nastavení).
- Google Apps Script jako backend (JSON API, validace, e-maily).
- Frontend: čisté HTML/CSS/JS bez sestavování (jako `fotky.html`), ve vizuálním stylu podle artefaktu „Generátor příspěvků BKL“. *(Původně Astro – viz Rozhodnutí 11.)*
- Mobile-first, plně responzivní, PWA s možností přidat ikonu na plochu telefonu.

**Klubový design je podmínka:** dodržet klubové barvy, font a logo BK Ludgeřovice. Logo i v ikoně aplikace na ploše telefonu.

## Odpípnutí účasti

- U klubového lodního kontejneru s nástěnkou visí jeden pevný QR kód.
- Zápis je povolen jen ve středu v časovém okně (čas Europe/Prague). Mimo okno aplikace zápis odmítne.
- Každý člověk se může zapsat jen jednou za trénink. Po doběhu se neodhlašuje.
- Při prvním použití si člověk vybere své jméno, telefon si ho zapamatuje a příště stačí naskenovat a potvrdit „Jsem tady“.

## Jména a jejich ověření

- Používají se výhradně celá jména (jméno a příjmení), žádné přezdívky.
- Seznam členů nahraje admin do tabulky. V aplikaci bude rozbalovací seznam s vyhledáváním (combobox).
- Kdo v seznamu není, může zadat nové celé jméno. Záznam se označí jako host a admin ho v tabulce schválí, nebo sloučí s existujícím člověkem.

## Aktivita: běh nebo Nordic walking

- Každá účast se eviduje s typem aktivity: běh, nebo Nordic walking.
- V seznamu členů nastaví admin u každého výchozí aktivitu.
- Při odpípnutí je výchozí aktivita předvybraná, účastník ji může pro daný den jedním klepnutím změnit.
- Nový účastník (host) si aktivitu vybere sám.
- Žebříčky, kilometry, odznaky a statistiky se vedou zvlášť pro běh a zvlášť pro NW, s možností zobrazit i celkový součet účastí.

## Kilometry

- Večer po tréninku přijde připomínka (e-mail, případně notifikace PWA) s odkazem na doplnění kilometrů.
- Volitelné propojení se Stravou (OAuth): kilometry se doplní ze středeční aktivity v čase tréninku. Garmin přes synchronizaci Garmin → Strava.
- Kdo Stravu nemá, zadá kilometry ručně.

## Žebříček a motivace

- Veřejný klubový žebříček podle počtu účastí a podle kilometrů, za aktuální sezónu i celkově.
- Odměna pro nejaktivnější, například startovné zdarma. Pravidla odměn nastavitelná v tabulce.
- Profilová fotka nebo avatar (vlastní fotka / avatar v klubovém designu / iniciály). Vidět v profilu, žebříčku a na sdíleném obrázku. Admin může nevhodnou fotku skrýt.

## Odznaky a milníky

- Za počet účastí (10., 20., 30. …) a za kilometry (50, 100, 250, 500 km …), nastavitelné v tabulce.
- Viditelné v osobním profilu a v žebříčku.

## Statistiky

- Osobní přehled: účasti, kilometry, série, získané odznaky.
- S kým člověk běžel nejčastěji.
- Společné kilometry a účasti celého klubu, vývoj v čase.

## Sdílení na sociální sítě

- U odznaku, milníku a osobního přehledu tlačítko „Sdílet“.
- Obrázek v klubovém designu s logem (např. „Moje 50. účast na #BehyLudgery“, km, odznak) pro Facebook a Instagram (příběh i příspěvek).
- Na mobilu systémové sdílení, jinak stažení. Hashtag #BehyLudgery a odkaz na klub.

## Fotografie z výběhů

- Ke každému výběhu aspoň jedna společná fotka, i ke zhruba 202 minulým (klubové album na Zoneramě). Odkaz se ukládá u daného výběhu.
- Účastník vidí u každé své účasti fotku z výběhu.
- Fotka může být pozadím sdíleného obrázku.
- Účastníci mohou nahrát vlastní fotky, admin je schválí nebo skryje.

## Import historie

- Jednorázový import zhruba 202 minulých týdnů z ruční tabulky (jména z fotek, odhad km).
- Importované a odhadnuté hodnoty jsou označené jako odhad.

## Struktura dat a historie

Historie se zadává po výbězích. Ke každému výběhu je fotka očíslovaná číslem výběhu; z ní je známý počet účastníků, jména asi u 80 % lidí a km jen odhadem. Historie i nové zápisy z QR jsou ve stejných listech.

- Počet z listu Výběhy je hlavní číslo pro klubové statistiky.
- Rozdíl mezi počtem na fotce a pojmenovanými účastmi = „neidentifikovaní účastníci“.
- Km v Účastech se předvyplní odhadem z Výběhů podle aktivity a dají se přepsat.
- Odhadnuté km jsou označené a web je zobrazí odlišně (šedě / ≈).
- Přednost mají zápisy přes QR (jméno i km od účastníka).
- Součástí je šablona Sheetu, aby šlo historii přepisovat ještě před spuštěním.

## Umístění na webu

Aplikace bude nová karta #BehyLudgery na webu vysledky.bkludgerovice.cz (tento repozitář), ne samostatná subdoména.

- Stávající web nesmí přijít o žádnou funkci: výsledky závodů, „Najdi své fotky“ a e-diplomy.
- Nové věci se přidávají vedle stávajících, do vlastních stránek, souborů a stylů. Sdílené věci se jen používají, nepřepisují.
- Před nasazením se na testovací verzi projdou výsledky, vyhledání fotek a stažení e-diplomu.
- QR kód vede na stránku karty, např. `/behyludgery/zapis`.

## Správa

- Admin může v tabulce přidat, opravit nebo smazat účast a km, schvalovat hosty a měnit odměny i milníky.
- E-mailové upozornění adminovi při novém hostovi (adresa je v listu Nastavení, ne v repozitáři).

## Soukromí

- Veřejně jen jméno, účasti, km, odznaky. Žádné e-maily ani kontakty.
- Krátká informace pro členy, jaká data se ukládají a k čemu.

---

## Rozhodnutí (3. 12. 2026) – mají přednost

1. **Umístění:** karta ve stávajícím repozitáři `vysledky-bkludgerovice`, žádný nový repozitář ani subdoména. **Nesmí se ohrozit eshop.bkludgerovice.cz** (klubové oblečení, vstupenky na ples) – ten je v jiném repozitáři a na jiné subdoméně; nasazení tohoto webu sahá jen do složky výsledků.
2. **Sheet má šest listů:** Členové, Výběhy, Účasti, Odznaky, Nastavení, Fotky.
3. **Přezdívka** je jen interní pomůcka pro párování jmen z fotek, nikde se nezobrazuje.
4. **E-maily** může naimportovat admin, nebo si je člen zadá sám. Nikdy veřejně, nikdy v repozitáři.
5. **Sezóna** = kalendářní rok.
6. **Série** = po sobě jdoucí *konané* výběhy; zrušená středa sérii nepřeruší.
7. **Vždy středa: Nordic walking od 17:00, běh od 17:30.** Výjimky (zrušeno, jiné okno) v listu Výběhy. Okno zápisu je v Nastavení.
8. **Ověření identity:** stačí důvěra + ruční opravy admina.
9. **Gamifikace je důležitá:** body, úrovně, série, speciální odznaky, sezónní odměny vč. losování, klubová výzva. Pravidla a čísla jsou v listech Nastavení a Odznaky.
10. **Sloučení hosta** přes sloupec „Sloučit do ID“.
11. **Frontend je čisté HTML/CSS/JS bez build kroku** (stejně jako `fotky.html`), ne Astro – nasazení stávajícího webu zůstává beze změny.
12. **Okno zápisu 16:45–17:45** pro obě aktivity (hodnoty v listu Nastavení).
13. **Historie:** ruční tabulka neexistuje, jen fotky očíslované podle výběhů. Výběhy se konají každou středu bez vynechání od **4. 1. 2023 (č. 1)**; č. 205 = 2. 12. 2026. Číslo výběhu = počet týdnů od 4. 1. 2023 + 1. Počty z fotek a odkazy doplní admin do listu Výběhy.
14. **„Najdi se na fotce“:** jména k historickým výběhům doplní sami členové v aplikaci tlačítkem „Byl/a jsem tam“ (zdroj fotka, km jako odhad, ne víc lidí, než je na fotce; admin může opravit). Odznak Pamětník.

15. **Nordic walking** chodí (nepravidelně) od **10. 4. 2024 = výběh č. 67**; v Nastavení `nw_od_cisla = 67`. Počty NW z historie nejsou známé – NW účasti do historie doplní sami členové přes „Najdi se na fotce“. Fotky výběhů jsou na Google Drive (200 z 205, chybí 53, 54, 58, 95, 102).
16. **Kilometry (Fáze 8):** připomínka doplnit km na stránce zápisu a **od 4. 12. 2026 také e-mailem** ve středu večer (jen kdo má v tabulce e-mail a ještě nedoplnil km; vypnout jde v Nastavení). Km si člen zadá sám **na důvěru**, do 7 dní po výběhu. Kdo se na místě zapomněl zapsat, doplní účast sám **týž den do půlnoci** (poznámka „Zapsáno dodatečně“). Počty lidí ve Výběhech doplňuje večerní přepočet ze zápisů, admin je jen zvyšuje podle fotky. Strava/Garmin až ve Fázi 15.

- **Odhad km (4. 12. 2026):** osobní medián (aspoň 3 skutečná zadání, posledních 10) → medián skutečných km na výběhu (aspoň 3 lidé) → trasa → Nastavení. Platí i pro historii. Skutečné km z Garminu doplní admin na žádost člena.
