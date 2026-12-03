# #BehyLudgery – evidence účasti na středečních výbězích

Zadání: [`docs/behyludgery-zadani.md`](../docs/behyludgery-zadani.md).

## Stav fází

| Fáze | Co | Stav |
|---|---|---|
| 1 | Google Sheet – struktura a zakládací skript | ✅ hotovo a vyzkoušeno |
| 2 | Historie – kostra výběhů (č. 1 = 4. 1. 2023), počty a fotky | ✅ kostra 205 výběhů vygenerována; počty a fotky doplňuje admin |
| 3 | Apps Script API – odpípnutí | |
| 4 | Stránka zápisu (zatím lokálně) | |
| 5 | Testovací nasazení, kontrola stávajícího webu, QR kód | |
| 6 | Pilot 1–2 středy | |
| 7 | Hosté – upozornění, schválení, sloučení | |
| 8 | Kilometry – připomínka a formulář | |
| 9 | Žebříčky a statistiky | |
| 10 | Body, úrovně, odznaky | |
| 11 | Profil a avatar | |
| 12 | Fotky z výběhů | |
| 12a | „Najdi se na fotce“ – členové si doplní historické účasti | |
| 13 | Sdílení obrázků | |
| 14 | PWA | |
| 15 | Strava | |
| 16 | Spuštění pro všechny | |

## Fáze 1 – založení Google Sheetu

1. Na klubovém Google účtu vytvoř nový prázdný Google Sheet, pojmenuj ho **#BehyLudgery – data**.
2. V tabulce **Rozšíření → Apps Script**. Projekt pojmenuj **#BehyLudgery**.
3. Vlevo je soubor `Kód.gs` – přejmenuj ho na `Schema` a celý jeho obsah nahraď obsahem souboru [`apps-script/Schema.gs`](apps-script/Schema.gs).
4. Přidej soubor (**+ → Skript**) `Setup` a vlož do něj [`apps-script/Setup.gs`](apps-script/Setup.gs).
5. Uložit (Ctrl+S). Zpátky v tabulce obnov stránku (F5). Za pár sekund se v menu objeví **#BehyLudgery**.
6. **#BehyLudgery → Založit / opravit strukturu.** Poprvé Google požádá o povolení („Tato aplikace není ověřená“ → Rozšířené → Přejít na #BehyLudgery). Je to tvůj vlastní skript, přístup má jen k této tabulce.

### Co zkontrolovat

- Listy **Členové, Výběhy, Účasti, Odznaky, Nastavení, Fotky** s barevnými hlavičkami. Najetím myši na hlavičku se zobrazí poznámka, co do sloupce patří.
- V **Členech, Výběhech a Účastech** jsou ukázkové řádky („UKÁZKOVÝ ŘÁDEK – smaž“). Ukazují, jak data vypadají. Až je projdeš, smaž je.
- Šedé sloupce na konci Výběhů a Účastí se počítají samy (pojmenovaní / neidentifikovaní účastníci, jméno a datum k účasti). Nepřepisuj je.
- **Nastavení**: vyplň `admin_email`, `km_beh_vychozi`, `km_nw_vychozi`. Řádky s „PŘÍKLAD“ (úrovně, odměny, klubová výzva) uprav podle sebe.
- **Odznaky**: 40 výchozích odznaků. Nechtěný stačí odškrtnout v „Aktivní“, čísla a názvy můžeš měnit.

### Nahrání členů

1. Ze svého seznamu zkopíruj celá jména a vlož je do listu **Členové** do sloupce **Celé jméno** (od prvního volného řádku).
2. Ke každému vyber **Výchozí aktivitu** (běh / NW). Když máš e-maily, vlož je do sloupce **E-mail**.
3. **#BehyLudgery → Doplnit ID a výchozí hodnoty členům.** Každý dostane ID (M001…), stav „člen“ a zaškrtnuté Aktivní.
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

1. **#BehyLudgery → Založit / opravit strukturu.** Do Nastavení přibude sekce *Historie* (datum a číslo prvního výběhu) a do Odznaků odznak **Pamětník**.
2. V Nastavení zkontroluj `km_beh_vychozi` a `km_nw_vychozi` – předvyplní se ke každému výběhu jako odhad.
3. **#BehyLudgery → Vygenerovat výběhy do dneška.** V listu Výběhy vznikne řádek pro každou středu od č. 1 do poslední středy. Ukázkové řádky z Fáze 1 se smažou.
4. Postupně doplňuj **Počet celkem** (spočítaný z fotky), případně počet běh / NW a **Odkaz na fotku**.

Generátor jde spouštět kdykoli znovu: doplní jen chybějící středy, tvoje vyplněné hodnoty nemění a upozorní, kdyby u některého čísla nesedělo datum.

## Herní pravidla (gamifikace)

Všechno je v tabulce, čísla jsou návrh k úpravě:

- **Body**: 10 za účast, 1 za km, bonus 5 za každou další středu v sérii od 4. v řadě, 20 za přivedeného parťáka (jakmile má 3 účasti), bonusy za odznaky.
- **Úrovně** podle bodů: Nováček → Středeční pravidelník → Ludgeřovická stálice → Vytrvalec → Železná středa → Legenda #BehyLudgery.
- **Odznaky**: účasti (1, 10, 25, 50, 100, 150, 200, 300), km (50 … 2000), série (4, 8, 12, 26 středí v řadě) a speciální: Zimní drsňák, Celý měsíc, Jubilejní výběh, Parťák (25 různých lidí), Přiveď parťáka, Obojživelník (běh i NW), Fotograf, Návrat, Pamětník (10 historických fotek).
- **Sezónní odměny** zvlášť pro běh a NW: nejvíc účastí, nejvíc km, nejdelší série, objev sezóny a **losování** mezi všemi s aspoň 20 účastmi – šanci má každý, kdo chodí, ne jen nejrychlejší.
- **Klubová výzva**: společný cíl km na sezónu s ukazatelem na webu.

## Pro vývoj

- Struktura tabulky je jen v `apps-script/Schema.gs`. Backend bude zapisovat jen do datových sloupců, šedé vzorce jsou vždy na konci.
- Test bez Googlu: `TZ=Europe/Prague node behyludgery/apps-script/test/setup.test.js` (napodobí tabulku v paměti).
- Složka `apps-script/` se na FTP nenahrává (viz `.github/workflows/nasazeni.yml`).
