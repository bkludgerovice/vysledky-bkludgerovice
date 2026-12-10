// #BehyLudgery – otisky souborů Apps Scriptu (kontrola, že je nasazené totéž, co je v repozitáři).
// Každý .gs končí řádkem  VERZE_SOUBORU_['Api'] = 'a1b2c3d4';  – otisk (SHA-256) zbytku souboru.
// Nasazený skript je vrací přes GET ?akce=verze, web je porovná s behyludgery/verze-skriptu.json
// (stránka behyludgery/kontrola/). Když se soubor nahraje jen napůl nebo starý, otisk nesedí.
//
// Po každé změně .gs spusť z kořene repozitáře:  node behyludgery/apps-script/test/verze.js
// (bez --kontrola otisky přepíše; s --kontrola jen ověří a skončí chybou, když nesedí – to dělají testy)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, '..'), JSON_WEB = path.join(DIR, '..', 'verze-skriptu.json');
const RADEK = /\n?var VERZE_SOUBORU_ = VERZE_SOUBORU_ \|\| \{\}; VERZE_SOUBORU_\['[\w-]+'\] = '[0-9a-f]*';[^\n]*\n?$/;

function obsahBezOtisku(text) { return text.replace(/\r\n/g, '\n').replace(RADEK, '').replace(/\s+$/, '') + '\n'; }
function otisk(text) { return crypto.createHash('sha256').update(obsahBezOtisku(text), 'utf8').digest('hex').slice(0, 8); }
function radek(nazev, h) {
  return "var VERZE_SOUBORU_ = VERZE_SOUBORU_ || {}; VERZE_SOUBORU_['" + nazev + "'] = '" + h + "';   // otisk souboru pro kontrolu nasazení – needitovat, přepíše ho test/verze.js\n";
}
function soubory() { return fs.readdirSync(DIR).filter(f => f.endsWith('.gs')).sort(); }

function stav() {
  return soubory().map(f => {
    const text = fs.readFileSync(path.join(DIR, f), 'utf8'), nazev = f.replace(/\.gs$/, '');
    const m = text.match(/VERZE_SOUBORU_\['([\w-]+)'\] = '([0-9a-f]*)'/);
    return { f, nazev, text, h: otisk(text), ulozeny: m && m[1] === nazev ? m[2] : null };
  });
}

function zapsat() {
  const o = {};
  stav().forEach(s => {
    const novy = obsahBezOtisku(s.text) + '\n' + radek(s.nazev, s.h);
    if (novy !== s.text) fs.writeFileSync(path.join(DIR, s.f), novy);
    o[s.nazev] = s.h;
  });
  fs.writeFileSync(JSON_WEB, JSON.stringify({ popis: 'Otisky souborů Apps Scriptu v repozitáři – generuje behyludgery/apps-script/test/verze.js', soubory: o }, null, 1) + '\n');
  return o;
}

module.exports = { stav, otisk, zapsat, JSON_WEB };
if (require.main === module) {
  if (process.argv.includes('--kontrola')) {
    const spatne = stav().filter(s => s.ulozeny !== s.h).map(s => s.f);
    let web = {}; try { web = JSON.parse(fs.readFileSync(JSON_WEB, 'utf8')).soubory || {}; } catch (e) {}
    const webSpatne = stav().filter(s => web[s.nazev] !== s.h).map(s => s.f);
    if (spatne.length || webSpatne.length) {
      console.error('Otisky nesedí: ' + [...new Set(spatne.concat(webSpatne))].join(', ') + '\nSpusť: node behyludgery/apps-script/test/verze.js');
      process.exit(1);
    }
    console.log('Otisky souborů sedí.');
  } else console.log(zapsat());
}
