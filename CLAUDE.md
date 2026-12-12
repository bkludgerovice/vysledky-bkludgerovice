# Pokyny pro Claude Code

Komunikuj česky. Když si nejsi jistý, zeptej se, nic si nedomýšlej.

## Repozitář

Statický web vysledky.bkludgerovice.cz (viz README.md). Žádný build krok: `index.html`, `fotky.html` a data ve složce `data/`. Každý push do `main` se automaticky nahraje přes FTP na WEDOS (`.github/workflows/nasazeni.yml`), takže **do `main` nic necommituj bez souhlasu** – pracuj ve větvi.

Stávající funkce se nesmí rozbít: výsledky závodů (`index.html`), „Najdi své fotky“ a e-diplomy (`fotky.html`, `fotky-odkazy.js`). Neměň je, pokud to úkol výslovně nechce.

Repozitář je **veřejný**: žádné e-maily, hesla, FTP údaje ani osobní údaje členů do něj nepatří.

## #BehyLudgery (rozpracováno)

- Zadání: `docs/behyludgery-zadani.md` (rozhodnutí na jeho konci mají přednost).
- Frontend je čisté HTML/CSS/JS bez build kroku (jako `fotky.html`), žádné Astro ani npm závislosti.
- Vše nové patří do složky `behyludgery/` – vlastní stránky, styly a skripty. Klubový design (barvy, fonty Barlow / Barlow Condensed, logo) se přebírá, sdílené soubory se nepřepisují.
- Backend: Google Apps Script v `behyludgery/apps-script/` (nenahrává se na FTP). Struktura tabulky je jen v `Schema.gs`.
- Testy skriptů: `TZ=Europe/Prague node behyludgery/apps-script/test/setup.test.js`, `api.test.js`, `km.test.js`, `statistiky.test.js`, `odznaky.test.js`, `profil.test.js`, `zaloha.test.js`, `pripominky.test.js`, `pocasi.test.js`, `poloha.test.js`, `klic.test.js`, `lidi.test.js` a `losovani.test.js` (sdílená napodobenina Googlu v `test/mock.js`; každý test načítá i `FotkyClenu.gs`, `Losovani.gs` a `Pocasi.gs`; Open-Meteo napodobuje `ctx.odpovedUrl`).
- Po každé změně `.gs` spusť `node behyludgery/apps-script/test/verze.js` (otisky souborů pro stránku `behyludgery/kontrola/`), pak `verze.test.js`. Test v prohlížeči: `node behyludgery/apps-script/test/e2e/e2e.test.js` a `sw.test.js` (Playwright + Chrome). Vše pouští i `.github/workflows/testy.yml`.
- API (`Api.gs`) je webová aplikace Apps Scriptu: GET jen čtení a zkoušky, skutečný zápis jen POST v časovém okně; nikdy nevracet e-maily.
- Číslo výběhu se vždy dopočítá z data (každá středa od 4. 1. 2023 = č. 1) – funkce `cisloVybehuProDatum` / `datumVybehu` v `Historie.gs`.
- Nové stránky sdílí `behyludgery/spolecne.css` a `spolecne.js` (API, avatary, sdílené obrázky, náhledy fotek, registrace PWA). Service worker `behyludgery/sw.js` smí obsluhovat jen `/behyludgery/` a nikdy neukládat API.
- Postup po fázích je v `behyludgery/README.md`.
