/* #BehyLudgery – service worker. Platí jen pro /behyludgery/, zbytek webu neovlivní.
   Stránky a soubory bez ?v= (config.js, cesta.js, JSON): nejdřív síť, bez signálu poslední uložená verze.
   Soubory s ?v=…, obrázky a fonty: z mezipaměti a na pozadí obnovit (nová verze = nové ?v= ve stránkách).
   API (script.google.com) se neukládá nikdy – zápis musí vždy jít na server. */
var VERZE = 'behy-v21';
var ZAKLAD = ['./', './zapis/', './profil/', './fotky/', './jak-to-funguje/', './spolecne.css', './spolecne.js', './config.js', './ikona-192.png', '../logo.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERZE).then(function (c) { return c.addAll(ZAKLAD).catch(function () {}); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (x) { return x.indexOf('behy-') === 0 && x !== VERZE; }).map(function (x) { return caches.delete(x); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  var stejny = u.origin === self.location.origin, fonty = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!stejny && !fonty) return;                       // API a ostatní cizí adresy: beze změny
  if (stejny && u.pathname.indexOf('/behyludgery/') !== 0 && u.pathname !== '/logo.png') return;
  if (u.pathname.indexOf('/behyludgery/snimek/') === 0) return;   // snímek dat: vždy ze sítě
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(function (odp) {
      var kopie = odp.clone(); caches.open(VERZE).then(function (c) { c.put(r, kopie); }); return odp;
    }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (x) { return x || caches.match('./zapis/'); }); }));
    return;
  }
  // Skripty, styly a data bez ?v= (config.js s adresou API, cesta.js, cesta-*.json): vždy nejdřív síť,
  // jinak by telefon po změně jednou použil starou verzi (např. starou adresu API po novém nasazení).
  if (stejny && !u.searchParams.has('v') && /\.(js|css|json|webmanifest)$/.test(u.pathname)) {
    e.respondWith(fetch(r).then(function (odp) {
      if (odp.ok) { var kopie = odp.clone(); caches.open(VERZE).then(function (c) { c.put(r, kopie); }); }
      return odp;
    }).catch(function () { return caches.match(r).then(function (x) { return x || Response.error(); }); }));
    return;
  }
  e.respondWith(caches.match(r).then(function (ulozeno) {
    var sit = fetch(r).then(function (odp) {
      if (odp.ok || odp.type === 'opaque') { var kopie = odp.clone(); caches.open(VERZE).then(function (c) { c.put(r, kopie); }); }
      return odp;
    }).catch(function () { return ulozeno; });
    return ulozeno || sit;
  }));
});
