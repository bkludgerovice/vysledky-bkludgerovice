// #BehyLudgery – kontrola nasazení: otisky souborů, ?akce=verze, chybějící funkce, verze sdílených souborů.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/verze.test.js
const fs = require('fs'), path = require('path');
const V = require('./verze.js');
const assert = (c, m, d) => { if (!c) { console.error('FAIL', m, d !== undefined ? '→ ' + JSON.stringify(d) : ''); process.exitCode = 1; } else console.log('ok  ', m); };
const DIR = path.join(__dirname, '..'), WEB = path.join(DIR, '..');

// 1) otisky v souborech i ve verze-skriptu.json jsou aktuální
const st = V.stav();
const spatne = st.filter(s => s.ulozeny !== s.h).map(s => s.f);
assert(!spatne.length, 'každý .gs má aktuální otisk na posledním řádku (jinak: node behyludgery/apps-script/test/verze.js)', spatne);
const web = JSON.parse(fs.readFileSync(V.JSON_WEB, 'utf8')).soubory;
assert(st.every(s => web[s.nazev] === s.h) && Object.keys(web).length === st.length, 'behyludgery/verze-skriptu.json odpovídá souborům');

// 2) nasazený skript otisky vrací; chybějící soubor je poznat
const nacist = require('./mock.js');
const vse = st.map(s => s.f);
let M = nacist(vse);
const verze = M2 => JSON.parse(M2.run('doGet({ parameter: { akce: "verze" } })').text);
let o = verze(M);
assert(o.ok && JSON.stringify(o.soubory) === JSON.stringify(Object.fromEntries(st.map(s => [s.nazev, s.h]))), '?akce=verze vrací otisky všech souborů');
M = nacist(vse.filter(f => f !== 'Profil.gs'));
o = verze(M);
assert(o.ok && !o.soubory.Profil && o.soubory.Api, 'bez Profil.gs v odpovědi Profil chybí');
// chybějící funkce → srozumitelná chyba místo „Něco se pokazilo“
M.run('zalozitStrukturu()');
o = JSON.parse(M.run('doGet({ parameter: { akce: "profil", clen: "M001" } })').text);
assert(o.kod === 'chyba_nasazeni' && /profil_/.test(o.detail), 'chybějící soubor → kod chyba_nasazeni s názvem funkce', o);

// 3) každá volaná funkce s podtržítkem (interní) je někde definovaná
const kod = vse.map(f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''")).join('\n');
const definovane = new Set([...kod.matchAll(/function\s+([\w$]+)\s*\(/g)].map(m => m[1]).concat([...kod.matchAll(/(?:var|let|const)\s+([\w$]+)\s*=/g)].map(m => m[1])));
const volane = new Set([...kod.matchAll(/(?<![.\w$^/])([A-Za-z][\w$]*_)\s*\(/g)].map(m => m[1]));
const chybi = [...volane].filter(f => !definovane.has(f));
assert(!chybi.length, 'všechny volané interní funkce (…_) existují', chybi);

// 4) stránky načítají sdílené soubory ve stejné verzi (jinak service worker drží dvě různé)
const stranky = ['index.html', 'zapis/index.html', 'profil/index.html', 'fotky/index.html', 'jak-to-funguje/index.html', 'soukromi/index.html', 'kontrola/index.html'];
const verzeSouboru = {};
stranky.forEach(s => {
  const t = fs.readFileSync(path.join(WEB, s), 'utf8');
  for (const m of t.matchAll(/(spolecne\.(?:js|css))(\?v=[\w.-]+)?/g)) (verzeSouboru[m[1]] = verzeSouboru[m[1]] || new Set()).add(m[2] || '(bez ?v)');
});
Object.keys(verzeSouboru).forEach(k => assert(verzeSouboru[k].size === 1 && !verzeSouboru[k].has('(bez ?v)'), k + ': všechny stránky stejné ?v=', [...verzeSouboru[k]]));
