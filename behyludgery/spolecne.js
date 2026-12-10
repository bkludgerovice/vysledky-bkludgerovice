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
    s.textContent = a ? a[0] : B.inicialy(jmeno);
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
        if (a) { ctx.font = '50px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.fillText(a[0], x0 + r, py + 2); }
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
        if (a) { c.font = '44px ' + E; c.fillText(a[0], ok + r, yy + 2); } else { c.font = '800 36px ' + D; c.fillText(B.inicialy(o.jmeno), ok + r, yy - 2); }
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
