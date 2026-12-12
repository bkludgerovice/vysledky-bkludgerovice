# #BehyLudgery – evidence účasti na středečních výbězích

Zadání: [`docs/behyludgery-zadani.md`](../docs/behyludgery-zadani.md).

## Stav fází

| Fáze | Co | Stav |
|---|---|---|
| 1 | Google Sheet – struktura a zakládací skript | ✅ nasazeno |
| 2 | Historie – kostra výběhů (č. 1 = 4. 1. 2023), počty a fotky | ✅ 205 výběhů, počty z fotek 2023–2026 doplněny |
| 3 | Apps Script API – odpípnutí | ✅ nasazeno |
| 4 | Stránka zápisu | ✅ nasazeno |
| 5 | Nasazení na web, kontrola stávajícího webu, QR kód a plakát | ✅ nasazeno 3. 12. 2026 |
| 6 | **Pilot – středa 9. 12. 2026 (výběh č. 206)** | ⏳ připraveno, viz `docs/behyludgery-tahak-streda.pdf` |
| 7 | Hosté – upozornění, schválení, sloučení, „kdo tě přivedl“, žebříček nováčků | ✅ nasazeno |
| 8 | Kilometry – karta na stránce zápisu, zapomenutý zápis, večerní přepočet | ✅ nasazeno |
| 8a | Připomínka km e-mailem ve středu večer | ✅ hotovo 4. 12. 2026, zapíná se v menu |
| 9 | Žebříčky a statistiky | ✅ nasazeno |
| 10 | Body, úrovně, odznaky | ✅ nasazeno |
| 11 | Profil a avatar | ✅ nasazeno |
| 12 | Fotky z výběhů (náhledy, galerie) | ✅ nasazeno |
| 12a | „Najdi se na fotce“ – členové si doplní historické účasti | ✅ nasazeno |
| 12b | Režim trenéra – admin připíše/odebere kohokoli u fotky, i fotografa (+1) | ✅ nasazeno |
| 12c | Virtuální cesta klubu (mapa, zastávky, oslava) + graf km letos vs. minulé roky | ✅ nasazeno |
| 12d | Fotky od členů (nahrání, schválení trenérem, galerie) | ✅ nasazeno |
| 12e | Stránka Soukromí + losování o sezónní cenu (nahrazeno kvartálním losováním, 12q) | ✅ nasazeno |
| 12q | Kvartální losování o ceny (aspoň 9 účastí v kvartálu), výzva pro partnery | ⏳ připraveno |
| 12f | Automatické zálohy tabulky + obnova, postup „Když se něco pokazí“ | ✅ nasazeno 4. 12. 2026 |
| 12g | Počasí k výběhům (Open-Meteo), odznak „Ani pes by nevyšel“, úrovně nad Legendou | ⏳ připraveno, nasazení po pilotu |
| 12m | Sdílené shrnutí „Můj rok / Můj měsíc na #BehyLudgery“ + „Klub v roce“ | ⏳ připraveno |
| 13 | Sdílení obrázků | ✅ nasazeno |
| 14 | PWA (přidat na plochu, ikona) | ✅ nasazeno |
| 15 | Strava | ⏸ odloženo – API Stravy je jen pro předplatitele (rozepsáno v `Strava.gs`, nezapojeno) |
| 16 | Spuštění pro všechny – středa 6. 1. 2027; záložka #BehyLudgery na hlavní stránce výsledků | |

## Fáze 1 – založení Google Sheetu

1. Pod účtem správce na doméně bkludgerovice.cz (ten vlastní i složku s fotkami) vytvoř nový prázdný Google Sheet, pojmenuj ho **#BehyLudgery – data**.
2. V tabulce **Rozšíření → Apps Script**. Projekt pojmenuj **#BehyLudgery**.
3. Vlevo je soubor `Kód.gs` – přejmenuj ho na `Schema` a celý jeho obsah nahraď obsahem souboru [`apps-script/Schema.gs`](apps-script/Schema.gs).
4. Přidej soubor (**+ → Skript**) `Setup` a vlož do něj [`apps-script/Setup.gs`](apps-script/Setup.gs).
5. Uložit (Ctrl+S). Zpátky v tabulce obnov stránku (F5). Za pár sekund se v menu objeví **#BehyLudgery**.
6. **#BehyLudgery → Servis → Založit / opravit strukturu.** Poprvé Google požádá o povolení („Tato aplikace není ověřená“ → Rozšířené → Přejít na #BehyLudgery). Je to tvůj vlastní skript, přístup má jen k této tabulce.

### Co zkontrolovat

- Listy **Členové, Výběhy, Účasti, Odznaky, Nastavení, Fotky** s barevnými hlavičkami. Najetím myši na hlavičku se zobrazí poznámka, co do sloupce patří.
- V **Členech, Výběhech a Účastech** jsou ukázkové řádky („UKÁZKOVÝ ŘÁDEK – smaž“). Ukazují, jak data vypadají. Až je projdeš, smaž je.
- Šedé sloupce na konci Výběhů a Účastí se počítají samy (pojmenovaní / neidentifikovaní účastníci, jméno a datum k účasti). Nepřepisuj je.
- **Nastavení**: vyplň `admin_email`, `km_beh_vychozi`, `km_nw_vychozi`. Řádky s „PŘÍKLAD“ (úrovně, odměny, klubová výzva) uprav podle sebe.
- **Odznaky**: 40 výchozích odznaků. Nechtěný stačí odškrtnout v „Aktivní“, čísla a názvy můžeš měnit.

### Nahrání členů

1. Ze svého seznamu zkopíruj celá jména a vlož je do listu **Členové** do sloupce **Celé jméno** (od prvního volného řádku).
2. Ke každému vyber **Výchozí aktivitu** (běh / NW). Když máš e-maily, vlož je do sloupce **E-mail**.
3. **#BehyLudgery → Členové a klíče → Doplnit ID a výchozí hodnoty členům.** Každý dostane ID (M001…), stav „člen“ a zaškrtnuté Aktivní.
4. Skript hned vypíše kontrolu: neúplná jména, chybějící aktivitu a možné duplicity (porovnává bez diakritiky a bez ohledu na pořadí jména a příjmení). Opravy udělej ručně a kontrolu kdykoli zopakuj přes **Zkontrolovat seznam členů**.

Menu jde spustit opakovaně – nic nesmaže, jen doplní chybějící listy, sloupce, nastavení a odznaky. Tvoje úpravy nepřepíše.

## Fáze 2 – historie výběhů

Ruční tabulka historie neexistuje, jsou jen fotky očíslované podle výběhů. Výběhy se konají **každou středu bez vynechání od 4. 1. 2023 (č. 1)**, takže číslo výběhu jde z data vždy dopočítat (č. 205 = 2. 12. 2026). Jména do historie si později doplní sami členové přes „Najdi se na fotce“ (fáze 12a).

### Aktualizace skriptu

1. V tabulce **Rozšíření → Apps Script**.
2. Obsah souboru `Setup` nahraď novou verzí [`apps-script/Setup.gs`](apps-script/Setup.gs) (`Schema` se změnil jen v ukázkovém řádku, můžeš ho nahradit taky).
3. Přidej nový soubor (**+ → Skript**) `Historie` a vlož do něj [`apps-script/Historie.gs`](apps-script/Historie.gs). Uložit.
4. V tabulce obnov stránku (F5).

### Vygenerování výběhů

1. **#BehyLudgery → Servis → Založit / opravit strukturu.** Do Nastavení přibude sekce *Historie* (datum a číslo prvního výběhu) a do Odznaků odznak **Pamětník**.
2. V Nastavení zkontroluj `km_beh_vychozi` a `km_nw_vychozi` – předvyplní se ke každému výběhu jako odhad.
3. **#BehyLudgery → Servis → Vygenerovat výběhy do dneška.** V listu Výběhy vznikne řádek pro každou středu od č. 1 do poslední středy. Ukázkové řádky z Fáze 1 se smažou.
4. Postupně doplňuj **Počet celkem** (spočítaný z fotky), případně počet běh / NW a **Odkaz na fotku**.

Generátor jde spouštět kdykoli znovu: doplní jen chybějící středy, tvoje vyplněné hodnoty nemění a upozorní, kdyby u některého čísla nesedělo datum. Když je v Nastavení vyplněné `nw_od_cisla`, smaže předvyplněné km NW u výběhů před zavedením Nordic walkingu.

### Rok 2023 a fotky z Google Drive

Soubory `Import2023.gs` a `FotkyDrive.gs` přidej do Apps Scriptu stejně jako `Historie` (+ → Skript, vložit, uložit) a obnov `Setup` (Soubor.gs) novou verzí.

1. **Založit / opravit strukturu** – do Nastavení přibudou `nw_od_cisla` (vyplň číslo výběhu, od kterého se chodí NW) a `fotky_slozka_id` (složka *fotky* na Drivu).
2. **Nahrát data za rok 2023** – výběhy 1–52: počet lidí (vše běh, NW se v roce 2023 nechodil), průměrné km na osobu podle tras A/B jako odhad, v poznámce trasy a počet dětí. Už vyplněný jiný počet nepřepíše.
3. **Doplnit odkazy na fotky z Google Drive** – fotka `57.jpg` se zapíše k výběhu 57. Další fotky téhož výběhu (`96a.jpg`, `96b.jpg`) jdou do listu Fotky. Soubory bez čísla v názvu (`IMG_1234.jpg`) jen vypíše – přejmenuj je na číslo výběhu a spusť znovu.

Skript běží pod účtem, který vlastní tabulku. Tabulka i složka s fotkami mají patřit stejnému účtu (správce na doméně bkludgerovice.cz). Pokud by složku vlastnil jiný účet, musí ji účtu tabulky **nasdílet (Čtenář)**, jinak skript ohlásí, že k ní nemá přístup.

## Fáze 3 – API pro odpípnutí

Soubor [`apps-script/Api.gs`](apps-script/Api.gs) je „backend“, který bude volat stránka s QR kódem. Sám kontroluje časové okno (středa podle Nastavení, výjimky u výběhu v listu Výběhy), jednu účast na člověka a výběh, aktivitu (NW až od `nw_od_cisla`) a nové hosty. Nikdy nevrací e-maily.

### Nasazení

1. V Apps Scriptu přidej soubor **Api** (+ → Skript) a vlož obsah `Api.gs`. Uložit.
2. Vpravo nahoře **Nasadit → Nové nasazení**. U „Vyberte typ“ ozubené kolo → **Webová aplikace**.
   - Popis: `BehyLudgery API`
   - Spustit jako: **Já**
   - Kdo má přístup: **Kdokoli**
3. **Nasadit**, povolit přístup (přibude odesílání e-mailů – upozornění na nové hosty) a zkopírovat **adresu webové aplikace** (končí `/exec`).
4. Při každé další změně kódu: **Nasadit → Spravovat nasazení → tužka → Verze: Nová verze → Nasadit**. Adresa zůstane stejná.

### Vyzkoušení v prohlížeči

Za adresu `…/exec` připiš:

| Co | Připiš | Co uvidíš |
|---|---|---|
| Stav teď | `?akce=stav` | mimo středu „Zápis je otevřený jen ve středu…“ a další výběh |
| Stav v simulovaný čas | `?akce=stav&cas=2026-12-09T17:10` | `"otevreno":true`, výběh 206 |
| Seznam jmen | `?akce=clenove` | jména, ID a výchozí aktivita, žádné e-maily |
| Zkouška zápisu | `?akce=zapis&clen=M001&aktivita=běh&test=1&cas=2026-12-09T17:10` | „ZKOUŠKA – nic se nezapsalo. Díky, …“ |
| Zkouška hosta | `?akce=host&jmeno=Jana Zkušební&aktivita=NW&test=1&cas=2026-12-09T17:10` | „ZKOUŠKA…“, v tabulce nic nepřibude |
| Mimo okno | `?akce=zapis&clen=M001&aktivita=běh&test=1&cas=2026-12-09T18:10` | „Zápis na dnešní výběh skončil v 17:45.“ |

Přes adresu v prohlížeči jde **jen zkouška** – skutečný zápis umí jen stránka (POST) a jen ve středu v okně.

## Fáze 4 – stránka zápisu

Stránka [`zapis/index.html`](zapis/index.html) je cíl QR kódu: `https://vysledky.bkludgerovice.cz/behyludgery/zapis/`. Adresa API je ve sdíleném [`config.js`](config.js) (není tajná, je to veřejná adresa webové aplikace).

- **Poprvé**: člověk začne psát jméno (hledá se bez diakritiky, podle začátku jména i příjmení), klepne na sebe a telefon si ho zapamatuje.
- **Příště**: „Ahoj, Zuzana!“, předvybraná aktivita (výchozí z tabulky, pak naposledy použitá) a velké tlačítko **Jsem tady**. „Nejsem to já“ jméno zapomene.
- **Nejsem v seznamu**: celé jméno + aktivita → zapíše se jako host (admin dostane e-mail).
- **Zapsat někoho dalšího**: po zápisu jde z jednoho telefonu zapsat i někoho bez telefonu – toho si telefon nepamatuje.
- Mimo okno je tlačítko zašedlé a stránka ukáže, kdy je další výběh. Stav se sám obnovuje každou minutu, takže v 16:45 se tlačítko odemkne samo.
- Volba Nordic walking se ukáže jen u výběhů od `nw_od_cisla`.
- Telefon si pamatuje jen jméno a ID (localStorage), nic dalšího.

### Vyzkoušení

Dokud není nasazeno na web, jde stránku otevřít z větve lokálně (`python3 -m http.server` v kořeni repozitáře → `http://localhost:8000/behyludgery/zapis/`). Zkušební režim: připiš `?test=1&cas=2026-12-09T17:10` – zobrazí se žlutý pruh „ZKUŠEBNÍ REŽIM“ a nic se nezapíše.

## Fáze 5 – nasazení na web a QR kód

### Co se nahraje

Sloučením větve `behyludgery` do `main` se na FTP nahrají **jen nové soubory** ve složce `behyludgery/` (`config.js`, `zapis/index.html`, `.htaccess`). Stávající soubory webu se nemění. Apps Script, dokumentace a plakát se nenahrávají (viz `exclude` v `.github/workflows/nasazeni.yml`). Stránka zatím není nikde na webu odkázaná a vyhledávače ji neindexují (`noindex`), takže o ní ví jen ten, kdo má QR kód.

`behyludgery/.htaccess` zapíná `DirectoryIndex index.html` – bez něj WEDOS adresu složky `…/zapis/` neotevře (404). Platí jen pro složku `behyludgery/`.

### Kontrola po nasazení (5 minut)

1. V GitHubu **Actions → Nahrát web na WEDOS** – poslední běh musí být zelený.
2. https://vysledky.bkludgerovice.cz/ – výsledky se načtou, funguje vyhledávání.
3. https://vysledky.bkludgerovice.cz/fotky.html – „Najdi své fotky“ najde fotky, e-diplom jde stáhnout.
4. https://vysledky.bkludgerovice.cz/behyludgery/zapis/?test=1&cas=2026-12-09T17:10 – žlutý pruh ZKUŠEBNÍ REŽIM, vyber jméno, „Jsem tady“ → „Zkouška prošla“.
5. Naskenuj QR kód z plakátu telefonem – otevře se stránka zápisu (bez zkušebního režimu, mimo středu je tlačítko šedé).

### QR kód a plakát

Ve složce [`docs/behyludgery-qr/`](../docs/behyludgery-qr/):

- `plakat-zapis.pdf` – A4 na kontejner (logo, QR, tři kroky, časy). Venku ideálně zalaminovat nebo dát do obalu.
- `qr-zapis.png` / `qr-zapis.svg` – samotný QR kód (web, Facebook, další tiskoviny).
- `plakat.py` – generátor, kdyby se měnily časy nebo text (`python3 docs/behyludgery-qr/plakat.py <složka s fonty Barlow>`).

QR vede na `https://vysledky.bkludgerovice.cz/behyludgery/zapis/` a má nejvyšší opravu chyb (H), takže snese i poškrábání. Adresa se nikdy nemění – změny se dělají jen na stránce a v tabulce, plakát zůstává.

## Fáze 8 – kilometry, zapomenutý zápis, přepočet

Rozhodnutí (3. 12. 2026): km se zadávají **na důvěru**, zapomenutý zápis jde doplnit **týž den do půlnoci**. Připomínka byla původně jen na stránce; **od 4. 12. 2026 navíc e-mailem** (viz Fáze 8a).

### Pro členy (stránka zápisu)

- Pod „Ahoj, Jano!“ je karta **Moje kilometry**: posledních 8 účastí, souhrn letos / celkem.
- Při zápisu se uloží odhad (≈ 8 km podle trasy). Po výběhu karta svítí červeně: **„Kolik jsi dnes uběhla?“** – napíše skutečné km a uloží. Opravit jde 7 dní po výběhu.
- Po 17:45 do půlnoci je místo „Jsem tady“ tlačítko **„Byl/a jsem tam – zapsat“** pro toho, kdo se na místě zapomněl zapsat. V Účastech má poznámku „Zapsáno dodatečně…“.

### Pro admina (tabulka)

| Co | Jak |
|---|---|
| Počet lidí na výběhu | Přepočet zapíše do Výběhů počet zápisů (celkem / běh / NW). Když je na fotce víc lidí, **přepiš Počet celkem vyšším číslem** – přepočet ho nikdy nesníží. Rozdíl ukazuje sloupec „Neidentifikovaných“. |
| Jiná trasa (např. 11 km) | Změň u výběhu **Km běh** / **Km NW**. Přepočet upraví všechny účasti, které mají km jen odhadem. Skutečné km členů nemění. |
| Někdo se nezapsal | Přidej řádek do **Účastí**: jen *Číslo výběhu* a *ID člena* (aktivita a km nepovinné). Přepočet doplní ID záznamu, zdroj „admin“, aktivitu podle člena a km. |
| Špatný zápis | Smaž řádek v Účastech. (Počet ve Výběhech se sám nesníží – oprav ho ručně.) |

Přepočet běží automaticky každý den kolem **21:00 a 2:00** (zapíná se jednou v menu), ručně přes **#BehyLudgery → Přepočítat účasti a počty**.

**Odhad km** (rozhodnutí 4. 12. 2026) – kdo nemá u účasti skutečné km, dostane odhad v tomto pořadí:

1. **osobní** – medián jeho posledních 10 skutečných km (stejná aktivita), má-li jich aspoň 3,
2. **podle výběhu** – medián skutečných km ostatních na tomtéž výběhu, zadali-li je aspoň 3 lidé,
3. **trasa** u výběhu (Km běh / Km NW), 4. **výchozí** z Nastavení.

Přepočítává se každou noc i pro historii. Lidé z fotky bez jména (Neidentifikovaných) se do klubových km počítají mediánem výběhu, jinak trasou. Medián = prostřední hodnota, jeden extrém (25 km) odhad neposune. Skutečné km z Garminu/Stravy doplní admin (zdroj admin, *Km je odhad* = FALSE) a odhady ostatních účastí toho člověka se samy zpřesní.

**Fotky výběhů z Drivu se přiřazují samy** se stejným přepočtem (od 4. 12. 2026): nahraj fotku do složky z `fotky_slozka_id` (i do podsložky) a pojmenuj ji číslem výběhu – `206.jpg` je hlavní fotka, `206a.jpg`, `206b.jpg`… další do galerie. Ve 21:00 nebo 2:00 se zapíše do tabulky a ukáže na webu. Hned to jde přes menu **Doplnit odkazy na fotky z Google Drive**. Soubory bez čísla v názvu (IMG_1234.jpg) se přeskočí. Nasazení: nahradit v Apps Scriptu **FotkyDrive.gs** a **Kilometry.gs** a uložit (nová verze webové aplikace není potřeba).

### Nasazení

1. **Rozšíření → Apps Script**: nahraď obsah souborů **Api** a **Setup** novými verzemi, přidej soubor **Kilometry** (+ → Skript) s obsahem [`apps-script/Kilometry.gs`](apps-script/Kilometry.gs). Uložit.
2. **Nasadit → Spravovat nasazení → tužka → Verze: Nová verze → Nasadit.**
3. V tabulce F5, pak **#BehyLudgery → Automatické úlohy → Zapnout automatický přepočet (21:00 a 2:00)**. Google požádá o nové povolení (spouštění podle času) – povolit.
4. Pak se nahraje nová stránka na web (sloučení do `main`).

Zkouška bez zápisu: `…/behyludgery/zapis/?test=1&cas=2026-12-09T20:00` (večer – karta km), `cas=2026-12-09T19:00` (dodatečný zápis).

## Fáze 8a – připomínka km e-mailem (`Pripominky.gs`)

- Každou středu kolem **20:00** (Nastavení `pripominka_cas`) dostane e-mail každý, kdo se na dnešní výběh zapsal, má v listu Členové **E-mail** a ještě nedoplnil skutečné km (má jen odhad). Kdo km doplnil, nic nedostane. Hosté bez e-mailu taky ne.
- E-mail: „Kolik jsi dnes uběhl/a?“, odhad km, červené tlačítko **Doplnit kilometry** (stránka zápisu). Odesílá se z účtu, pod kterým běží skript, jako „BK Ludgeřovice – #BehyLudgery“; odpověď jde na `admin_email`.
- Každý výběh se připomíná **jen jednou**. Zrušený výběh se nepřipomíná.
- **Vypnout:** Nastavení `pripominka_zapnuta = ne`. Kdo připomínky nechce, odpoví na e-mail → admin mu smaže e-mail v listu Členové.
- Limit Googlu: 100 e-mailů denně (běžný Gmail) / 1 500 (Google Workspace).

Nasazení: do Apps Scriptu přidat soubor **`Pripominky.gs`**, nahradit **`Setup.gs`** → uložit → obnovit tabulku → **#BehyLudgery → Automatické úlohy → Zapnout připomínky km e-mailem (středa večer)** → pro kontrolu **Poslat mi ukázku připomínky km** (přijde na `admin_email`). Nové nasazení webové aplikace není potřeba.

## Fáze 9 – žebříčky a statistiky

Stránka [`index.html`](index.html) → `https://vysledky.bkludgerovice.cz/behyludgery/` (zatím nikde neodkázaná, jen ze stránky zápisu).

- **Klubová výzva**: km všech na výbězích v sezóně proti cíli `klubova_vyzva_km` z Nastavení (počítá i nezapsané podle počtu z fotky × km trasy).
- **Dlaždice**: výběhů a účastí letos, průměr lidí na výběh, rekordní účast.
- **Žebříček**: sezóna (rok) nebo celkem × vše / běh / NW × podle účastí / km / série. Medaile pro první tři, štítky *ty* (podle telefonu), *nově* (první sezóna = kandidát na objev sezóny) a *🎟 losování* (aspoň `losovani_min_ucasti` účastí). Nad žebříčkem odměna z Nastavení. Km s odhadem: „z toho ≈ …“.
- **Graf**: průměr lidí na výběh po měsících, s tabulkou po letech.
- **Stránka zápisu**: v kartě Moje kilometry přibyla série a „Nejčastěji chodíš s…“.

Pravidla: veřejně jen **členové a schválení hosté** (`host_čeká` až po schválení), sloučená ID se sečtou cílovému člověku, jedna účast na člověka a výběh. **Série** = konané výběhy po sobě (zrušený nepřeruší); sezónní série začíná v lednu znovu. Data jsou 10 minut v mezipaměti, večerní přepočet ji smaže.

### Nasazení

1. **Apps Script**: nahraď **Api** a **Kilometry**, přidej nový soubor **Statistiky** ([`apps-script/Statistiky.gs`](apps-script/Statistiky.gs)). Uložit.
2. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
3. Pak se nahraje stránka na web (sloučení do `main`).

## Fáze 10 – body, úrovně, odznaky

Počítá se vše z existujících účastí (i zpětně za 2023–2026), nic se nezapisuje – pravidla a čísla jsou v listech **Odznaky** a **Nastavení** (sekce Body, Úrovně), takže se dají měnit bez programování.

- **Stránka zápisu**: v kartě Moje kilometry úroveň, body (celkem a letos), ukazatel do další úrovně, získané odznaky (z každé řady jen nejvyšší) a „Na dosah“ – 3 nejbližší odznaky s postupem. Po zápisu oslava **„Dnes jsi získala nový odznak…“**.
- **Žebříček**: řazení **Body**, úroveň pod jménem, ikony posledních odznaků; sekce **Co se dá získat** (kolik lidí má který odznak) a **Body a úrovně**.

### Nasazení

1. **Apps Script**: nahraď **Api**, **Setup**, **Kilometry** a **Statistiky**, přidej nové soubory **Odznaky** a **FotkyPocet**. Uložit.
2. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
3. V listu **Odznaky** přepiš u `serie-8`, `serie-12`, `serie-26` název na „8 / 12 / 26 střed v řadě“ (stará gramatika z Fáze 1).
4. Pak se nahraje stránka na web (sloučení do `main`).

## Fáze 11–14 – profil, fotky, „Najdi se na fotce“, sdílení, PWA

- **Profil** `/behyludgery/profil/?id=M001` (klik na jméno v žebříčku; bez `id` vlastní profil podle telefonu): avatar, úroveň a body, dlaždice, odznaky, „Na dosah“, sezóny, parta, všechny účasti s fotkou. Veřejný – jen jméno, avatar, účasti, km a odznaky.
- **Avatar**: 16 klubových (emoji v kruhu) nebo iniciály. Mění si ho člen sám na svém profilu, ukládá se do Členové → Avatar (`a01`–`a16`, prázdné = iniciály). Žádné nahrávání fotek.
- **Fotky výběhů**: API `?akce=nahled&cislo=N` vrací zmenšený náhled z Drivu (Drive zůstává soukromý, mezipaměť 6 h). Fotku skryješ tak, že u výběhu smažeš *Odkaz na fotku* (počet zůstane).
- **Najdi se na fotce** `/behyludgery/fotky/`: mřížka výběhů s fotkou (filtr rok, „jen kde chybí jména“), detail s fotkou a jmény, tlačítko **Byl/a jsem tam** (zdroj *fotka*, km odhadem, NW až od `nw_od_cisla`). Nikdy víc jmen, než je lidí na fotce; dnešní a budoucí výběhy jen přes QR. Vlastní doplnění jde vzít zpět („Nebyl/a jsem tam“), QR účasti ne.
- **Sdílení**: obrázek v klubovém designu (příspěvek 1080×1350 / příběh 1080×1920) – přehled z profilu, každý odznak, účast s fotkou jako pozadím, oslava po zápisu. Vytváří se jen v telefonu; na mobilu systémové sdílení, jinak stažení.
- **PWA**: `manifest.webmanifest`, ikony, `sw.js` jen pro `/behyludgery/` (stránky nejdřív ze sítě, API se nikdy neukládá). Na telefonu „Přidat na plochu“ → otevře se stránka zápisu.
- Společné soubory nových stránek: `spolecne.css`, `spolecne.js` (API, avatary, sdílení, náhledy fotek).

### Nasazení

1. **Apps Script**: nahraď **Api**, **Setup**, **Kilometry**, **Statistiky**, přidej nový soubor **Profil**. Uložit.
2. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
3. V tabulce F5 → menu **#BehyLudgery → Fotky → Vyzkoušet fotky na webu**. Poprvé se Google zeptá na nové oprávnění (*připojení k externí službě* – náhledy fotek z Drivu) → Povolit. Má se ukázat „Náhled fotky výběhu č. … funguje“.
4. Pak se nahrají stránky na web (sloučení do `main`).

## Fáze 7 – hosté

- Kdo není v seznamu, klepne na stránce zápisu na „nový účastník“, napíše celé jméno a může vybrat, **kdo ho přivedl** (uloží se do sloupce *Pozval (ID)* → odznak 📣 Přiveď parťáka, až má host 3 účasti).
- Host se hned zapíše (Stav `host_čeká`), adminovi přijde e-mail. V žebříčku je **až po schválení**.
- **Schválení:** menu **#BehyLudgery → Schválit čekající hosty** ukáže jména a schválí všechny najednou. Duplicitu (člověk už v seznamu je) nejdřív slouč: *Sloučit do ID* = jeho ID, Stav = `sloučen`.
- Nováčci: odznak 🌱 **První výběh** (5 bodů), v žebříčku štítek „nově“ a přepínač **🌱 Nováčci** (jen ti, kdo v sezóně přišli poprvé).

## Fáze 12c – virtuální cesta a graf km

- Klubové km sezóny posouvají běžce po mapě. Trasa podle Nastavení `klubova_cesta`: **maratony** (výchozí – Košice, Vídeň, Praha, Berlín … Řím, Marathón → Athény, 7 126 km), `evropa` (okruh Evropou, 7 053 km), `afrika` (na Kilimandžáro, 8 053 km). `klubova_cesta_od` = od které sezóny se počítá (2027); do té doby web ukazuje start.
- Žebříček: karta s mapou, zajímavostí o poslední zastávce a seznamem zastávek. Stránka zápisu: malá mapa a při dosažení nové zastávky oslava se sdílením (jednou na telefonu).
- Mapy jsou předpočítané soubory `cesta-<id>.json` (obrysy zemí Natural Earth, public domain). Novou trasu přidá Claude skriptem – stačí říct města.
- **Osobní cesta „Republikou z Ludgeřovic“** (1 163 km – všechna krajská města, Lysá hora, Sněžka, Praděd): v profilu mapa s avatarem člověka, počítají se jeho km za celou dobu, po objetí republiky jede další kolo. Na stránce zápisu po středě oslava „📍 Tvoje cesta republikou: …“, když dorazí do další zastávky. Sdílený obrázek z profilu.
- Graf **Společné kilometry**: průběžný součet km klubu po středách, letos červeně, minulé roky šedě, nahoře „o kolik jsme před/za loňskem“.

### Nasazení fází 7 a 12c
1. Apps Script: nahraď **Api**, **Setup**, **Statistiky**, **Odznaky** → uložit → **Nová verze**.
2. V tabulce F5 → **#BehyLudgery → Servis → Založit / opravit strukturu** (doplní odznak První výběh a řádky `klubova_cesta`, `klubova_cesta_od` do Nastavení).
3. Nahrát web.

## Fáze 12b – režim trenéra

Admin může na stránce „Najdi se na fotce“ připsat k výběhu kohokoli (třeba podle fotky lidi, kteří se sami nedoplní) a odebrat jakoukoli účast kromě zápisů přes QR.

- **Zapnutí:** v tabulce menu **#BehyLudgery → Zapnout režim trenéra (nový klíč)** → zkopíruj klíč. Na `/behyludgery/fotky/` dole klepni na **Režim trenéra** a klíč vlož. Prohlížeč si ho pamatuje, nahoře svítí černý pruh „Režim trenéra“ (tlačítko Ukončit).
- **V detailu fotky:** hledací pole na jméno → klepnutím připíšeš (aktivita podle člena, NW až od `nw_od_cisla`, zdroj *admin*, poznámka „Doplnil trenér podle fotky“). Limit počtu lidí z fotky pro trenéra neplatí. × u jména účast odebere.
- **Fotograf:** zaškrtni **📷 Fotil/a – na fotce není** a vyber jméno. Účast dostane poznámku „Fotograf – není na fotce…“ a **Počet celkem** u výběhu se zvýší o 1. Když fotografa odebereš, počet se zase o 1 sníží. V detailu je u jména „📷 fotil/a“.
- **Bezpečnost:** kdo má klíč, může připisovat a mazat. Nový klíč z menu starý hned zneplatní, **Vypnout režim trenéra** zneplatní všechny.
- Nasazení: Apps Script – nahraď **Api**, **Setup**, **Profil**, **Statistiky** → Nová verze.

## Fáze 12d – fotky od členů

- V detailu výběhu na „Najdi se na fotce“ je tlačítko **📷 Přidat fotku** (jen pro vybrané jméno, k dnešnímu a minulým výběhům). Fotka se zmenší už v telefonu (max. 1600 px, JPEG) a uloží do soukromé složky na Drivu **„#BehyLudgery – fotky od členů“** (založí se sama, ID ve vlastnosti skriptu `slozka_fotek`) a do listu **Fotky** se stavem `čeká`.
- Adminovi přijde e-mail (vypneš v Nastavení `upozornit_na_fotky` = `ne`). **Schválení:** v režimu trenéra je v detailu výběhu „Fotky ke schválení“ → ✓ Schválit / Skrýt. Jde to i ručně v listu Fotky (Stav = `schváleno` / `skryto`).
- Schválené fotky vidí všichni v galerii pod hlavní fotkou (se jménem autora); výběh bez klubové fotky dostane jako hlavní první schválenou. Drive zůstává soukromý, náhledy jdou přes API.
- Limity: 3 fotky od jednoho člověka k výběhu, 40 fotek za den celkem, max. ~2 MB.
- Po zápisu přes QR je na stránce zápisu odkaz **📷 Přidej fotku z dnešního výběhu**.

### Nasazení
1. Apps Script: nahraď **Api**, **Profil**, **Statistiky**, **Setup**, přidej nový soubor **FotkyClenu** → uložit → **Nová verze**.
2. Nahraď i **Setup**. V tabulce F5 → **#BehyLudgery → Fotky → Vyzkoušet fotky od členů**: založí složku na Drivu a ověří zápis. (Oprávnění k Drivu skript má už od fáze 11, takže se Google většinou nic neptá.)
3. Nahrát web.

## Soukromí a losování

- **Soukromí** `/behyludgery/soukromi/`: krátká informace pro členy – co je veřejné, co nikdy, co se ukládá, kde a jak o smazání požádat. Odkaz je v patičce všech stránek.
- **Losování o sezónní cenu:** menu **#BehyLudgery → Vylosovat výherce sezóny** → napiš rok (prázdné = letošní). Ukáže, kdo je v osudí (veřejní členové a schválení hosté s aspoň `losovani_min_ucasti` účastmi v sezóně), po potvrzení náhodně vybere jednoho. Výsledek se uloží do vlastností skriptu (`losovani_<rok>`) a v žebříčku se u dané sezóny ukáže „🎉 Vylosováno: …“. Losovat jde znovu (předchozí výsledek se přepíše).

### Nasazení
1. Apps Script: nahraď **Setup**, **Statistiky**, přidej nový soubor **Losovani** → uložit → **Nová verze**.
2. Nahrát web.

## Fáze 12g – počasí, „Ani pes by nevyšel“, úrovně nad Legendou

### Počasí (`Pocasi.gs`, list **Počasí**)

- Večerní přepočet (21:00 a 2:00) stáhne z **Open-Meteo** (zdarma, bez registrace a klíče) počasí v Ludgeřovicích během výběhu (Nastavení `pocasi_od`–`pocasi_do`, výchozí 17:00–18:30): nejnižší teplotu, srážky (déšť i sníh v mm vody), kód počasí a ikonu.
- Ukládá se do vlastního listu **Počasí** (jeden řádek na výběh). Do listu Výběhy se sloupce nepřidávaly, aby se nerozbily dopočítávané sloupce na jeho konci ani obnova ze starších záloh.
- **Nepříznivý výběh** = srážky aspoň `pocasi_srazky_mm` (výchozí 0,5 mm) **nebo** teplota pod `pocasi_teplota_pod` (výchozí 0 °C). Hranice jsou v Nastavení (sekce Počasí), vypnout jde `pocasi_zapnuto = ne`.
- **Ruční přepis:** sloupec **Nepřízeň – trenér** = `ano` / `ne` (prázdné = platí automatika). Skript ho nikdy nepřepíše. Ikonu jde taky přepsat ručně.
- Výběh z posledního týdne se stáhne z předpovědního modelu (zdroj *předpověď*), po týdnu se sám nahradí přesnějším archivem (*archiv*). Poprvé se jedním dotazem stáhne celá historie od roku 2023. Zrušené výběhy se přeskočí.
- Výpadek Open-Meteo přepočet nezastaví, počasí se doplní příště. Ručně: menu **Stáhnout počasí k výběhům (i historii)**.
- Web: u výběhu malá ikonka a teplota („🌧️ 3 °C“, u nepříznivého navíc 🐕) – Najdi se na fotce (mřížka i detail) a seznam účastí v profilu.

### Odznak „Ani pes by nevyšel“ 🐕

Tři stupně v listu Odznaky: `pes-1` bronz (1 nepříznivý výběh, 10 bodů), `pes-5` stříbro (5, 25 bodů), `pes-10` zlato (10, 50 bodů). Počítá se zpětně z celé historie a ukazuje se i v „Na dosah“. Na webu je vidět jen nejvyšší získaný stupeň. Odznak přijde až po večerním stažení počasí (ne hned po zápisu přes QR).

### Úrovně nad Legendou

Do Nastavení (Úrovně) přibudou **Nesmrtelný středař 4000**, **Ludgeřovická ikona 6500**, **Strážce středy 10000**. Do existující tabulky je doplní menu **Založit / opravit strukturu** (jen chybějící řádky, upravené hodnoty se nemění). Web bere úrovně z tabulky, takže ukazatel „Do úrovně … chybí …“ funguje i nad Legendou.

### Nasazení

1. Tabulka: **#BehyLudgery → Zálohovat teď**.
2. Apps Script: nahraď **Schema, Setup, Kilometry, Statistiky, Odznaky, Profil, Zaloha**, přidej nový soubor **Pocasi** → uložit.
3. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
4. Tabulka F5 → **#BehyLudgery → Servis → Založit / opravit strukturu** (list Počasí, Nastavení Počasí + 3 úrovně, 3 odznaky).
5. **#BehyLudgery → Servis → Stáhnout počasí k výběhům (i historii)** → „Počasí: zapsáno … výběhů“. Oprávnění k externí službě skript má od Fáze 11.
6. Nahrát web (sloučení do `main`): mění se `spolecne.js`, `fotky/index.html`, `profil/index.html`.

## Fáze 12h – stránka „Jak to funguje“, skrytí ze žebříčku, parťák +5, km 1–30

- **Stránka `jak-to-funguje/`** s pravidly pro členy (text schválil David 4. 12. 2026). Je napsaná s výchozími čísly; body, úrovně, hranici losování, bonusy odznaků a meze km po načtení přepíše podle tabulky (`?akce=zebricek` vrací nově `pravidla` a katalog odznaků má i bonus a hodnotu). Vypnutý odznak se na ní nepopisuje. Odkazy ze žebříčku, profilu a Soukromí.
- **Jeden uvítací odznak:** za první účast jen 🌱 První výběh. Nová tabulka už nezaloží `ucast-beh-1` / `ucast-nw-1`; v existující je vypni v listu Odznaky (odškrtni Aktivní).
- **Přiveď parťáka:** nově `body_parta_prvni` (výchozí 5) hned po první účasti přivedeného, 20 bodů (`body_parta`) při 3 účastech zůstává. Body se připíšou do sezóny té 1. / 3. účasti (dřív do aktuálního roku).
- **Skrýt v žebříčku:** nový sloupec na konci listu Členové (zaškrtávátko). Skrytý člověk má body, odznaky, úroveň, svůj profil i místo v losování; jeho jméno se neukáže v žebříčku, u výběhu, v partě ostatních, u fotek ani u výherce losování („vylosovaný člen“). Do klubových čísel se počítá.
- **Km 1–30:** ruční zadání km bere meze z Nastavení (`km_min` nový, výchozí 1; `km_max` 30). Import ze Stravy má dál vlastní meze 0,5–60 km.
- **Odměny na webu:** u filtru Nováčci se ukáže Objev sezóny; když je `losovani_cena` prázdná, žebříček o losování píše „O co se losuje, oznámíme“. Vzorové odměny v Nastavení se na webu ukazují – kdo je nechce jmenovat, vymaže je.

### Nasazení

1. Tabulka: **#BehyLudgery → Zálohovat teď**.
2. Apps Script: nahraď **Schema, Setup, Api, Kilometry, Statistiky, Odznaky, Profil, FotkyClenu, Losovani** → uložit.
3. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
4. Tabulka F5 → **#BehyLudgery → Servis → Založit / opravit strukturu** (sloupec Skrýt v žebříčku, Nastavení `body_parta_prvni` a `km_min`).
5. V listu Odznaky odškrtni **Aktivní** u `ucast-beh-1` a `ucast-nw-1`.
6. Nahrát web (sloučení do `main`): nová `jak-to-funguje/index.html`, mění se `index.html`, `profil/index.html`, `soukromi/index.html`, `sw.js`.

## Fáze 12i – zápis jen u kontejneru (GPS) a přehlednější odznaky

- **Poloha při zápisu přes QR.** Stránka `zapis/` hned po načtení (když je zápis otevřený) požádá o polohu (Geolocation API, vysoká přesnost) a ukáže, jestli ji má. Po klepnutí „Jsem tady“ počká nejvýš ~15 s na dost přesnou polohu a pošle ji serveru. **Rozhoduje server** (`overitPolohu_` v `Api.gs`, haversine): zápis jen do `poloha_okruh_m` (výchozí 150 m) od kontejneru a při přesnosti pod `poloha_presnost_m` (výchozí 100 m). Platí pro členy i nové účastníky; trenér/admin zapisuje dál bez polohy.
- **Souřadnice kontejneru jsou jen v tabulce** (Nastavení, sekce Poloha: `poloha_sirka`, `poloha_delka`; jde vložit i „49.89…, 18.24…“ z Map Google do `poloha_sirka`). Web je nezná a API je nevrací. **Prázdné = kontrola vypnutá** (zápis jako dosud).
- **Dodatečný zápis** (po skončení okna do půlnoci) chce polohu taky, dokud je `poloha_i_dodatecne` = ano; `ne` = dodatečný zápis jde i z domu.
- Hlášky (tykání, vždy s „řekni trenérovi, zapíše tě ručně“): bez polohy / nepřesná poloha / „Jsi moc daleko od startu. Povol polohu a zkus to u kontejneru.“ Kdo už je zapsaný, dostane „už jsi zapsaný“ i bez polohy. Zkouška `?test=1` polohu kontroluje taky a ve zprávě ukáže vzdálenost od startu – tím jde ověřit souřadnice přímo u kontejneru.
- **Účasti:** 3 nové sloupce **až za šedými vzorci** (L–N): Poloha (GPS), Vzdálenost od startu (m), Přesnost GPS (m). V `Schema.gs` jako `zaVzorci`; vzorce Jméno/Datum se nehýbou. Záloha i obnova je berou (starší záloha bez nich je nechá být). Odmítnuté pokusy se nikam nezapisují.
- **Odznaky v žebříčku:** milníky jsou medaile s číslem – účasti kruh (bronz 10–25, stříbro 50–100, zlato 150+), km zaoblený čtverec (bronz 50–100, stříbro 250–500, zlato 1000+), série šestiúhelník (bronz 4–8, stříbro 12, zlato 26); stejně v katalogu i na profilu. „Ani pes by nevyšel“ zůstává 🐕 (stupeň je v názvu). U jména jen nejvyšší odznak z každé řady a nejvýš 3 nejcennější (podle bonusu), zbytek „+N“ → profil. Štítky „nově“ a „losování“ zůstávají.
- Soukromí: doplněna poloha při zápisu.
- Stránky načítají `spolecne.js` / `spolecne.css` s `?v=12j`: service worker jinak při prvním otevření po nasazení dal starou verzi ze své mezipaměti a nová stránka spadla („Profil nenalezen“). **Při každé změně `spolecne.*` zvyš `?v=` ve všech stránkách.**
- **Menu v tabulce:** v hlavním menu #BehyLudgery jen běžné věci (Přepočítat účasti a počty, Schválit čekající hosty, režim trenéra, Zálohovat teď, Vylosovat výherce sezóny). Ostatní (struktura, import, automatické úlohy, zkoušky fotek, klíč pro fotky, obnova ze zálohy) je v podmenu **Servis**. Žádná položka nezmizela.

### Nasazení

1. Tabulka: **#BehyLudgery → Zálohovat teď**.
2. Apps Script: nahraď **Schema, Setup, Api, Zaloha** → uložit.
3. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
4. Tabulka F5 → **#BehyLudgery → Servis → Založit / opravit strukturu** (3 sloupce za vzorci v Účastech, sekce Poloha v Nastavení).
5. Do Nastavení vyplň `poloha_sirka` a `poloha_delka` (souřadnice kontejneru). Dokud jsou prázdné, kontrola je vypnutá.
6. Ověření u kontejneru: `…/behyludgery/zapis/?test=1&cas=2026-12-16T17:10` → „Jsem tady“ → zpráva ukáže vzdálenost od startu.
7. Nahrát web (sloučení do `main`): mění se `zapis/index.html`, `index.html`, `profil/index.html`, `soukromi/index.html`, `spolecne.js`, `spolecne.css`, `sw.js`.

## Fáze 12j – profil jen pro svého majitele (klíč zařízení)

- **Klíč člena:** při prvním *vlastním* zápisu u kontejneru (ověřená poloha, ne „Zapsat někoho dalšího“) dostane telefon tajný klíč (`localStorage` `behy-klic`). V listu Členové je jen jeho otisk SHA-256 (nový sloupec na konci „Klíč zařízení (otisk)“). Další zápisy klíč nemění. Kdo je už zapsaný trenérem a naskenuje QR u kontejneru, klíč dostane taky.
- **Server bez platného klíče odmítne** úpravy za konkrétního člena: avatar, km, „Najdi se na fotce“ / „nebyl jsem“, nahrání fotky. Zápis účasti dál hlídá GPS, režim trenéra se nemění. Klíč se posílá jako `klicClena` jen k vlastnímu ID; API ho ani otisk nikdy nevrací.
- **Přechod:** `klic_povinny` v Nastavení (Správa). `ne` (výchozí) = kdo klíč ještě nemá, upravuje jako dřív; kdo ho má, už jen s ním. `ano` = bez klíče nic.
- **Další zařízení:** na profilu v mobilu „Přidat zařízení“ → 6místný kód na 10 minut (jen jednou). Na počítači profil → „Jsi to ty?“ → „Mám kód z mobilu“. Po 30 špatných pokusech zámek na 10 minut.
- **Admin (menu Servis):** „Vydat nový klíč členovi (kód pro telefon)…“ – starý klíč přestane platit, ukáže kód na 6 hodin. „Zneplatnit klíč členovi…“ – nový klíč dostane při příštím zápisu u kontejneru.
- Texty: Jak to funguje (Tvůj profil je jen tvůj), Soukromí, patička zápisu. Test `klic.test.js`.

### Nasazení

1. Web (sloučení do `main`) může jít první – starý Apps Script nové údaje ignoruje.
2. Tabulka: **#BehyLudgery → Zálohovat teď**.
3. Apps Script: nahraď **Schema, Setup, Api, Profil, Kilometry, FotkyClenu** → uložit → **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit**.
4. Tabulka F5 → **#BehyLudgery → Servis → Založit / opravit strukturu** (sloupec Klíč zařízení, Nastavení `klic_povinny`).
5. Až budou mít klíč všichni aktivní (po pár středách), přepni `klic_povinny` na `ano`.

## Fáze 12k – počet lidí ze společných fotek (Gemini)

- **Nahrání fotky** (stránka Najdi se na fotce): člen vybere *Společná fotka běžců*, *Společná fotka NW* nebo *Jiná fotka*. Uloží se do listu Fotky, sloupec *Co je na fotce* (za původními sloupci, admin ho může opravit; Drive fotky mají sloupec prázdný = nepočítají se).
- **Hlavní fotka z Disku** (206.jpg → Výběhy, *Odkaz na fotku*) = společná fotka **běžců**. Počítá se od výběhu `gemini_od_vybehu` (Nastavení, výchozí 206), výsledek ve Výběhách *Lidí na hlavní fotce (AI)* a *Hlavní fotka – stav*. Další fotky z Disku (206b.jpg) jdou do listu Fotky bez druhu = nepočítají se, dokud admin nevyplní *Co je na fotce*.
- **Noční přepočet** (21:00 a 2:00) pošle společné fotky (běh / NW, neskryté, ještě nespočítané) do Gemini API a číslo zapíše do *Lidí na fotce (AI)*, čas nebo chybu do *Počítání – stav* (po 3 chybách konec, smazáním buňky znovu). Max. 8 fotek za běh. Fotka jde jako náhled 1600 px.
- **Počty ve Výběhách**: *Odhad z fotek – běh / NW* – za skupinu vždy jedno číslo, fotky se nesčítají: běh = hlavní fotka z Disku, když je spočítaná (fotky běžců z webu se pak nezohlední), jinak nejvyšší z webových fotek běžců; NW = nejvyšší z webových fotek NW. *Jiná* a fotky bez druhu se nepočítají. Počet běh = víc z (zápisy běh) a (odhad běh + fotografové běh), stejně NW, celkem = součet. Přepočet počty dál jen zvyšuje. Zaškrtnuté *Počet ručně* = přepočet výběh nemění.
- **Klíč**: Vlastnosti skriptu → `gemini_klic` (nikdy do tabulky ani repozitáře), jen placená verze Gemini API (fotky se pak nepoužívají k trénování). Nastavení, sekce *Lidé na fotkách*: `gemini_pocitat` (ano/ne), `gemini_model` (výchozí `gemini-flash-latest`). Menu **Fotky → Spočítat lidi na fotkách teď (Gemini)** spočítá hned a přepočítá.
- Osobní km, body a odznaky dostávají dál jen zapsaní; vyšší počet zvedne jen klubové km (nepojmenovaní dostanou medián km výběhu) a rekordy účasti.
- Test: `test/lidi.test.js`.

## Fáze 12l – rychlejší načítání

- **Uložená data v telefonu:** `B.rychle(akce, params, hotovo)` (spolecne.js) ukáže hned poslední známá data (`localStorage` `behy-c-…`) a po odpovědi API stránku překreslí. Používá žebříček (`index.html`), Jak to funguje a profil. Zápis, stav okna a režim trenéra jdou dál vždy jen živě.
- **Snímek pro první návštěvu:** GitHub Action `.github/workflows/snimek.yml` každých ~15 minut stáhne `?akce=zebricek` a `?akce=vybehy` a nahraje je přes FTP do `behyludgery/snimek/` (jen platná odpověď s `ok:true`). Bez uložených dat stránka nejdřív ukáže snímek. Service worker snímek neukládá. Žádné nové klíče – používá FTP tajemství z nasazení.
- Nic v Apps Scriptu se nemění.

## Fáze 12m – „Můj rok / Můj měsíc na #BehyLudgery“ a „Klub v roce“

- **Profil**: nová červená karta nahoře s přepínačem **Rok / Měsíc** a výběrem období. Ukazuje účasti z konaných střed, km, nejdelší sérii v období, nové odznaky (nebo docházku), nejdrsnější středu (nejdřív „Ani pes by nevyšel“, pak nejnižší teplota), s kým nejčastěji (jen křestní jména) a seznam odznaků. Tlačítko **Sdílet můj rok / měsíc** udělá obrázek 4:5 nebo 9:16 s patičkou „Každou středu startujeme v Ludgeřovicích“ a adresou aplikace; k obrázku se přidá text s odkazem.
- Výchozí období: v prosinci letošní rok, v lednu loňský, jinak měsíc (první týden toho minulého). Dokud v období zbývá středa, je u něj **ZATÍM**.
- **Hlavní stránka**: v prosinci a lednu karta **Klub v roce** (společné středy, km, zapsaní lidé, nováčci, rekordní a nejdrsnější středa) s tlačítkem Sdílet.
- **Zápis**: v prosinci, první lednový týden a první týden každého měsíce je po zápisu odkaz na vlastní shrnutí.
- Data počítá Apps Script v `profil_` (`shrnuti`) a v žebříčku (`klub.roky[rok].novacku`, `.drsna`, `pristiStreda`). Mezipaměť žebříčku má nový klíč `zebricek-v3`.

### Nasazení

1. **Apps Script**: nahraď **Profil** a **Statistiky**. Uložit.
2. **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
3. Pak se nahraje web (sloučení do `main`). Sdílené soubory mají `?v=12o` a service worker `behy-v14`.

## Fáze 12n – kontrola nasazení a testy před ostrým startem

- **Otisky souborů Apps Scriptu**: každý `.gs` končí řádkem `VERZE_SOUBORU_['Api'] = '…';` (otisk zbytku souboru). Nasazený skript je vrací přes `?akce=verze`, web má otisky z repozitáře v `behyludgery/verze-skriptu.json`.
- **Stránka `/behyludgery/kontrola/`** (není v menu, `noindex`): porovná server s webem (`main`) a s větví `behyludgery`. Zeleně = sedí, červeně = soubor chybí, je starý nebo nahraný jen napůl → odkaz „nahrát“ vede rovnou na Raw soubor. Po každém nasazení Apps Scriptu ji stačí otevřít.
- **Chybějící funkce** (typicky nenahraný soubor) už nevrací „Něco se pokazilo“, ale `kod: 'chyba_nasazeni'` s názvem funkce a odkazem na kontrolu.
- **Service worker `behy-v17`**: `config.js`, `cesta.js` a JSON bez `?v=` jdou vždy nejdřív ze sítě (dřív telefon po změně jednou použil starou verzi – např. starou adresu API).
- **Oslovení**: Jan → „Jene“ (dřív „Jane“).
- **Testy v GitHubu** (`.github/workflows/testy.yml`): při každém PR a pushi do `behyludgery` proběhnou všechny testy skriptů, kontrola otisků a test v prohlížeči.

### Nasazení

1. **Apps Script: jednou nahraď všechny soubory** (každý má nový poslední řádek s otiskem). Uložit → **Nasadit → Spravovat nasazení → tužka → Nová verze → Nasadit.**
2. Po sloučení do `main` otevři `/behyludgery/kontrola/` – má být vše zeleně. Soubory, které záměrně nenasazuješ, budou červeně (dej vědět, odfiltrujeme je).

## Zálohy a návrat zpět („Když se něco pokazí“)

Systém má tři části a každá se vrací zpět jinak.

### Data v tabulce – zálohy (`Zaloha.gs`)

- **Automaticky každý čtvrtek kolem 3:00** (po středě a nočním přepočtu) vznikne kopie celé tabulky ve složce **„#BehyLudgery – zálohy“** na Drivu správce. Ponechá se posledních **12** (asi 3 měsíce), starší jdou do koše (tam vydrží 30 dní).
- Do kopie se přidá list **„_Vlastnosti skriptu“** s výsledky losování (ty nejsou v listech tabulky). Tajné klíče (trenér, fotky, Strava) se do zálohy **nikdy** neukládají.
- Kopie má v menu jen „#BehyLudgery – ZÁLOHA → Co je tahle tabulka?“. Needitovat, web s ní nepracuje.
- **Před velkým zásahem** (import, hromadné úpravy, nová verze skriptu) dej **#BehyLudgery → Zálohovat teď**.
- **Obnova:** **#BehyLudgery → Servis → Obnovit ze zálohy…** → napsat číslo zálohy (prázdné = nejnovější) → potvrdit. Přepíšou se listy Členové, Výběhy, Účasti, Odznaky, Nastavení, Fotky a výsledky losování. **Současný stav se předtím sám uloží jako záloha „před obnovou“**, takže i obnovu jde vrátit. Když je záloha vadná (jiná hlavička), nic se nezmění.
- Navíc vždy funguje Google: **Soubor → Historie verzí** (celá tabulka k libovolnému okamžiku). Před zásahem jde verzi pojmenovat.
- Když automatická záloha selže, Google pošle správci e-mail o chybě skriptu.

Nasazení: do Apps Scriptu přidat soubor **`Zaloha.gs`**, nahradit **`Setup.gs`** → uložit → obnovit tabulku → **#BehyLudgery → Automatické úlohy → Zapnout automatické zálohy (čtvrtek 3:00)**. Hned se udělá první záloha (Google se může zeptat na oprávnění). Nové nasazení webové aplikace není potřeba, web zálohy nepoužívá.

### Apps Script – návrat na předchozí verzi

**Nasadit → Spravovat nasazení → tužka → Verze: vybrat předchozí → Nasadit.** Adresa API zůstane stejná, web začne hned používat starou verzi. Do popisu nové verze piš, co obsahuje (např. „losování“), ať víš, kam se vracet. Kód každého souboru je také v GitHubu.

Pozor: menu v tabulce běží vždy z kódu v editoru, ne z nasazené verze – u chyby v menu vrať v editoru soubor z GitHubu (Raw) a ulož.

### Web – návrat na předchozí verzi

Každá změna je commit v GitHubu. Návrat = `git revert` posledního sloučení v `main` → GitHub Actions za 1–2 minuty nahraje předchozí stav přes FTP (stejně jako každé nasazení). Stránky se v telefonech s PWA obnoví hned, styly a skripty nejpozději při druhém otevření. Stávající výsledky závodů se změn #BehyLudgery netýkají.

### Prevence

- do `main` nic bez souhlasu; před sloučením projdou testy (`test/*.test.js`) a kontrola v prohlížeči,
- zápis jde vyzkoušet nanečisto (`test=1`, simulovaný čas `cas=…`) – viz Fáze 3,
- před zásahem do dat „Zálohovat teď“.

## Počty lidí z fotek (2024–2026)

Sloupec *Počet celkem* ve Výbězích je pro roky 2024–2026 prázdný. Lidi na fotkách spočítá Claude:

1. V tabulce menu **#BehyLudgery → Fotky → Povolit Claudovi stáhnout fotky (3 hodiny)** – ukáže jednorázový klíč, ten pošli Claudovi.
2. Claude přes API (`?akce=fotky&klic=…`, `?akce=foto&cislo=N&klic=…`) stáhne fotky, spočítá lidi a zapíše je do *Počet celkem* – jen do prázdných buněk, s poznámkou „spočítáno z fotky automaticky“.
3. Klíč po 3 hodinách sám vyprší, dřív ho zruší **Zrušit klíč pro fotky**. Bez klíče API žádnou fotku nevydá; fotky na Drivu zůstávají soukromé.

## Herní pravidla (gamifikace)

Všechno je v tabulce, čísla jsou návrh k úpravě:

- **Body**: 10 za účast, 1 za km, bonus 5 za každou další středu v sérii od 4. v řadě, za přivedeného parťáka 5 po jeho první účasti a 20, jakmile má 3 účasti, bonusy za odznaky.
- **Úrovně** podle bodů: Nováček → Středeční pravidelník → Ludgeřovická stálice → Vytrvalec → Železná středa → Legenda #BehyLudgery → Nesmrtelný středař → Ludgeřovická ikona → Strážce středy.
- **Odznaky**: první výběh, účasti (10, 25, 50, 100, 150, 200, 300), km (50 … 2000), série (4, 8, 12, 26 středí v řadě) a speciální: Zimní drsňák, Celý měsíc, Jubilejní výběh, Parťák (25 různých lidí), Přiveď parťáka, Obojživelník (běh i NW), Fotograf, Návrat, Pamětník (10 historických fotek), Ani pes by nevyšel (bronz, stříbro, zlato). Pravidla pro členy: stránka `jak-to-funguje/`.
- **Sezónní odměny** zvlášť pro běh a NW: nejvíc účastí, nejvíc km, nejdelší série, objev sezóny a **kvartální losování** o ceny mezi všemi s aspoň 9 účastmi v kvartálu (běh i NW dohromady) – šanci má každý, kdo chodí, ne jen nejrychlejší.
- **Klubová výzva**: společný cíl km na sezónu s ukazatelem na webu.

## Pro vývoj

- Struktura tabulky je jen v `apps-script/Schema.gs`. Backend bude zapisovat jen do datových sloupců, šedé vzorce jsou vždy na konci.
- Testy bez Googlu (napodobí tabulku v paměti): `for t in behyludgery/apps-script/test/*.test.js; do TZ=Europe/Prague node $t || break; done`.
- **Po každé změně `.gs`**: `node behyludgery/apps-script/test/verze.js` (přepočítá otisky a `verze-skriptu.json`, jinak `verze.test.js` i GitHub selžou).
- Test v prohlížeči (Playwright + Chrome) proti napodobenému Apps Scriptu: `node behyludgery/apps-script/test/e2e/e2e.test.js` (zápis přes QR s polohou, km, avatar, párování, fotka, režim trenéra, kontrola nasazení) a `… /e2e/sw.test.js` (service worker). Napodobené API jde pustit i samostatně: `node behyludgery/apps-script/test/e2e/api-mock.js 8790`.
- Složka `apps-script/` se na FTP nenahrává (viz `.github/workflows/nasazeni.yml`).

## Fáze 16 – odkaz z webu výsledků

- [`odkaz-web.js`](odkaz-web.js) přidá do černé navigace `index.html` a `fotky.html` položku **#BehyLudgery** (s červenou tečkou) a na `index.html` nad Přehled pruh „Společné výběhy #BehyLudgery“ s tlačítky **Žebříček**, **Jak to funguje** a **Místo startu** (mapy.com, také v Jak to funguje). Pruh je vidět jen na záložce Přehled; do 6. 1. 2027 ukazuje štítek „Startujeme 6. 1. 2027“.
- Do `index.html` a `fotky.html` přibyl jen řádek `<script src="behyludgery/odkaz-web.js?v=2" defer></script>` (při změně skriptu zvýšit ?v=) před `</body>` (stejně jako u `fotky-odkazy.js`). Pokud se `index.html` nahradí novou verzí, řádek do ní vraťte.
- Nahrát web (sloučení do `main`): nový `behyludgery/odkaz-web.js`, mění se `index.html` a `fotky.html` (jeden řádek). Stránky aplikace mají dál `noindex`.
- **Přidat na plochu (PWA):** na žebříčku (`index.html`) karta „Měj #BehyLudgery na ploše“ – jen na mobilu v prohlížeči (ne v nainstalované aplikaci), zavřít jde křížkem (`localStorage` `behy-plocha-skryt`). Android/Chrome dostane tlačítko **Přidat na plochu** (`beforeinstallprompt`), jinde odkaz **Jak na to** → `jak-to-funguje/#plocha` (bod 8: iPhone Safari, iPhone Chrome, Android Chrome).

## Fáze 12p – znamení zvěrokruhu bez rámečku

- Avatary a17–a28 (znamení) se nekreslí jako emoji – telefony je kreslí jako barevné „tlačítko“ s rámečkem (iPhone fialový čtvereček). Místo toho bílý symbol v barevném kolečku jako u ostatních avatarů: obrysy v `B.ZNAMENI` (`spolecne.js`, písmo Noto Sans Symbols Bold, SIL OFL), `B.znameniSvg` pro stránky, `B.kreslitZnameni` pro sdílené obrázky; i běžec na mapě cesty (`cesta.js`).
- Jen web, Apps Script beze změny. Sdílené soubory `?v=12p`, service worker `behy-v18`.

## Fáze 12q – kvartální losování o ceny

Místo losování o sezónní cenu (20 účastí za rok, startovné) se losuje **každé čtvrtletí**. Rozhodl David 10. 12. 2026.

- **Pravidlo:** v osudí je každý veřejný člen a schválený host, kdo má v kvartálu (leden–březen …) aspoň `losovani_kvartal_min` účastí (výchozí 9, běh i NW dohromady). Skrytí v žebříčku jsou v osudí taky, vyhraje-li, na webu je „vylosovaný člen“. Od kterého kvartálu se losuje: `losovani_od` (výchozí 2027 = od 1. čtvrtletí 2027). `losovani_zapnuto = ne` losování na webu skryje.
- **Osudí se počítá samo:** nový list **Losování** (obnovuje ho noční přepočet, losování i Servis → Obnovit list Losování) ukazuje osudí aktuálního a minulého kvartálu a historii losování. List se celý přepisuje.
- **Připomínka:** první noční přepočet po konci kvartálu pošle na `admin_email` e-mail „je čas losovat“ se seznamem osudí (jen jednou, a jen když se za kvartál ještě nelosovalo).
- **Losování:** menu **#BehyLudgery → Vylosovat výherce kvartálu** → kvartál (prázdné = minulý), počet cen (výherců, každý vyhraje nejvýš jednou), text ceny → potvrdit. Výsledek se uloží do vlastnosti skriptu `losovani_<rok>-<kvartál>` (např. `losovani_2027-1`) včetně počtu lidí v osudí, jde do zálohy a ukáže se na webu. Losovat jde znovu (přepíše se).
- **Web:** v rámečku nad žebříčkem aktuální kvartál, kolik lidí je v osudí a „Ty máš 5 z 9“ (podle telefonu), štítek **🎟 v osudí**, výsledky kvartálů vybrané sezóny a výzva **🤝 Chcete nás podpořit? Darujte ceny do losování** → `partneri_odkaz` (výchozí https://www.bkludgerovice.cz/kontakt/, prázdné = výzva se neukáže). Před 1. 1. 2027 web jen oznámí první losování. Text o startovném zmizel: `losovani_cena` se už nepoužívá a odměny `kral_ucasti` / `kral_km` se ukážou, jen když jsou v Nastavení vyplněné.
- **Jak to funguje:** oddíl 5 přepsaný na kvartální losování s výzvou pro partnery.
- `?akce=zebricek` vrací `kvartal` ({k, nazev, mesice, min, n} nebo {min, pristi}), u lidí `q` (účasti v aktuálním kvartálu), `losovani` po kvartálech ({nazev, v: [jména], n, c}) a `partneri`.

### Nasazení

1. Apps Script: nahraď **Losovani, Statistiky, Setup, Kilometry, Zaloha** (všech pět najednou, Statistiky bez nového Losovani spadne) → uložit → **Nasadit → Spravovat nasazení → tužka → Nová verze**.
2. V tabulce obnov stránku, pak **#BehyLudgery → Servis → Založit / opravit strukturu** (doplní do Nastavení nové klíče `losovani_kvartal_min`, `losovani_od`, `losovani_zapnuto`, `partneri_odkaz`).
3. V Nastavení smaž hodnoty `kral_ucasti` a `kral_km` (startovné) a smaž řádky `losovani_min_ucasti` a `losovani_cena` (už se nepoužívají).
4. **Servis → Obnovit list Losování** – vznikne list Losování.
5. Web: sloučit do `main`.

## Fáze 12r – losování přes účasti NEBO body, 3 ceny, list Ceny

Navazuje na 12q. Rozhodl David 12. 12. 2026.

- **Do osudí** se dostane, kdo v kvartálu splní aspoň jednu podmínku: aspoň `losovani_kvartal_min` účastí (výchozí 9, běh i NW dohromady) **nebo** aspoň `losovani_kvartal_min_body` bodů získaných v kvartálu (nový klíč v Nastavení, sekce Odměny, výchozí 150; 0 = cesta přes body vypnutá). Každá splněná podmínka = **1 lístek**, obě = **2 lístky** (vyšší šance). Skrytí v žebříčku se počítají dál.
- **Body za kvartál** (`spocitatHodnoceni_` → `kvartaly`): stejná pravidla jako body v žebříčku (účast, km, série, parťák, odznaky), do kvartálu podle data výběhu, kdy nárok vznikl. Bonus za sérii se počítá i za středy v kvartálu, když řada začala v minulém. Součet kvartálů = body celkem.
- **List Ceny** (Servis → Založit / opravit strukturu): Kvartál (`2027-1`, sloupec je text) · Pořadí (1–3) · Cena · Partner · Odkaz (nepovinné, jen https) · Výherce ID · Výherce (jméno) (vzorec) · Vylosováno. Ceny vyplňuje admin ručně, výherce a datum zapíše losování. List je v zálohách (starší zálohy bez něj jdou obnovit).
- **Losování** (menu Vylosovat výherce kvartálu): bere ceny z listu Ceny pro daný kvartál a losuje od 1. místa, vážené lístky, po výhře jdou z osudí všechny lístky výherce (jedna výhra na osobu). Bez cen v listu se zeptá jako dřív (počet cen + text). Opakované losování přepíše výsledek i zápis v listu Ceny. Jádro bez dialogů: `provestLosovani_`.
- **List Losování:** u osudí navíc sloupce Body v kvartálu a Lístky, počet lístků. Připomínka adminovi uvádí lístky, obě podmínky a ceny (nebo upozorní, že v listu Ceny chybí).
- **Web – žebříček:** podmínky obou cest a lístky, „Ty máš 6 z 9 účastí a 128 ze 150 bodů“, štítek 🎟 v osudí (🎟🎟 = 2 lístky), ceny kvartálu (1.–3. místo, kdo je věnoval, odkaz) – prázdný list = „Ceny pro … připravujeme“; po losování výherci u cen. Před startem losování ukáže ceny prvního kvartálu.
- **Web – profil:** kartička **Losování X. čtvrtletí RRRR** jen na vlastním profilu (`behy-ja`): účasti X / 9 (chybí, kolik střed v kvartálu zbývá), body X / 150, lístky 0/1/2 s vysvětlením a jak body získat (hodnoty z Nastavení).
- **Jak to funguje:** oddíl 5 – obě cesty do osudí, lístky, jedna výhra na osobu.
- API: `?akce=zebricek` → `kvartal` má navíc `minBody` a `ceny` ([{p, c, pa, o}]); u lidí `q` (účasti), `qb` (body), `ql` (lístky) v aktuálním kvartálu; `losovani[k].x` = [{j, p, c, pa, o}] (výherce u ceny). `?akce=profil` → `losovani` ({k, nazev, mesice, pristi, min, minBody, n, b, l, zbyva, pravidla}). Žádné kontakty.
- Testy: `test/losovani.test.js` (smyšlená jména), e2e kontroluje kartičku na vlastním a cizím profilu.

### Nasazení

1. Apps Script: nahraď **Losovani, Odznaky, Profil, Schema, Setup, Statistiky** (všech šest najednou – navzájem na sobě závisí) → uložit → **Nasadit → Spravovat nasazení → tužka → Nová verze**.
2. V tabulce obnov stránku, pak **#BehyLudgery → Servis → Založit / opravit strukturu** (vznikne list **Ceny** a do Nastavení přibude `losovani_kvartal_min_body` = 150).
3. Do listu Ceny vyplň ceny kvartálu (např. `2027-1`, pořadí 1–3, cena, partner, odkaz).
4. **Servis → Obnovit list Losování** (nové sloupce Body v kvartálu a Lístky).
5. Kontrola: stránka `/behyludgery/kontrola/` musí být zelená. Web: sloučit do `main` (jen s Davidovým OK).
