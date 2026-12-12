// #BehyLudgery – end-to-end test webu proti napodobenému Apps Scriptu (skutečné .gs nad falešnou tabulkou).
// Spuštění z kořene repozitáře:
//   TZ=Europe/Prague node behyludgery/apps-script/test/e2e/e2e.test.js
// Potřebuje Playwright (npm i -g playwright nebo NODE_PATH) a Chrome/Chromium (CHROME=/cesta/k/chrome).
process.env.TZ = process.env.TZ || 'Europe/Prague';
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const fs = require('fs');
const api = require('./api-mock.js'), web = require('./web.js');

let selhalo = 0;
const assert = (c, m, detail) => { if (!c) { selhalo++; console.error('FAIL', m, detail !== undefined ? '→ ' + JSON.stringify(detail).slice(0, 400) : ''); } else console.log('ok  ', m); };
const U_KONTEJNERU = { latitude: api.START.sirka + 20 / 111195, longitude: api.START.delka, accuracy: 12 };   // 20 m od startu
const DOMA = { latitude: api.START.sirka + 0.05, longitude: api.START.delka, accuracy: 12 };                    // ~5,5 km

(async () => {
  const A = await api.spustit(0);
  const W = await web.spustit(0, A.url);
  const cas = t => fetch(A.url.replace('/exec', '/__cas?t=' + t));
  const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const chybyStranek = [];
  async function telefon(geo) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'cs-CZ',
      timezoneId: 'Europe/Prague', permissions: geo ? ['geolocation'] : [], geolocation: geo || undefined });
    ctx.on('page', p => hlidat(p));
    return ctx;
  }
  function hlidat(p) {
    p.on('pageerror', e => chybyStranek.push(p.url() + ': ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|fonts\.g/.test(m.text())) chybyStranek.push(p.url() + ': ' + m.text()); });
    p.on('dialog', d => d.accept(p._odpovedDialog || ''));
  }
  const poslPost = akce => A.log.filter(x => x.metoda === 'POST' && x.akce === akce).pop();
  const S = (n, r, c) => (A.M.g(n, r, c) || {}).v;

  try {
    /* ---------- 1. zápis přes QR u kontejneru ---------- */
    await cas('2026-12-09T17:05');
    const ctxJan = await telefon(U_KONTEJNERU);
    let p = await ctxJan.newPage();
    await p.goto(W.url + '/behyludgery/zapis/');
    await p.waitForSelector('#stav.otevreno', { timeout: 10000 });
    assert(/otevřený/.test(await p.textContent('#stavText')), 'zápis: okno otevřené ve středu 17:05');
    await p.fill('#hledat', 'nov');
    await p.click('#vysledky button:has-text("Jan Novák")');
    await p.waitForSelector('#vZnamy:not([hidden])');
    assert((await p.textContent('#znamyJmeno')).trim() === 'Jene', 'zápis: oslovení „Jene“', await p.textContent('#znamyJmeno'));
    await p.waitForSelector('#polohaZnamy.ok', { timeout: 10000 });
    await p.click('#btnTady');
    await p.waitForSelector('#vHotovo:not([hidden])', { timeout: 20000 });
    let o = poslPost('zapis');
    assert(o && o.odpoved.ok && o.odpoved.vybeh === 206, 'zápis: server zapsal výběh 206', o && o.odpoved);
    const klicJan = await p.evaluate(() => JSON.parse(localStorage.getItem('behy-klic') || 'null'));
    assert(klicJan && klicJan.id === 'M001' && /^[0-9a-f]{64}$/.test(klicJan.klic), 'zápis: telefon dostal klíč k profilu');
    assert(!A.log.some(x => x.chyba), 'zápis: žádný CORS preflight ani jiný Content-Type', A.log.filter(x => x.chyba));

    /* ---------- 2. zápis z domu → odmítnuto ---------- */
    const ctxEva = await telefon(DOMA);
    let pe = await ctxEva.newPage();
    await pe.goto(W.url + '/behyludgery/zapis/');
    await pe.waitForSelector('#stav.otevreno');
    await pe.fill('#hledat', 'eva');
    await pe.click('#vysledky button:has-text("Eva Svobodová")');
    await pe.click('#btnTady');
    await pe.waitForFunction(() => document.querySelector('#znamyHlaska').textContent.length > 0, null, { timeout: 25000 });
    o = poslPost('zapis');
    assert(o && !o.odpoved.ok && o.odpoved.kod === 'poloha', 'poloha: z domu (5 km) zápis odmítnut', o && o.odpoved);
    assert(/kontejner/i.test(await pe.textContent('#znamyHlaska')), 'poloha: hláška zmiňuje kontejner', await pe.textContent('#znamyHlaska'));

    /* ---------- 2b. nový účastník (host) u kontejneru ---------- */
    const ctxHost = await telefon(U_KONTEJNERU);
    let ph = await ctxHost.newPage();
    await ph.goto(W.url + '/behyludgery/zapis/');
    await ph.waitForSelector('#stav.otevreno');
    await ph.fill('#hledat', 'jana nová');
    await ph.click('#btnNovy');
    await ph.waitForSelector('#vHost:not([hidden])');
    assert(await ph.inputValue('#hostJmeno') === 'jana nová', 'host: jméno z hledání se předvyplní');
    await ph.selectOption('#hostPozval', 'M003');
    await ph.waitForSelector('#polohaHost.ok', { timeout: 10000 });
    await ph.click('#btnHost');
    await ph.waitForSelector('#vHotovo:not([hidden])', { timeout: 20000 });
    o = poslPost('host');
    assert(o && o.odpoved.ok && o.odpoved.novyHost && o.odpoved.clen.jmeno === 'Jana Nová', 'host: zapsán jako „Jana Nová“ (velká písmena)', o && o.odpoved);
    const hostRadek = [2, 3, 4, 5, 6].find(r => S('Členové', r, 2) === 'Jana Nová');
    assert(hostRadek && S('Členové', hostRadek, 5) === 'host_čeká', 'host: v Členové čeká na schválení');
    assert(await ph.evaluate(() => !!localStorage.getItem('behy-klic')), 'host: telefon dostal klíč');

    /* ---------- 2c. dodatečný zápis večer z domu → odmítnut, u kontejneru projde ---------- */
    await cas('2026-12-09T20:15');
    await pe.goto(W.url + '/behyludgery/zapis/');
    await pe.waitForSelector('#pozdeInfo:not([hidden])', { timeout: 10000 });
    await pe.click('#btnTady');
    await pe.waitForFunction(() => document.querySelector('#znamyHlaska').textContent.length > 0, null, { timeout: 25000 });
    assert(poslPost('zapis').odpoved.kod === 'poloha', 'dodatečně: z domu odmítnuto (poloha_i_dodatecne)');
    await ctxEva.setGeolocation(U_KONTEJNERU);
    await pe.reload();
    await pe.waitForSelector('#polohaZnamy.ok', { timeout: 10000 });
    await pe.click('#btnTady');
    await pe.waitForSelector('#vHotovo:not([hidden])', { timeout: 20000 });
    o = poslPost('zapis');
    assert(o.odpoved.ok && o.odpoved.dodatecne, 'dodatečně: u kontejneru do půlnoci projde', o.odpoved);

    /* ---------- 3. kilometry po výběhu ---------- */
    await cas('2026-12-09T19:30');
    await p.goto(W.url + '/behyludgery/zapis/');
    await p.waitForSelector('.kmradek[data-ucast] form input', { timeout: 15000 });
    await p.fill('.kmradek[data-ucast] form input', '9,4');
    await p.click('.kmradek[data-ucast] form button');
    await p.waitForSelector('.kmok, .kmchyba', { timeout: 10000 });
    o = poslPost('km');
    assert(o && o.odpoved.ok && o.odpoved.km === 9.4, 'km: 9,4 uloženo', o && o.odpoved);
    assert(await p.isVisible('.kmok'), 'km: zelené potvrzení na stránce');

    /* ---------- 4. avatar ---------- */
    await p.goto(W.url + '/behyludgery/profil/?id=M001');
    await p.waitForSelector('#obsah:not([hidden])', { timeout: 15000 });
    await p.click('#btnAvatar');
    await p.click('#avatary button[aria-label^="Avatar"] >> nth=2');
    await p.waitForFunction(() => !/Ukládám/.test(document.querySelector('#avatarHlaska').textContent), null, { timeout: 10000 });
    o = poslPost('avatar');
    assert(o && o.odpoved.ok, 'avatar: uložen se svým klíčem', o && o.odpoved);
    assert(!(await p.getAttribute('#avatarHlaska', 'class')).includes('chyba'), 'avatar: bez chybové hlášky', await p.textContent('#avatarHlaska'));
    const avatarKod = o && JSON.parse(JSON.stringify(o)).odpoved;
    await p.reload();
    await p.waitForSelector('#obsah:not([hidden])');
    // po obnovení nesmí uložená (stará) data přebít nový avatar
    await p.waitForTimeout(800);
    const avatarSloupec = A.M.run('sloupce_(SCHEMA.clenove).avatar') + 1;
    assert(S('Členové', 2, avatarSloupec), 'avatar: v tabulce Členové je nový kód', S('Členové', 2, avatarSloupec));
    // kartička „Losování X. čtvrtletí“ jen na vlastním profilu (Fáze 12r)
    const losText = await p.textContent('#sLosovani');
    assert(await p.isVisible('#sLosovani') && /Losování 1\. čtvrtletí 2027/.test(losText) && /Účasti: 0 \/ 9/.test(losText) && /Body: 0 \/ 150/.test(losText) && /přiveď kamaráda \(\+5 hned, \+20/.test(losText),
      'losování: kartička na vlastním profilu (účasti, body, jak body získat)', losText);

    // cizí zařízení bez klíče: s klic_povinny = ano se avatar neuloží a hláška to řekne
    A.M.nastav('klic_povinny', 'ano');
    const ctxCizi = await telefon(null);
    let pc = await ctxCizi.newPage();
    await pc.goto(W.url + '/behyludgery/profil/?id=M001');
    await pc.waitForSelector('#obsah:not([hidden])');
    assert(!(await pc.isVisible('#sLosovani')), 'losování: cizí profil kartičku neukazuje');
    const btnAvatarVidet = await pc.isVisible('#btnAvatar');
    if (btnAvatarVidet) {
      await pc.click('#btnAvatar');
      await pc.click('#avatary button[aria-label^="Avatar"] >> nth=0');
      await pc.waitForFunction(() => !/Ukládám/.test(document.querySelector('#avatarHlaska').textContent));
      assert(/zařízení/.test(await pc.textContent('#avatarHlaska')), 'avatar: cizí zařízení dostane srozumitelnou hlášku', await pc.textContent('#avatarHlaska'));
    } else assert(true, 'avatar: cizí zařízení tlačítko nevidí');

    /* ---------- 5. párování dalšího zařízení kódem ---------- */
    await p.goto(W.url + '/behyludgery/profil/?id=M001');
    await p.waitForSelector('#obsah:not([hidden])');
    await p.click('#btnZarizeni');
    await p.waitForFunction(() => /Kód: \d{3} \d{3}/.test(document.querySelector('#zarizeniText').textContent), null, { timeout: 10000 });
    const kod = (await p.textContent('#zarizeniText')).match(/(\d{3}) (\d{3})/).slice(1).join('');
    assert(/^\d{6}$/.test(kod), 'párování: mobil ukázal kód');
    await pc.goto(W.url + '/behyludgery/profil/?id=M001');
    await pc.waitForSelector('#obsah:not([hidden])');
    assert(await pc.isVisible('#btnMamKod'), 'párování: cizí zařízení nabízí „Mám kód z mobilu“');
    await pc.click('#btnMamKod');
    await pc.fill('#kodZarizeni', kod.slice(0, 3) + ' ' + kod.slice(3));
    await pc.press('#kodZarizeni', 'Enter');
    await pc.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('behy-klic')); } catch (e) { return false; } }, null, { timeout: 10000 });
    const klicPc = await pc.evaluate(() => JSON.parse(localStorage.getItem('behy-klic')));
    assert(klicPc.id === 'M001' && klicPc.klic === klicJan.klic, 'párování: počítač má stejný klíč jako mobil');
    await pc.waitForURL(/id=M001/);
    await pc.waitForSelector('#obsah:not([hidden])');
    await pc.click('#btnAvatar');
    await pc.click('#avatary button[aria-label^="Avatar"] >> nth=4');
    await pc.waitForFunction(() => !/Ukládám/.test(document.querySelector('#avatarHlaska').textContent));
    assert(poslPost('avatar').odpoved.ok, 'párování: spárovaný počítač avatar uloží', poslPost('avatar').odpoved);
    A.M.nastav('klic_povinny', 'ne');

    /* ---------- 6. nahrání fotky ---------- */
    const jpg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
    // výběh 206 dostane společnou fotku, ať je v mřížce
    const fotoSl = A.M.run('sloupce_(SCHEMA.vybehy).foto') + 1;
    for (let r = 2; r < 300; r++) if (+S('Výběhy', r, 1) === 206) { A.M.g('Výběhy', r, fotoSl).v = 'https://drive.google.com/file/d/VYBEH206aaaaaaaaaaaaaaaa/view'; break; }
    A.M.drive.set('*', A.M.ctx.Utilities.newBlob(Array.from(jpg).map(b => b > 127 ? b - 256 : b), 'image/jpeg', 'x.jpg'));
    A.M.run('smazatMezipameti_()');
    await p.goto(W.url + '/behyludgery/fotky/');
    await p.waitForSelector('#mrizka button.vybeh', { timeout: 15000 });
    await p.click('#mrizka button.vybeh:has-text("č. 206")');
    await p.waitForSelector('#dAkce .druhFotky button', { timeout: 10000 });
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('#dAkce .druhFotky button >> nth=0')]);
    await chooser.setFiles({ name: 'beh.jpg', mimeType: 'image/jpeg', buffer: jpg });
    await p.waitForFunction(() => !/Zmenšuju/.test(document.querySelector('#dHlaska').textContent), null, { timeout: 15000 });
    o = poslPost('nahratFotku');
    assert(o && o.odpoved.ok, 'fotka: nahrána a čeká na schválení', o ? o.odpoved : await p.textContent('#dHlaska'));
    assert(A.M.drive.size === 2, 'fotka: soubor je „na Drivu“', [...A.M.drive.keys()]);

    /* ---------- 7. režim trenéra ---------- */
    const ctxTrener = await telefon(null);
    let pt = await ctxTrener.newPage();
    pt._odpovedDialog = 'TRENER-TEST';
    await pt.goto(W.url + '/behyludgery/fotky/');
    await pt.waitForSelector('#mrizka p, #mrizka button.vybeh');
    if (await pt.isChecked('#chybi')) await pt.uncheck('#chybi');   // u 206 jsou všichni pojmenovaní
    await pt.waitForSelector('#mrizka button.vybeh');
    await pt.click('#btnTrener');
    await pt.waitForSelector('#trenerBox:not([hidden])', { timeout: 10000 });
    await pt.click('#mrizka button.vybeh:has-text("č. 206")');
    await pt.waitForSelector('.tpanel input.pole', { timeout: 10000 });
    await pt.waitForTimeout(500);
    await pt.fill('.tpanel input.pole', 'star');
    await pt.click('.tpanel .vysledky button:has-text("Petr Starý")');
    await pt.waitForFunction(() => /připsán/.test(document.querySelector('#dHlaska').textContent), null, { timeout: 10000 });
    assert(poslPost('trenerPridat').odpoved.ok, 'trenér: připsal Petra k výběhu 206');
    const cekaTl = await pt.$('#dAkce button:has-text("Schválit")');
    if (cekaTl) {
      await cekaTl.click();
      await pt.waitForFunction(() => /schválena/.test(document.querySelector('#dHlaska').textContent), null, { timeout: 10000 });
      assert(poslPost('trenerFotka').odpoved.ok, 'trenér: schválil nahranou fotku');
    } else assert(false, 'trenér: u výběhu vidí čekající fotku ke schválení');

    /* ---------- 8. kontrola nasazení ---------- */
    await p.goto(W.url + '/behyludgery/kontrola/');
    await p.waitForFunction(() => !/Načítám/.test(document.querySelector('#souhrn').textContent), null, { timeout: 20000 });
    assert(/Všechno sedí/.test(await p.textContent('#souhrn')), 'kontrola: vše nasazeno → zelená', await p.textContent('#souhrn'));
    A.M.run("VERZE_SOUBORU_['Profil'] = '00000000'; delete VERZE_SOUBORU_['FotkyClenu'];");   // starý Profil.gs, chybějící FotkyClenu.gs
    await p.reload();
    await p.waitForFunction(() => !/Načítám/.test(document.querySelector('#souhrn').textContent), null, { timeout: 20000 });
    const radky = await p.$$eval('#radky tr', t => t.map(r => r.textContent));
    assert(/Nesedí 2 soubory/.test(await p.textContent('#souhrn')) && radky.some(r => /^Profil\.gs.*jiná verze/.test(r)) && radky.some(r => /^FotkyClenu\.gs.*chybí/.test(r)),
      'kontrola: starý a chybějící soubor jsou červeně', [await p.textContent('#souhrn')]);

    /* ---------- 9. stránky bez chyb v konzoli ---------- */
    for (const s of ['/behyludgery/', '/behyludgery/jak-to-funguje/', '/behyludgery/soukromi/', '/behyludgery/profil/?id=M003', '/']) {
      await p.goto(W.url + s); await p.waitForLoadState('networkidle');
    }
    assert(!chybyStranek.length, 'žádné chyby JavaScriptu na stránkách', chybyStranek);
    assert(!A.log.some(x => x.chyba) && !A.log.some(x => x.odpoved && x.odpoved.kod === 'chyba'), 'API nikdy nevrátilo obecnou chybu', A.log.filter(x => x.chyba || (x.odpoved && x.odpoved.kod === 'chyba')));
  } catch (e) {
    selhalo++; console.error('FAIL výjimka:', e.message.split('\n').slice(0, 6).join('\n'));
    console.error('posledni API:', JSON.stringify(A.log.slice(-4)).slice(0, 1500)); console.error('chyby stranek:', chybyStranek);
  } finally {
    await browser.close(); A.server.close(); W.server.close();
    console.log(selhalo ? '\n' + selhalo + ' selhalo' : '\nvše ok');
    process.exitCode = selhalo ? 1 : 0;
  }
})();
