// #BehyLudgery – service worker: po změně souborů na webu nesmí telefon zůstat u staré verze.
// Spuštění z kořene repozitáře: node behyludgery/apps-script/test/e2e/sw.test.js
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const fs = require('fs'), path = require('path');
const api = require('./api-mock.js'), web = require('./web.js');
let selhalo = 0;
const assert = (c, m, d) => { if (!c) { selhalo++; console.error('FAIL', m, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 300) : ''); } else console.log('ok  ', m); };

(async () => {
  const A = await api.spustit(0), A2 = await api.spustit(0);   // A2 = „nové nasazení“ Apps Scriptu s jinou adresou
  const prepsat = {};
  const W = await web.spustit(0, A.url, { prepsat });
  const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  try {
    const ctx = await browser.newContext({ locale: 'cs-CZ' });
    const p = await ctx.newPage();
    await p.goto(W.url + '/behyludgery/');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.reload();   // teď už stránku řídí service worker
    assert(await p.evaluate(() => !!navigator.serviceWorker.controller), 'service worker se zaregistroval a řídí stránku');
    await p.waitForTimeout(500);

    // 1) nové nasazení API → nový config.js; hned první načtení musí volat novou adresu
    const config = fs.readFileSync(path.join(web.KOREN, 'behyludgery/config.js'), 'utf8').replace(/https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec/, A2.url);
    prepsat['/behyludgery/config.js'] = config;
    const predA2 = A2.log.length;
    await p.reload(); await p.waitForTimeout(1500);
    assert(A2.log.length > predA2, 'nový config.js (jiná adresa API) platí hned po prvním obnovení', { stare: A.log.length, nove: A2.log.length - predA2 });

    prepsat['/behyludgery/cesta.js'] = fs.readFileSync(path.join(web.KOREN, 'behyludgery/cesta.js'), 'utf8') + '\nwindow.__CESTA_TESTU = 2;';
    await p.reload(); await p.waitForTimeout(500);
    assert(await p.evaluate(() => window.__CESTA_TESTU) === 2, 'změněný cesta.js (bez ?v=) platí hned po prvním obnovení');

    // 2) nová verze spolecne.js se zvýšeným ?v= → hned nová
    const html = fs.readFileSync(path.join(web.KOREN, 'behyludgery/index.html'), 'utf8');
    prepsat['/behyludgery/spolecne.js'] = fs.readFileSync(path.join(web.KOREN, 'behyludgery/spolecne.js'), 'utf8') + '\nwindow.__VERZE_TESTU = 2;';
    prepsat['/behyludgery/'] = html.replace(/spolecne\.js\?v=[\w.-]+/, 'spolecne.js?v=test2');
    await p.reload(); await p.waitForTimeout(500);
    assert(await p.evaluate(() => window.__VERZE_TESTU) === 2, 'spolecne.js se zvýšeným ?v= se načte hned');

    // 3) bez signálu: stránka z mezipaměti
    await ctx.setOffline(true);
    let offlineOk = true;
    try { await p.reload(); } catch (e) { offlineOk = false; }
    assert(offlineOk && /BehyLudgery/.test(await p.title()), 'bez signálu se ukáže uložená stránka');
    await ctx.setOffline(false);

    // 4) API se přes service worker nikdy neukládá
    const keys = await p.evaluate(async () => { const o = []; for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) o.push(r.url); return o; });
    assert(!keys.some(u => /\/exec/.test(u)), 'v mezipaměti není žádná odpověď API', keys.filter(u => /\/exec/.test(u)));
  } catch (e) { selhalo++; console.error('FAIL výjimka:', e.message.split('\n')[0]); }
  finally {
    await browser.close(); [A, A2, W].forEach(x => x.server.close());
    console.log(selhalo ? '\n' + selhalo + ' selhalo' : '\nvše ok'); process.exitCode = selhalo ? 1 : 0;
  }
})();
