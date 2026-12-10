/* #BehyLudgery – virtuální cesta klubu po mapě.
   BEHY.cesta(prvek, data, km) vykreslí mapu (data = cesta-<id>.json) a posune běžce na „km“.
   Vrací { stav } s aktuální a další zastávkou. Bez knihoven, jen SVG. */
(function () {
  var B = window.BEHY = window.BEHY || {};
  var NS = 'http://www.w3.org/2000/svg', pocitadlo = 0;

  function uzel(rodic, tag, at, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in at) e.setAttribute(k, at[k]);
    if (text != null) e.textContent = text;
    if (rodic) rodic.appendChild(e);
    return e;
  }

  /** Kde na trase jsme: aktuální (dosažená) a další zastávka, bod na mapě. */
  B.stavCesty = function (data, km) {
    var z = data.zastavky, km2 = Math.max(0, Math.min(km, data.delka)), i = 0;
    while (i + 1 < z.length && z[i + 1][1] <= km2) i++;
    var t = data.trasa, j = 0;
    while (j + 1 < t.length && t[j + 1][2] < km2) j++;
    var a = t[j], b = t[Math.min(j + 1, t.length - 1)], f = b[2] > a[2] ? (km2 - a[2]) / (b[2] - a[2]) : 0;
    return {
      km: km2, hotovo: km >= data.delka, index: i, posledni: z[i], dalsi: z[i + 1] || null,
      doDalsi: z[i + 1] ? Math.max(0, Math.round(z[i + 1][1] - km2)) : 0,
      x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, bod: j, procent: Math.min(100, km2 / data.delka * 100)
    };
  };

  B.cesta = function (prvek, data, km, o) {
    o = o || {};
    var s = B.stavCesty(data, km);
    prvek.innerHTML = '';
    var svg = uzel(null, 'svg', { viewBox: '0 0 ' + data.w + ' ' + data.h, class: 'cesta-mapa', role: 'img',
      'aria-label': 'Mapa virtuální cesty „' + data.nazev + '“: uběhnuto ' + Math.round(s.km) + ' z ' + data.delka + ' km, poslední zastávka ' + s.posledni[0] + (s.dalsi ? ', další ' + s.dalsi[0] : '') + '.' });
    var defs = uzel(svg, 'defs', {});
    var idClip = 'cestaLogo' + (++pocitadlo);
    var clip = uzel(defs, 'clipPath', { id: idClip }); uzel(clip, 'circle', { cx: 0, cy: 0, r: 22 });

    uzel(svg, 'rect', { x: 0, y: 0, width: data.w, height: data.h, class: 'more', fill: '#dfe9ef' });
    uzel(svg, 'path', { d: data.mrizka, class: 'mrizka', fill: 'none' });
    uzel(svg, 'path', { d: data.zeme, class: 'zeme', fill: '#fbfaf9', stroke: '#c9c0bd' });
    uzel(svg, 'path', { d: data.cz, class: 'zeme cz', fill: '#f6d9db', stroke: '#c9c0bd' });

    // trasa: celá čárkovaně, uběhnutá část plně
    var d = data.trasa.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join('');
    uzel(svg, 'path', { d: d, class: 'trasa-zbyva', fill: 'none', stroke: '#655d5b' });
    var hotovo = data.trasa.slice(0, s.bod + 1).map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join('') + 'L' + s.x.toFixed(1) + ' ' + s.y.toFixed(1);
    var cara = uzel(svg, 'path', { d: hotovo, class: 'trasa-hotovo', fill: 'none', stroke: '#c71720', 'stroke-width': 7 });

    // zastávky: popisek jen u startu, dosažených (posledních pár) a další – ať se to na mobilu nepřekrývá
    var popsat = {}; popsat[0] = 1; popsat[s.index] = 1; if (s.dalsi) popsat[s.index + 1] = 1;
    if (s.index > 0) popsat[s.index - 1] = o.vsechnyPopisky ? 1 : popsat[s.index - 1];
    data.zastavky.forEach(function (z, i) {
      if (i === data.zastavky.length - 1 && z[2] === data.zastavky[0][2] && z[3] === data.zastavky[0][3]) return; // okruh: cíl = start
      var dosazeno = z[1] <= s.km, dalsi = i === s.index + 1;
      var g = uzel(svg, 'g', { class: 'zastavka' + (dosazeno ? ' ok' : '') + (dalsi ? ' dalsi' : ''), transform: 'translate(' + z[2] + ' ' + z[3] + ')' });
      uzel(g, 'title', {}, z[0] + ' – ' + z[1].toLocaleString('cs-CZ') + ' km');
      if (dalsi) uzel(g, 'circle', { r: 20, class: 'pulz' });
      uzel(g, 'circle', { r: dosazeno || dalsi ? 11 : 8 });
      if (o.vsechnyPopisky || popsat[i]) {
        var vlevo = z[2] > data.w * 0.72, blizko = Math.abs(z[2] - s.x) < 70 && Math.abs(z[3] - s.y) < 45;
        if (i === 0 && !blizko) uzel(g, 'text', { x: 0, y: -24, 'text-anchor': 'middle' }, z[0]);   // start: popisek nad bodem
        else if (blizko) uzel(g, 'text', { x: 0, y: z[3] - s.y > 0 ? 48 : -36, 'text-anchor': 'middle' }, z[0]);   // běžec stojí u zastávky – popisek nad/pod
        else uzel(g, 'text', { x: vlevo ? -18 : 18, y: 9, 'text-anchor': vlevo ? 'end' : 'start' }, z[0]);
      }
    });

    // běžec s klubovým logem
    var bezec = uzel(svg, 'g', { class: 'bezec', transform: 'translate(' + s.x.toFixed(1) + ' ' + s.y.toFixed(1) + ')' });
    uzel(bezec, 'circle', { r: 27, class: 'stin' });
    if (o.avatar) {   // osobní cesta: běží člověk – klubový avatar, nebo iniciály
      var av = B.AVATARY && B.AVATARY[o.avatar.kod];
      uzel(bezec, 'circle', { r: 25, fill: av ? av[1] : (B.barvaJmena ? B.barvaJmena(o.avatar.jmeno) : '#c71720'), class: 'avatar' });
      if (av && B.ZNAMENI && B.ZNAMENI[o.avatar.kod]) uzel(bezec, 'path', { d: B.ZNAMENI[o.avatar.kod], fill: '#fff', transform: 'translate(-13 -13) scale(.26)' });   // znamení: bílý symbol, ne emoji s rámečkem
      else if (av) uzel(bezec, 'text', { 'text-anchor': 'middle', y: 10, 'font-size': 28 }, av[0]);
      else uzel(bezec, 'text', { 'text-anchor': 'middle', y: 8, 'font-size': 22, 'font-weight': 800, fill: '#fff', 'font-family': 'Barlow Condensed, Arial Narrow, sans-serif' }, B.inicialy ? B.inicialy(o.avatar.jmeno) : '');
    } else {
      uzel(bezec, 'circle', { r: 25 });
      var img = uzel(bezec, 'image', { x: -22, y: -22, width: 44, height: 44, 'clip-path': 'url(#' + idClip + ')', preserveAspectRatio: 'xMidYMid slice' });
      img.setAttributeNS('http://www.w3.org/1999/xlink', 'href', o.logo || '/logo.png'); img.setAttribute('href', o.logo || '/logo.png');
    }

    prvek.appendChild(svg);

    // animace: čára se dokreslí, běžec dojede
    if (o.animace !== false && window.matchMedia && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && cara.getTotalLength) {
      var L = cara.getTotalLength();
      if (L > 0) {
        cara.style.strokeDasharray = L; cara.style.strokeDashoffset = L;
        var start = null, trv = Math.min(2600, 600 + L * 1.2);
        bezec.style.opacity = 0;
        var krok = function (t) {
          if (!start) start = t;
          var f = Math.min(1, (t - start) / trv), e = 1 - Math.pow(1 - f, 3);
          cara.style.strokeDashoffset = L * (1 - e);
          var p = cara.getPointAtLength(L * e);
          bezec.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')'); bezec.style.opacity = 1;
          if (f < 1) requestAnimationFrame(krok); else cara.style.strokeDasharray = 'none';
        };
        var spustit = function () { requestAnimationFrame(krok); };
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); spustit(); } }, { threshold: 0.3 });
          io.observe(prvek);
        } else spustit();
      }
    }
    return s;
  };
})();
