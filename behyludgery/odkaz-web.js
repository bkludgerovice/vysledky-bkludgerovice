/*
 * Doplněk výsledkového webu: odkaz na aplikaci #BehyLudgery (Fáze 16).
 * Do index.html a fotky.html se přidává jediným řádkem před </body>:
 *   <script src="behyludgery/odkaz-web.js" defer></script>
 * Přidá položku „#BehyLudgery“ do černé navigace a na index.html
 * i pruh (banner) nad Přehledem. Nic jiného na stránce nemění.
 */
(function () {
  'use strict';
  var APP = 'behyludgery/';
  var START = '2027-01-06'; // ostrý start; do té doby se v pruhu ukazuje datum startu

  var css = document.createElement('style');
  css.textContent =
    'nav.tabs a.behy-nav{font-family:var(--display);font-weight:600;font-size:19px;letter-spacing:.02em;color:#fff;padding:12px 14px 10px;border-bottom:4px solid transparent;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:7px}' +
    'nav.tabs a.behy-nav::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--red);flex:none}' +
    'nav.tabs a.behy-nav:hover{border-bottom-color:var(--red)}' +
    '.behy-pruh{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:18px;margin:24px 0 32px;padding:18px 20px;background:var(--paper);border:1px solid var(--line);border-left:8px solid var(--red);border-radius:8px}' +
    '.behy-pruh[hidden]{display:none}' +
    '.behy-pruh .bp-ikona{width:56px;height:56px;border-radius:12px;display:block}' +
    '.behy-pruh .bp-nad{font-family:var(--display);font-weight:600;font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:var(--red);margin:0}' +
    '.behy-pruh h2{font-family:var(--display);font-weight:800;font-size:clamp(24px,3vw,32px);line-height:1;margin:2px 0 6px}' +
    '.behy-pruh p.bp-text{margin:0;color:var(--muted)}' +
    '.behy-pruh .bp-start{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:var(--soft);color:var(--red);font-weight:600;font-size:14px;white-space:nowrap}' +
    '.behy-pruh .bp-akce{display:flex;flex-direction:column;gap:8px}' +
    '.behy-pruh .bp-akce a{display:inline-flex;justify-content:center;align-items:center;min-height:44px;padding:8px 18px;border-radius:999px;font-weight:600;text-decoration:none;white-space:nowrap}' +
    '.behy-pruh .bp-hl{background:var(--red);color:#fff}' +
    '.behy-pruh .bp-hl:hover{background:var(--red-deep)}' +
    '.behy-pruh .bp-dr{border:2px solid var(--line);color:var(--ink)}' +
    '.behy-pruh .bp-dr:hover{border-color:var(--red);color:var(--red)}' +
    '@media (max-width:600px){nav.tabs a.behy-nav{font-size:17px;padding:12px 9px 10px}' +
    '.behy-pruh{grid-template-columns:auto 1fr;align-items:start;gap:12px 14px;padding:16px;margin:16px 0 24px}.behy-pruh .bp-ikona{width:44px;height:44px}' +
    '.behy-pruh .bp-akce{grid-column:1/-1;flex-direction:row;flex-wrap:wrap}.behy-pruh .bp-akce a{flex:1 1 auto}}';
  document.head.appendChild(css);

  function navOdkaz() {
    var wrap = document.querySelector('nav.tabs .wrap');
    if (!wrap || wrap.querySelector('a.behy-nav')) return;
    var a = document.createElement('a');
    a.className = 'behy-nav';
    a.href = APP;
    a.textContent = '#BehyLudgery';
    a.title = 'Středeční společné výběhy – žebříček, body a odznaky';
    wrap.appendChild(a);
  }

  function pruh() {
    var prehled = document.getElementById('p-prehled');
    if (!prehled || document.querySelector('.behy-pruh')) return;
    var dnes = new Date();
    var d = dnes.getFullYear() + '-' + ('0' + (dnes.getMonth() + 1)).slice(-2) + '-' + ('0' + dnes.getDate()).slice(-2);
    var el = document.createElement('aside');
    el.className = 'behy-pruh';
    el.setAttribute('aria-label', '#BehyLudgery');
    el.innerHTML =
      '<img class="bp-ikona" src="' + APP + 'ikona-192.png" alt="" width="56" height="56">' +
      '<div><p class="bp-nad">Každou středu' + (d < START ? ' <span class="bp-start">Startujeme 6. 1. 2027</span>' : '') + '</p>' +
      '<h2>Společné výběhy #BehyLudgery</h2>' +
      '<p class="bp-text">Nordic walking od 17:00, běh od 17:30. Nejde o rychlost, jde o to přijít. Zapište se QR kódem u klubového kontejneru a sbírejte body, kilometry a odznaky.</p></div>' +
      '<div class="bp-akce"><a class="bp-hl" href="' + APP + '">Žebříček</a>' +
      '<a class="bp-dr" href="' + APP + 'jak-to-funguje/">Jak to funguje</a></div>';
    prehled.parentNode.insertBefore(el, prehled);
    // pruh patří jen k Přehledu: schová se spolu s ním
    var sync = function () { el.hidden = prehled.hidden; };
    new MutationObserver(sync).observe(prehled, { attributes: true, attributeFilter: ['hidden'] });
    sync();
  }

  function start() { navOdkaz(); pruh(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
