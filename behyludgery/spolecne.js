/* #BehyLudgery – společné funkce stránek: API, avatary, sdílené obrázky, PWA.
   Vyžaduje config.js (window.BEHY.api). Žádné závislosti. */
(function () {
  'use strict';
  var B = window.BEHY = window.BEHY || {};
  var url = new URL(location.href);
  B.TEST = url.searchParams.get('test') === '1';
  B.CAS = url.searchParams.get('cas') || '';

  /* ---------- API ---------- */
  B.get = function (akce, params) {
    var q = '?akce=' + encodeURIComponent(akce);
    Object.keys(params || {}).forEach(function (k) { q += '&' + k + '=' + encodeURIComponent(params[k]); });
    if (B.TEST && B.CAS) q += '&cas=' + encodeURIComponent(B.CAS);
    return fetch(B.api + q, { cache: 'no-store' }).then(function (r) { return r.json(); });
  };
  /* Rychlé načtení veřejných dat: hned poslední známá data z telefonu (nebo snímek z webu, který
     každých ~15 minut ukládá GitHub Action do snimek/), a čerstvá z API se dokreslí, až dorazí.
     hotovo(o) se tak může zavolat dvakrát – stránka musí umět vykreslit znovu. */
  var ZAKLAD = (document.currentScript && document.currentScript.src) ? new URL('./', document.currentScript.src).href : '/behyludgery/';
  var SNIMKY = { zebricek: 1, vybehy: 1 };
  B.rychle = function (akce, params, hotovo, chyba) {
    params = params || {};
    var bezParam = !Object.keys(params).length, klic = 'behy-c-' + akce + (bezParam ? '' : '-' + JSON.stringify(params));
    var ukazano = '', ziva = false;
    var ukaz = function (o, text) { if (!o || !o.ok || text === ukazano) return; ukazano = text; hotovo(o); };
    if (!B.TEST) {
      var c = null; try { c = localStorage.getItem(klic); } catch (e) {}
      if (c) { try { ukaz(JSON.parse(c), c); } catch (e) {} }
      else if (SNIMKY[akce] && bezParam) {
        fetch(ZAKLAD + 'snimek/' + akce + '.json', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.text() : ''; })
          .then(function (t) { if (t && !ziva) { try { var o = JSON.parse(t); ukaz(o, JSON.stringify(o)); } catch (e) {} } })
          .catch(function () {});
      }
    }
    var zmen = zmenOdNacteni;
    return B.get(akce, params).then(function (o) {
      if (!o || !o.ok) { if (!ukazano) hotovo(o); return; }   // chyba serveru: když už něco ukazujeme, nechat to být
      // Mezitím se něco změnilo (např. avatar) → tahle odpověď je starší než změna, nepřekreslovat ani neukládat.
      if (zmen !== zmenOdNacteni) return;
      var t = JSON.stringify(o); ziva = true;
      if (!B.TEST) { try { localStorage.setItem(klic, t); } catch (e) {} }
      ukaz(o, t);
    }).catch(function (e) { if (!ukazano && chyba) chyba(e); });
  };
  B.post = function (data) {
    if (B.TEST) { data.test = true; if (B.CAS) data.cas = B.CAS; }
    var k = B.klic(); if (k && data.clen && k.id === data.clen && !data.klicClena) data.klicClena = k.klic;   // klíč jen ke svému profilu
    return fetch(B.api, { method: 'POST', body: JSON.stringify(data) }).then(function (r) { return r.json(); })
      .then(function (o) { if (o && o.ok && !o.test) B.zapomenoutUlozena(); return o; });
  };
  /* Po každé úspěšné změně (avatar, km, zápis, fotka…) zahodit uložená data, ať se příště neukáže starý stav. */
  var zmenOdNacteni = 0;
  B.zapomenoutUlozena = function () {
    zmenOdNacteni++;
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('behy-c-') === 0) localStorage.removeItem(k); }); } catch (e) {}
  };

  /* ---------- zapamatovaný člověk (stejný klíč jako stránka zápisu) ---------- */
  B.ja = function () { try { return JSON.parse(localStorage.getItem('behy-ja')) || null; } catch (e) { return null; } };
  /* tajný klíč k vlastnímu profilu {id, klic} – dostane ho telefon při zápisu u kontejneru, nebo zařízení kódem z mobilu */
  B.klic = function () { try { return JSON.parse(localStorage.getItem('behy-klic')) || null; } catch (e) { return null; } };
  B.ulozitKlic = function (id, klic) { try { id && klic ? localStorage.setItem('behy-klic', JSON.stringify({ id: id, klic: klic })) : localStorage.removeItem('behy-klic'); } catch (e) {} };
  B.mamKlic = function (id) { var k = B.klic(); return !!(k && k.id === id); };
  B.ulozitJa = function (o) { try { o ? localStorage.setItem('behy-ja', JSON.stringify(o)) : localStorage.removeItem('behy-ja'); } catch (e) {} };

  /* ---------- texty ---------- */
  B.fmt = function (x, des) { return (Math.round((+x || 0) * 10) / 10).toLocaleString('cs-CZ', { maximumFractionDigits: des === undefined ? 1 : des }); };
  B.slovo = function (n, jedna, dve, pet) { n = Math.abs(n); return n === 1 ? jedna : n >= 2 && n <= 4 ? dve : pet; };
  B.podleRodu = function (rod, m, z) { return rod === 'z' ? z : rod === 'm' ? m : m + '/a'; };
  /* ---------- odznaky ---------- */
  /**
   * Milníkové řady → medaile s číslem: {n, barva, tvar, akt}. Jinak null.
   * účasti = kruh (bronz 10–25, stříbro 50–100, zlato 150+), km = zaoblený čtverec (bronz 50–100,
   * stříbro 250–500, zlato 1000+), série = šestiúhelník (bronz 4–8, stříbro 12, zlato 26+).
   */
  B.milnik = function (kod) {
    var k = String(kod || ''), m;
    if ((m = k.match(/^ucast-(beh|nw)-(\d+)$/))) return { n: +m[2], tvar: 'ucast', akt: m[1], barva: +m[2] >= 150 ? 'zlato' : +m[2] >= 50 ? 'stribro' : 'bronz' };
    if ((m = k.match(/^km-(beh|nw)-(\d+)$/))) return { n: +m[2], tvar: 'km', akt: m[1], barva: +m[2] >= 1000 ? 'zlato' : +m[2] >= 250 ? 'stribro' : 'bronz' };
    if ((m = k.match(/^serie-(\d+)$/))) return { n: +m[1], tvar: 'serie', akt: '', barva: +m[1] >= 26 ? 'zlato' : +m[1] >= 12 ? 'stribro' : 'bronz' };
    return null;
  };
  /** „ (běh)“ / „ (NW)“ k názvu milníku, ať je jasné, ke které aktivitě patří. */
  B.aktivitaMilniku = function (kod) { var m = B.milnik(kod); return m && m.akt ? (m.akt === 'nw' ? ' (NW)' : ' (běh)') : ''; };
  /** Ikona odznaku: milník jako medaile s číslem, ostatní emoji. trida = 'ik' (karta) nebo ''. */
  B.ikonaOdznaku = function (kod, ikona, trida) {
    var s = document.createElement('span'), m = B.milnik(kod);
    if (m) {
      var cifer = String(m.n).length;
      s.className = 'med med-' + m.barva + ' med-' + m.tvar + (cifer >= 3 ? ' med-' + cifer : '') + (trida ? ' ' + trida : '');
      s.textContent = m.n;
      s.setAttribute('aria-hidden', 'true');
    } else {
      if (trida) s.className = trida;
      s.textContent = ikona || '';
    }
    return s;
  };
  /** Řada odznaku (ucast-beh-100 → ucast-beh) – z řady se ukazuje jen nejvyšší. */
  B.radaOdznaku = function (kod) { return String(kod).replace(/-\d+$/, ''); };
  /** Kódy odznaků člověka → z každé řady nejvyšší, seřazené od nejcennějšího (bonus bodů, pak hodnota). */
  B.nejlepsiOdznaky = function (kody, katalog) {
    var nej = {};
    (kody || []).forEach(function (k) {
      var a = katalog[k]; if (!a) return;
      var r = B.radaOdznaku(k), h = parseFloat(a[4]) || 0;
      if (!nej[r] || h > nej[r].h) nej[r] = { kod: k, a: a, h: h, b: +a[3] || 0 };
    });
    return Object.keys(nej).map(function (r) { return nej[r]; })
      .sort(function (x, y) { return (y.b - x.b) || (y.h - x.h); });
  };

  /* počasí výběhu z API: [ikona, teplota °C nebo null, nepříznivý 1/0] nebo 0 → „🌧️ 3 °C“ */
  B.pocasiText = function (p) {
    if (!p || !p[0]) return '';
    return p[0] + (p[1] === null || p[1] === undefined ? '' : ' ' + String(p[1]).replace('-', '−') + ' °C') + (p[2] ? ' 🐕' : '');
  };
  B.pocasiPopis = function (p) { return p && p[2] ? 'Ani pes by nevyšel – počítá se do odznaku 🐕' : 'Počasí během výběhu'; };
  B.bezDiakritiky = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };

  /* ---------- avatary ---------- */
  B.AVATARY = {
    a01: ['🏃', '#c71720', 'Běžec'], a02: ['🚶', '#1d4f91', 'Chodec'], a03: ['🦊', '#d0661c', 'Liška'], a04: ['⚡', '#7a3e9d', 'Blesk'],
    a05: ['🔥', '#9e0f1c', 'Oheň'], a06: ['🦌', '#7a5230', 'Jelen'], a07: ['🐺', '#4f5b66', 'Vlk'], a08: ['🦅', '#2f5d50', 'Orel'],
    a09: ['⛰️', '#3f6e8c', 'Hora'], a10: ['🌙', '#2b2d6e', 'Noc'], a11: ['☀️', '#c98a00', 'Slunce'], a12: ['🐢', '#3c7d4f', 'Želva'],
    a13: ['🦁', '#a8641a', 'Lev'], a14: ['🐝', '#8a6d00', 'Včela'], a15: ['🌲', '#1f5f36', 'Les'], a16: ['❤️', '#b0123a', 'Srdce'],
    // Znamení zvěrokruhu (a17–a28)
    a17: ['♈\uFE0F', '#c0392b', 'Beran'], a18: ['♉\uFE0F', '#6d8b3a', 'Býk'], a19: ['♊\uFE0F', '#d4a017', 'Blíženci'], a20: ['♋\uFE0F', '#5b7fa6', 'Rak'],
    a21: ['♌\uFE0F', '#d0661c', 'Lev (znamení)'], a22: ['♍\uFE0F', '#7a8a4a', 'Panna'], a23: ['♎\uFE0F', '#8e5ea2', 'Váhy'], a24: ['♏\uFE0F', '#7b1e2e', 'Štír'],
    a25: ['♐\uFE0F', '#3a5ba0', 'Střelec'], a26: ['♑\uFE0F', '#5a4a3a', 'Kozoroh'], a27: ['♒\uFE0F', '#1f8a9e', 'Vodnář'], a28: ['♓\uFE0F', '#2f6f8f', 'Ryby']
  };
  B.AVATAR_SKUPINY = { a17: 'Znamení zvěrokruhu' };   // nadpis před avatarem ve výběru
  /* Znamení se nekreslí jako emoji (telefony je kreslí jako barevné „tlačítko“ s rámečkem), ale jako bílý symbol
     v kolečku. Obrysy z písma Noto Sans Symbols Bold (SIL Open Font License), vycentrované v poli 100 × 100. */
  B.ZNAMENI = {
    a17: 'M43.2 94.1V35.6Q43.2 27.2 39.3 22.7Q35.4 18.1 28.3 18.1Q21.7 18.1 17.5 22.7Q13.3 27.2 13.3 34.2Q13.3 38.3 15.5 41.6Q17.7 44.9 21.3 46.8Q25 48.8 29.7 48.8V61Q21.1 61 14.3 57.5Q7.6 54 3.8 47.9Q-0 41.7 -0 33.7Q-0 25.6 3.5 19.4Q7.1 13.1 13.4 9.5Q19.7 5.9 28 5.9Q35.9 5.9 41.3 9.3Q46.7 12.7 49.9 19.7Q56.4 5.9 71.9 5.9Q80 5.9 86.4 9.5Q92.8 13.1 96.4 19.4Q100 25.6 100 33.7Q100 41.7 96.2 47.9Q92.3 54 85.6 57.5Q78.8 61 70.2 61V48.8Q77.2 48.8 81.9 44.6Q86.6 40.4 86.6 34.2Q86.6 27.2 82.3 22.7Q78.1 18.1 71.5 18.1Q64.4 18.1 60.5 22.7Q56.6 27.3 56.6 35.6V94.1Z',
    a18: 'M50 99.3Q42.9 99.3 36.6 96.7Q30.4 94 25.5 89.2Q20.7 84.4 18 78.1Q15.3 71.9 15.3 64.7Q15.3 56.3 19 49.1Q22.8 41.9 29.3 37Q26 34.6 23.5 31.5Q20.9 28.4 19.1 24.9Q16.6 20.3 14.4 17.9Q12.2 15.4 8.8 14.6Q5.5 13.7 -0 13.7V0.7Q7.1 0.7 13.2 1.4Q19.2 2.2 23.4 6.3Q27.1 9.8 30 15.2Q32.2 19.5 34.9 23.2Q37.6 27 41.4 28.5Q45.4 30.1 50 30.1Q54.3 30.1 58.4 28.3Q62.6 26.4 65.2 22.9Q66.6 21.1 67.9 19.1Q69.2 17.1 70.3 15.1Q72.6 10.1 76.9 6Q81.2 2 86.9 1.3Q89.5 1 92.8 0.9Q96.1 0.7 100 0.7V13.7Q94.6 13.7 91.4 14.6Q88.1 15.4 85.8 17.9Q83.5 20.3 81 24.9Q79.2 28.3 76.6 31.4Q74 34.6 70.7 37Q77.2 41.9 81 49.1Q84.7 56.3 84.7 64.7Q84.7 71.9 81.9 78.1Q79.2 84.4 74.4 89.2Q69.6 94 63.4 96.7Q57.1 99.3 50 99.3ZM50 84.7Q55.5 84.7 60 81.9Q64.5 79.2 67.3 74.7Q70 70.2 70 64.7Q70 59.3 67.3 54.7Q64.5 50.1 60 47.4Q55.5 44.8 50 44.8Q44.5 44.8 40 47.4Q35.5 50.1 32.7 54.7Q30 59.3 30 64.7Q30 70.2 32.7 74.7Q35.5 79.2 40 81.9Q44.5 84.7 50 84.7Z',
    a19: 'M5.8 100V87.6Q10 86 13.6 84.9Q17.3 83.8 21 82.8V17.2Q16.8 16.1 12.9 14.9Q9 13.6 5.8 12.3V0Q26.8 8.5 50 8.5Q73.2 8.5 94.2 0V12.3Q86.8 15.5 79 17.2V82.8Q86.1 84.5 94.2 87.6V100Q82.3 95.4 71.8 93.4Q61.3 91.5 50 91.5Q39 91.5 28.3 93.4Q17.7 95.4 5.8 100ZM33.9 80.6Q41.4 79.5 50 79.5Q58.6 79.5 66.1 80.6V19.4Q62.2 20 58.1 20.3Q54 20.5 50 20.5Q45.9 20.5 41.8 20.3Q37.8 20 33.9 19.4Z',
    a20: 'M25.9 55.5Q13.9 55.5 7 49.3Q-0 43 -0 32.7Q-0 26.2 3.3 20.9Q6.6 15.5 12.7 12.3Q25.1 5.7 51.1 5.7Q58.9 5.7 67.7 7.1Q76.5 8.5 84.9 10.9Q93.3 13.3 100 16.3V30Q88.5 24.4 75.6 21.5Q62.7 18.5 51.1 18.5Q47.5 18.5 45.4 18.9Q48.1 20.7 50 24.4Q51.9 28 51.9 32.7Q51.9 43 44.8 49.3Q37.8 55.5 25.9 55.5ZM25.9 43.2Q31.5 43.2 34.8 40.4Q38.1 37.6 38.1 32.7Q38.1 27.9 34.8 25.2Q31.5 22.4 25.9 22.4Q20.3 22.4 17 25.2Q13.8 28 13.8 32.7Q13.8 37.6 17.1 40.4Q20.4 43.2 25.9 43.2ZM48.9 94.3Q40.6 94.3 31.4 92.7Q22.2 91.2 13.9 88.7Q5.5 86.3 -0 83.6V70Q11.4 75.5 24.1 78.5Q36.9 81.5 48.9 81.5Q52.8 81.5 54.7 81.1Q52 79.3 50.1 75.7Q48.1 72.1 48.1 67.3Q48.1 60.4 51.3 55.3Q54.5 50.1 60.3 47.3Q66.1 44.5 74.1 44.5Q86.1 44.5 93 50.7Q100 57 100 67.3Q100 73.8 96.8 79Q93.6 84.2 87.4 87.6Q81.5 90.8 71.8 92.6Q62.1 94.3 48.9 94.3ZM74.1 77.6Q79.7 77.6 83 74.8Q86.2 72 86.2 67.3Q86.2 62.6 83 59.7Q79.8 56.8 74.1 56.8Q68.4 56.8 65.2 59.7Q62.1 62.6 62.1 67.3Q62.1 72 65.3 74.8Q68.5 77.6 74.1 77.6Z',
    a21: 'M74.6 100Q66.8 100 62.3 95.1Q57.7 90.2 57.7 81.5Q57.7 71.7 63.9 57.5Q69.9 44.2 69.9 31.7Q69.9 22.5 65.3 17.1Q60.7 11.6 53.5 11.6Q46.7 11.6 42.5 16.1Q38.4 20.6 38.4 28.3Q38.4 31.7 39.1 34.6Q44 35.6 47.8 38.7Q51.6 41.7 53.7 46Q55.8 50.4 55.8 55.4Q55.8 61.2 52.9 66.1Q50.1 71 45.2 73.9Q40.4 76.8 34.6 76.8Q28.6 76.8 23.8 73.9Q19 71 16 66.1Q13.1 61.2 13.1 55.4Q13.1 48.8 16.8 43.3Q20.6 37.9 26.7 35.5Q25.8 32.1 25.8 28.4Q25.8 20.3 29.4 13.8Q32.9 7.4 39.3 3.7Q45.6 0 54.1 0Q62.6 0 69 3.9Q75.3 7.8 78.8 14.8Q82.2 21.9 82.2 31.4Q82.2 36.1 81.6 40.8Q81 45.6 79.4 51.4Q77.8 57.1 74.6 64.5Q70.3 75.2 70.3 81.4Q70.3 84.4 71.8 86Q73.3 87.6 75.7 87.6Q78.4 87.6 82.8 85.3L86.9 96.2Q80.6 100 74.6 100ZM34.5 65.2Q38.5 65.2 41.4 62.3Q44.4 59.4 44.4 55.4Q44.4 51.4 41.4 48.4Q38.5 45.5 34.5 45.5Q30.6 45.5 27.6 48.5Q24.6 51.5 24.6 55.4Q24.6 59.4 27.5 62.3Q30.4 65.2 34.5 65.2Z',
    a22: 'M69 100Q64.5 96.4 62.4 89.2Q55 92.6 46.1 94.1V83Q53.9 81.9 60.5 78.3Q60.4 77.1 60.3 75.7Q60.3 74.4 60.3 73V20.6Q60.3 18.3 59.3 16Q58.4 13.6 56.8 11.9Q55 13.8 52.9 17Q50.9 20.2 49.3 23.2Q47.7 26.3 47.4 27.9V76.5H35.7V22.2Q35.7 19.6 35 17Q34.2 14.5 32.1 12Q30.5 13.9 28.4 17.1Q26.3 20.3 24.8 23.3Q23.2 26.3 22.9 27.9V76.5H11.3V21.3Q11.3 14.6 5.6 0H15.7Q18.6 4.6 20.7 11.1Q22.5 8.7 25 5.4Q27.6 2.1 29.7 0H37.9Q40.1 2.5 42.1 5.6Q44 8.7 45.1 11.1Q46.8 8.7 49.5 5.4Q52.3 2.1 54.5 0H62.4Q71.9 10.2 71.9 20.2V24.7Q73.4 22.7 75.5 20.6Q77.7 18.4 79.7 17H86.7Q90.2 21 92.3 27.9Q94.4 34.7 94.4 42.8Q94.4 54.8 88.9 65.4Q83.4 76.1 72.8 83.7Q73.8 87.4 76 91.3Q78.2 95.3 82.3 100ZM72 70.2Q82.8 59.3 82.8 42.8Q82.8 34.3 80.5 29Q78.2 31.4 75.6 34.7Q73 37.9 72 40.1Z',
    a23: 'M0 65.6V52.5H28.3Q24.8 49 22.8 44.7Q20.9 40.4 20.9 35.8Q20.9 28.1 24.8 21.7Q28.6 15.4 35.3 11.7Q41.9 7.9 50.1 7.9Q58.1 7.9 64.7 11.7Q71.3 15.4 75.2 21.7Q79.1 28.1 79.1 35.8Q79.1 45.2 71.7 52.5H100V65.6H54.2V52.5Q59.3 50.7 62.7 46.1Q66.1 41.6 66.1 36.5Q66.1 31.9 63.9 28.3Q61.8 24.7 58.2 22.6Q54.6 20.5 50.1 20.5Q45.4 20.5 41.8 22.6Q38.2 24.7 36.1 28.3Q34.1 31.9 34.1 36.5Q34.1 41.7 37.4 46.2Q40.7 50.7 45.8 52.5V65.6ZM0 92.1V79H99.9V92.1Z',
    a24: 'M77.2 100 80.1 88.9H77.9Q69.8 88.9 65.1 85.6Q60.3 82.2 58.3 75.2Q56.2 68.1 56.2 56.8V20.7Q56.2 18.4 55.3 16.1Q54.3 13.7 52.7 12Q51 13.9 48.9 17.1Q46.8 20.3 45.2 23.3Q43.6 26.4 43.3 28V76.9H31.6V22.3Q31.6 19.7 30.8 17.1Q30.1 14.5 27.9 12.1Q26.3 14 24.2 17.2Q22.1 20.4 20.5 23.4Q19 26.4 18.6 28V76.9H7V21.4Q7 14.7 1.3 0H11.4Q14.3 4.6 16.5 11.2Q18.2 8.7 20.8 5.4Q23.4 2.2 25.5 0H33.7Q36 2.5 37.9 5.6Q39.9 8.7 40.9 11.2Q42.7 8.7 45.4 5.4Q48.2 2.2 50.4 0H58.4Q67.9 10.2 67.9 20.3V56.8Q67.9 68.8 70.2 73.4Q72.5 78 78 78H80.1L77.2 66.9L98.7 83.4Z',
    a25: 'M10.5 99.9 0 89.3 29.4 59.8 11.6 42.3 22.1 31.9 39.7 49.5 74.1 14.8H34.7V0.1H95.7L100 4.4V65.1H85.1V24.9L50.1 60L68.2 77.9L57.7 88.3L39.8 70.4Z',
    a26: 'M31 100V89.5Q38.3 89.5 43.7 85.7Q49.2 82 53.6 73.5Q51 69.1 50.1 64.2Q49.2 59.3 49.2 53V23.2Q49.2 19.5 48.6 17.1Q48 14.7 46.4 12.1Q44.6 14.7 42.3 19Q39.9 23.3 37.6 28.5Q35.2 33.7 33.3 38.9Q31.3 44.2 30.1 48.5Q28.9 52.9 28.9 55.6V79.9H16.7V39.4Q16.7 26.3 15.3 20.8Q14 15.9 10.7 13.7Q7.5 11.5 2.1 11.5V0Q13.6 0 19.9 5.9Q26.1 11.9 27.5 24.7V25.1Q28.9 21.5 30.8 17.6Q32.8 13.6 34.8 10Q36.9 6.4 38.8 3.7Q40.6 1 41.7 0H53Q55.3 2.7 57.2 6.4Q59.1 10.1 60.2 14Q61.4 18 61.4 21.1V51.8Q61.4 54.6 61.6 57Q61.9 59.5 62.3 61.1Q66.3 56.7 70.4 54.8Q74.5 52.9 79.3 52.9Q87.7 52.9 92.8 57.3Q97.9 61.7 97.9 69.4Q97.9 77.7 92.3 82.5Q86.7 87.2 77.2 87.2Q72.8 87.2 69.3 86.2Q65.8 85.1 62 82.3Q57.2 90.7 49 95.4Q40.9 100 31 100ZM77.2 76Q81.3 76 83.8 74.1Q86.4 72.3 86.4 69.4Q86.4 67.1 84.4 65.6Q82.4 64.1 79.4 64.1Q76.3 64.1 73.3 65.9Q70.4 67.8 67.6 72Q69.2 73.6 72 74.8Q74.7 76 77.2 76Z',
    a27: 'M5.8 46.7 -0 36 31.6 17.1 38.3 29.6 59.1 16.6 66.1 29.7 87 16.6 100 40.6 89.6 46.7 82.6 33.7 61.7 46.7 54.7 33.7 33.8 46.7 26.7 33.7ZM5.8 83.4 -0 72.8 31.6 53.9 38.3 66.4 59.1 53.4 66.1 66.4 87 53.4 100 77.4 89.6 83.4 82.6 70.7 61.7 83.4 54.7 70.7 33.8 83.4 26.7 70.7Z',
    a28: 'M4.6 100Q22.5 76 24.6 57.3H2.5V43.6H24.6Q21.9 23.7 4.5 0H20.9Q37.5 20.3 39.7 43.6H60.3Q62.5 20.1 79.1 0H95.5Q86.6 12 81.5 22.9Q76.5 33.9 75.4 43.6H97.5V57.3H75.4Q77.9 76.5 95.4 100H79.1Q62.2 80.1 60.3 57.3H39.7Q37.4 80.7 20.7 100Z'

  };
  var SVGNS = 'http://www.w3.org/2000/svg', ZNAMENI_PODIL = 0.52;   // symbol zabírá 52 % průměru kolečka
  /** <svg> se znamením (bílé) pro vložení do kolečka o průměru px; null, když kod není znamení. */
  B.znameniSvg = function (kod, px) {
    if (!B.ZNAMENI[kod]) return null;
    var v = Math.round(px * ZNAMENI_PODIL), svg = document.createElementNS(SVGNS, 'svg'), path = document.createElementNS(SVGNS, 'path');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('width', v); svg.setAttribute('height', v); svg.style.display = 'block';
    path.setAttribute('d', B.ZNAMENI[kod]); path.setAttribute('fill', '#fff'); svg.appendChild(path);
    return svg;
  };
  /** Nakreslí znamení do canvasu se středem cx, cy do kolečka o poloměru r; vrací false, když kod není znamení. */
  B.kreslitZnameni = function (ctx, kod, cx, cy, r) {
    if (!B.ZNAMENI[kod] || !window.Path2D) return false;
    var v = r * 2 * ZNAMENI_PODIL;
    ctx.save(); ctx.translate(cx - v / 2, cy - v / 2); ctx.scale(v / 100, v / 100);
    ctx.fillStyle = '#fff'; ctx.fill(new Path2D(B.ZNAMENI[kod])); ctx.restore();
    return true;
  };
  var BARVY_INICIAL = ['#c71720', '#1d4f91', '#2f5d50', '#7a3e9d', '#a8641a', '#3f6e8c', '#9e0f1c', '#4f5b66'];
  B.inicialy = function (j) {
    var c = String(j || '?').trim().split(/\s+/);
    return ((c[0] || '?')[0] + (c.length > 1 ? c[c.length - 1][0] : '')).toUpperCase();
  };
  B.barvaJmena = function (j) { var h = 0; String(j).split('').forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; }); return BARVY_INICIAL[h % BARVY_INICIAL.length]; };
  /** <span class="avatar"> s emoji nebo iniciálami; velikost v px. */
  B.avatar = function (jmeno, kod, px) {
    var a = B.AVATARY[kod], s = document.createElement('span');
    s.className = 'avatar';
    s.setAttribute('aria-hidden', 'true');
    s.style.cssText = 'display:inline-grid;place-items:center;flex:none;border-radius:50%;color:#fff;font-weight:800;line-height:1;' +
      'width:' + px + 'px;height:' + px + 'px;background:' + (a ? a[1] : B.barvaJmena(jmeno)) + ';font-size:' + Math.round(px * (a ? 0.55 : 0.4)) + 'px;' +
      'font-family:"Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.02em';
    var zn = B.znameniSvg(kod, px);
    if (zn) s.appendChild(zn); else s.textContent = a ? a[0] : B.inicialy(jmeno);
    return s;
  };

  /* ---------- obrázek ke sdílení ---------- */
  var nacteneObrazky = {};
  function obrazek(src) {
    if (!src) return Promise.resolve(null);
    if (!nacteneObrazky[src]) nacteneObrazky[src] = new Promise(function (ok) {
      var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src;
    });
    return nacteneObrazky[src];
  }
  function fonty() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['800 100px "Barlow Condensed"', '600 40px "Barlow"', '700 40px "Barlow"'].map(function (f) { return document.fonts.load(f).catch(function () {}); }));
  }
  function zalomit(ctx, text, maxW) {
    var slova = String(text).split(' '), radky = [], r = '';
    slova.forEach(function (s) { var t = r ? r + ' ' + s : s; if (ctx.measureText(t).width > maxW && r) { radky.push(r); r = s; } else r = t; });
    if (r) radky.push(r);
    return radky;
  }
  function velikostPisma(ctx, text, font, max, maxW) {
    var px = max;
    do { ctx.font = font.replace('{}', px); px -= 4; } while (ctx.measureText(text).width > maxW && px > 20);
    return px + 4;
  }

  /**
   * o = { format: 'story'|'post', ikona, velke, nadpis, radky: [..], jmeno, avatar, pozadi (dataURL fotky) }
   * Vrací Promise<canvas>.
   */
  B.vytvoritObrazek = function (o) {
    var W = 1080, H = o.format === 'story' ? 1920 : 1350;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var cesta = document.querySelector('link[rel=icon]') ? document.querySelector('link[rel=icon]').href : '/logo.png';
    return Promise.all([fonty(), obrazek(cesta), obrazek(o.pozadi)]).then(function (x) {
      var logo = x[1], foto = x[2], D = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', T = '"Barlow",Arial,sans-serif';
      // pozadí
      var g = ctx.createLinearGradient(0, 0, W * 0.4, H);
      g.addColorStop(0, '#d01c26'); g.addColorStop(1, '#6e0912');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (foto) {
        var s = Math.max(W / foto.width, H / foto.height), fw = foto.width * s, fh = foto.height * s;
        ctx.globalAlpha = 0.55; ctx.drawImage(foto, (W - fw) / 2, (H - fh) / 2, fw, fh); ctx.globalAlpha = 1;
        var t = ctx.createLinearGradient(0, 0, 0, H);
        t.addColorStop(0, 'rgba(110,9,18,.55)'); t.addColorStop(0.45, 'rgba(110,9,18,.35)'); t.addColorStop(1, 'rgba(60,4,10,.92)');
        ctx.fillStyle = t; ctx.fillRect(0, 0, W, H);
      } else {
        ctx.save(); ctx.globalAlpha = 0.07; ctx.strokeStyle = '#fff'; ctx.lineWidth = 34;
        for (var k = -H; k < W + H; k += 120) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - H * 0.6, H); ctx.stroke(); }
        ctx.restore();
      }
      var okraj = 84, y = o.format === 'story' ? 170 : 96;
      // hlavička: logo + klub
      if (logo) { var lh = 150, lw = logo.width * lh / logo.height; ctx.drawImage(logo, okraj, y, lw, lh); }
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.font = '800 40px ' + D; ctx.globalAlpha = 0.9; ctx.fillText('BK LUDGEŘOVICE', okraj + 140, y + 62); ctx.globalAlpha = 1;
      ctx.font = '800 78px ' + D; ctx.fillText('#BehyLudgery', okraj + 140, y + 136);
      // střed
      var stred = o.format === 'story' ? H * 0.47 : H * 0.5;
      ctx.textAlign = 'center';
      if (o.ikona) { ctx.font = '200px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(o.ikona, W / 2, stred - (o.velke ? 210 : 40)); }
      if (o.velke) { velikostPisma(ctx, o.velke, '800 {}px ' + D, 300, W - okraj * 2); ctx.fillText(o.velke, W / 2, stred + 60); }
      var yy = stred + (o.velke ? 170 : 110);
      ctx.font = '800 84px ' + D;
      zalomit(ctx, String(o.nadpis || '').toUpperCase(), W - okraj * 2).slice(0, 3).forEach(function (r) { ctx.fillText(r, W / 2, yy); yy += 86; });
      ctx.font = '600 44px ' + T; ctx.globalAlpha = 0.92; yy += 14;
      (o.radky || []).forEach(function (r) { zalomit(ctx, r, W - okraj * 2).forEach(function (z) { ctx.fillText(z, W / 2, yy); yy += 58; }); });
      ctx.globalAlpha = 1;
      // patička: avatar + jméno, web
      var py = H - (o.format === 'story' ? 260 : 150);
      if (o.jmeno) {
        ctx.font = '700 46px ' + T;
        var a = B.AVATARY[o.avatar], r = 46, jw = ctx.measureText(o.jmeno).width, celk = r * 2 + 22 + jw, x0 = (W - celk) / 2;
        ctx.beginPath(); ctx.arc(x0 + r, py - 16, r, 0, Math.PI * 2); ctx.fillStyle = a ? a[1] : B.barvaJmena(o.jmeno); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        if (B.kreslitZnameni(ctx, o.avatar, x0 + r, py - 16, r)) { /* znamení jako symbol */ }
        else if (a) { ctx.font = '50px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(a[0], x0 + r, py + 2); }
        else { ctx.font = '800 40px ' + D; ctx.fillText(B.inicialy(o.jmeno), x0 + r, py - 2); }
        ctx.textAlign = 'left'; ctx.font = '700 46px ' + T; ctx.fillText(o.jmeno, x0 + r * 2 + 22, py);
      }
      ctx.textAlign = 'center'; ctx.font = '600 34px ' + T; ctx.globalAlpha = 0.8;
      ctx.fillText('vysledky.bkludgerovice.cz/behyludgery', W / 2, H - (o.format === 'story' ? 140 : 62));
      ctx.globalAlpha = 1;
      return cv;
    });
  };

  /* ---------- shrnutí roku / měsíce (osobní i klubové) ---------- */
  function zaoblit(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function zkratit(c, text, maxW) {
    var t = String(text);
    if (c.measureText(t).width <= maxW) return t;
    while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t.replace(/[\s,]+$/, '') + '…';
  }
  B.POZVANKA = 'Každou středu startujeme v Ludgeřovicích';
  B.WEB = 'vysledky.bkludgerovice.cz/behyludgery';
  /**
   * o = { format, kicker ('MŮJ ROK NA #BEHYLUDGERY'), velke ('2026'), zatim (bool), jmeno, avatar, podtitul (úroveň),
   *       dlazdice: [[číslo, popis, emoji?] ×4], radky: [[emoji, text], …] (příspěvek ukáže první 2, příběh všechny) }
   * Bez jména (klubová karta) se místo avataru ukáže podtitul samostatně. Vrací Promise<canvas>.
   */
  B.vytvoritShrnuti = function (o) {
    var S = o.format === 'story', W = 1080, H = S ? 1920 : 1350;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d'), E = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    var cesta = document.querySelector('link[rel=icon]') ? document.querySelector('link[rel=icon]').href : '/logo.png';
    return Promise.all([fonty(), obrazek(cesta)]).then(function (x) {
      var logo = x[1], D = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', T = '"Barlow",Arial,sans-serif', ok = 84, y = S ? 150 : 64;
      var g = c.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#d01c26'); g.addColorStop(1, '#6e0912');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = 0.07; c.strokeStyle = '#fff'; c.lineWidth = 34;
      for (var k = -H; k < W + H; k += 120) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k - H * 0.6, H); c.stroke(); }
      c.restore();
      // hlavička
      if (logo) { var lh = 130; c.drawImage(logo, ok, y, logo.width * lh / logo.height, lh); }
      c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.font = '800 36px ' + D; c.globalAlpha = 0.9; c.fillText('BK LUDGEŘOVICE', ok + 125, y + 54); c.globalAlpha = 1;
      c.font = '800 70px ' + D; c.fillText('#BehyLudgery', ok + 125, y + 120);
      // nadpis období
      var yy = y + (S ? 360 : 330);
      c.font = '700 40px ' + D; c.globalAlpha = 0.85; c.fillText(String(o.kicker || '').toUpperCase(), ok, yy - 112); c.globalAlpha = 1;
      var px = velikostPisma(c, o.velke, '800 {}px ' + D, 150, W - ok * 2 - (o.zatim ? 230 : 0));
      c.font = '800 ' + px + 'px ' + D; c.fillText(o.velke, ok, yy + 20);
      if (o.zatim) {
        var zx = ok + c.measureText(o.velke).width + 28;
        c.font = '800 40px ' + D; var zw = c.measureText('ZATÍM').width + 44;
        zaoblit(c, zx, yy - 52, zw, 62, 31); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill();
        c.fillStyle = '#fff'; c.fillText('ZATÍM', zx + 22, yy - 6);
      }
      // kdo
      yy += S ? 110 : 84;
      if (o.jmeno) {
        var r = 40, a = B.AVATARY[o.avatar];
        c.beginPath(); c.arc(ok + r, yy - 14, r, 0, Math.PI * 2); c.fillStyle = a ? a[1] : B.barvaJmena(o.jmeno); c.fill();
        c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
        c.fillStyle = '#fff'; c.textAlign = 'center';
        if (B.kreslitZnameni(c, o.avatar, ok + r, yy - 14, r)) { /* znamení jako symbol */ }
        else if (a) { c.font = '44px ' + E; c.fillText(a[0], ok + r, yy + 2); } else { c.font = '800 36px ' + D; c.fillText(B.inicialy(o.jmeno), ok + r, yy - 2); }
        c.textAlign = 'left'; c.font = '700 46px ' + T; c.fillText(zkratit(c, o.jmeno, W - ok * 2 - 110), ok + r * 2 + 22, yy);
        if (o.podtitul) { c.font = '600 32px ' + T; c.globalAlpha = 0.8; c.fillText(o.podtitul, ok + r * 2 + 22, yy + 40); c.globalAlpha = 1; }
      } else if (o.podtitul) { c.font = '700 46px ' + T; c.fillText(o.podtitul, ok, yy + 10); }
      // dlaždice 2×2
      yy += S ? 110 : 80;
      var gap = 24, tw = (W - ok * 2 - gap) / 2, th = S ? 250 : 186;
      (o.dlazdice || []).slice(0, 4).forEach(function (d, i) {
        var tx = ok + (i % 2) * (tw + gap), ty = yy + Math.floor(i / 2) * (th + gap);
        zaoblit(c, tx, ty, tw, th, 28); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.fillStyle = '#fff';
        velikostPisma(c, String(d[0]), '800 {}px ' + D, S ? 120 : 104, tw - 68 - (d[2] ? 80 : 0));
        c.fillText(String(d[0]), tx + 34, ty + th * 0.58);
        if (d[2]) { var w = c.measureText(String(d[0])).width; c.font = '64px ' + E; c.fillText(d[2], tx + 44 + w, ty + th * 0.56); }
        c.font = '600 32px ' + T; c.globalAlpha = 0.88; c.fillText(zkratit(c, d[1], tw - 60), tx + 36, ty + th * 0.58 + 52); c.globalAlpha = 1;
      });
      yy += th * 2 + gap + (S ? 110 : 70);
      // řádky
      (S ? o.radky || [] : (o.radky || []).slice(0, 2)).forEach(function (rw) {
        c.font = '44px ' + E; c.fillText(rw[0], ok, yy);
        c.font = '600 38px ' + T; c.fillText(zkratit(c, rw[1], W - ok * 2 - 72), ok + 72, yy - 4);
        yy += S ? 78 : 66;
      });
      // patička: pozvánka a adresa
      var fy = H - (S ? 250 : 120);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ok, fy - 62); c.lineTo(W - ok, fy - 62); c.stroke();
      c.textAlign = 'center';
      velikostPisma(c, B.POZVANKA.toUpperCase(), '800 {}px ' + D, 47, W - ok * 2); c.fillText(B.POZVANKA.toUpperCase(), W / 2, fy);
      c.font = '700 36px ' + T; c.fillText('Přidej se → ' + B.WEB, W / 2, fy + 58);
      return cv;
    });
  };

  /* ---------- dialog Sdílet ---------- */
  var dlg;
  function pripravitDialog() {
    if (dlg) return dlg;
    var st = document.createElement('style');
    st.textContent = '.sdil{border:0;border-radius:18px;padding:0;max-height:calc(100vh - 24px);overflow:auto;max-width:min(440px,calc(100vw - 24px));width:100%;background:var(--paper,#fff);color:var(--ink,#1b1918)}' +
      '.sdil::backdrop{background:rgba(0,0,0,.6)}.sdil .in{padding:16px}.sdil h3{font-family:"Barlow Condensed",Arial,sans-serif;font-weight:800;font-size:26px;margin:0 0 10px}' +
      '.sdil .nahled{display:grid;place-items:center;background:var(--soft,#faf3f2);border-radius:12px;min-height:200px;overflow:hidden}' +
      '.sdil .nahled img{display:block;max-width:100%;max-height:46vh;border-radius:8px}' +
      '.sdil .fmt{display:flex;gap:6px;margin:12px 0}.sdil .fmt button{flex:1;min-height:42px;border-radius:999px;border:2px solid var(--line,#ddd6d4);background:transparent;font-weight:700;cursor:pointer}' +
      '.sdil .fmt button[aria-pressed=true]{border-color:var(--red,#c71720);color:var(--red,#c71720)}' +
      '.sdil .akce{display:flex;gap:8px}.sdil .akce button,.sdil .akce a{flex:1;display:grid;place-items:center;min-height:50px;border-radius:12px;border:0;font-weight:800;font-size:18px;cursor:pointer;text-decoration:none;font-family:"Barlow Condensed",Arial,sans-serif}' +
      '.sdil .hl{background:var(--red,#c71720);color:#fff}.sdil .vd{background:var(--soft,#faf3f2);color:var(--ink,#1b1918)}' +
      '.sdil small{display:block;color:var(--muted,#655d5b);margin-top:10px;font-size:14px}';
    document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.className = 'sdil';
    dlg.innerHTML = '<div class="in"><h3>Sdílet</h3><div class="nahled"><span>Připravuju obrázek…</span></div>' +
      '<div class="fmt" role="group" aria-label="Formát"><button type="button" data-f="post" aria-pressed="true">Příspěvek</button><button type="button" data-f="story" aria-pressed="false">Příběh</button></div>' +
      '<div class="akce"><button type="button" class="hl" data-a="sdilet">Sdílet</button><a class="vd" data-a="stahnout" download="behyludgery.png" href="#">Stáhnout</a></div>' +
      '<div class="akce" style="margin-top:8px"><button type="button" class="vd" data-a="zavrit">Zavřít</button></div>' +
      '<small>Obrázek se vytvoří jen v tvém telefonu. Přidej #BehyLudgery 🙂</small></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    return dlg;
  }
  /** Otevře dialog s náhledem a tlačítky Sdílet / Stáhnout. */
  B.sdilet = function (o) {
    var d = pripravitDialog(), blob = null, format = o.format || 'post';
    var nahled = d.querySelector('.nahled'), btn = d.querySelector('[data-a=sdilet]'), stah = d.querySelector('[data-a=stahnout]');
    function vykreslit() {
      nahled.innerHTML = '<span>Připravuju obrázek…</span>'; blob = null;
      d.querySelectorAll('.fmt button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === format)); });
      o.format = format;
      (o.kresli ? o.kresli(o) : B.vytvoritObrazek(o)).then(function (cv) {
        cv.toBlob(function (b) {
          blob = b;
          var u = URL.createObjectURL(b), img = new Image(); img.src = u; img.alt = o.nadpis || 'Obrázek ke sdílení';
          nahled.innerHTML = ''; nahled.appendChild(img);
          stah.href = u; stah.download = 'behyludgery-' + (o.soubor || 'obrazek') + '-' + format + '.png';
        }, 'image/png');
      });
    }
    d.querySelectorAll('.fmt button').forEach(function (b) { b.onclick = function () { format = b.getAttribute('data-f'); vykreslit(); }; });
    var umiSdilet = !!(navigator.canShare && window.File);
    btn.hidden = !umiSdilet;
    btn.onclick = function () {
      if (!blob) return;
      var f = new File([blob], 'behyludgery.png', { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: (o.text || '') + ' #BehyLudgery' }).catch(function () {});
      else stah.click();
    };
    d.querySelector('[data-a=zavrit]').onclick = function () { d.close(); };
    vykreslit();
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  };

  /* ---------- náhledy fotek výběhů (fronta, max 3 souběžně, mezipaměť v paměti) ---------- */
  var fotky = {}, fronta = [], bezi = 0;
  function dalsi() {
    while (bezi < 3 && fronta.length) {
      var u = fronta.shift(); bezi++;
      B.get('nahled', u.p).then(function (o) { return o && o.ok ? 'data:' + o.mime + ';base64,' + o.data : null; })
        .catch(function () { return null; }).then((function (u) { return function (src) { bezi--; u.ok(src); dalsi(); }; })(u));
    }
  }
  /** Promise<dataURL|null> zmenšené fotky výběhu. */
  B.fotka = function (cislo, w) {
    var k = cislo + '-' + (w || 1200);
    if (!fotky[k]) fotky[k] = new Promise(function (ok) { fronta.push({ p: { cislo: cislo, w: w || 1200 }, ok: ok }); dalsi(); });
    return fotky[k];
  };
  /** Promise<dataURL|null> fotky od člena (F001…); neschválenou jen s klíčem trenéra. */
  B.fotkaClena = function (id, w, klic) {
    var k = id + '-' + (w || 1200) + (klic ? '-t' : '');
    if (!fotky[k]) fotky[k] = new Promise(function (ok) { var p = { foto: id, w: w || 1200 }; if (klic) p.klic = klic; fronta.push({ p: p, ok: ok }); dalsi(); });
    return fotky[k];
  };
  /** Zmenší fotku z telefonu na max. 1600 px a vrátí Promise<base64 JPEG>. */
  B.zmensitFotku = function (soubor, max) {
    max = max || 1600;
    return new Promise(function (ok, chyba) {
      var url = URL.createObjectURL(soubor), img = new Image();
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
        cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        ok(cv.toDataURL('image/jpeg', 0.82).replace(/^data:image\/jpeg;base64,/, ''));
      };
      img.onerror = function () { URL.revokeObjectURL(url); chyba(new Error('obrázek')); };
      img.src = url;
    });
  };

  /* ---------- PWA ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {   // localhost = testy
    var cesta = (document.currentScript && document.currentScript.src) || '';
    var sw = cesta.replace(/spolecne\.js.*$/, 'sw.js');
    if (sw) window.addEventListener('load', function () { navigator.serviceWorker.register(sw, { scope: sw.replace(/sw\.js$/, '') }).catch(function () {}); });
  }
})();
