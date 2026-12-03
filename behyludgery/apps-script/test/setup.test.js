// Test zakládacího skriptu bez Googlu: napodobí tabulku v paměti.
// Spuštění z kořene repozitáře: node behyludgery/apps-script/test/setup.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..');
function makeSheet(name){
  const cells = new Map(); // "r,c" -> {v, f, note}
  const sh = { name, maxRows: 1000, maxCols: 26, cells,
    getName(){return name},
    getMaxColumns(){return this.maxCols}, getMaxRows(){return this.maxRows},
    insertColumnsAfter(a,n){this.maxCols+=n},
    getLastRow(){let m=0; for(const [k,x] of cells){ if(x.v!==''&&x.v!==undefined||x.f) m=Math.max(m,+k.split(',')[0]);} return m;},
    setFrozenRows(){}, setFrozenColumns(){}, setTabColor(){}, setColumnWidth(){},
    getRange(r,c,nr=1,nc=1){ const self=this;
      const cell=(i,j)=>{const k=(r+i)+','+(c+j); if(!cells.has(k)) cells.set(k,{v:''}); return cells.get(k);};
      const each=f=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)f(cell(i,j),i,j)};
      const rg={
        getValues(){const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(cell(i,j).v);o.push(row)}return o},
        setValues(v){ if(v.length!==nr||v[0].length!==nc) throw new Error(`setValues size ${v.length}x${v[0].length} vs ${nr}x${nc}`); each((x,i,j)=>{x.v=v[i][j]; delete x.f}); return rg},
        getFormula(){return cell(0,0).f||''}, setFormula(f){cell(0,0).f=f; return rg},
        getNote(){return cell(0,0).note||''}, setNote(n){cell(0,0).note=n; return rg},
        setDataValidation(dv){ if(dv.checkbox) each(x=>{ if(x.v==='') x.v=false }); return rg},
      };
      for(const m of ['setFontWeight','setBackground','setFontColor','setWrap','setVerticalAlignment','setNumberFormat']) rg[m]=()=>rg;
      return rg; } };
  return sh;
}
const sheets=[makeSheet('List 1')];
const ss={ setSpreadsheetTimeZone(){}, getSheetByName:n=>sheets.find(s=>s.name===n)||null,
  insertSheet(n,i){const s=makeSheet(n); sheets.splice(Math.min(i,sheets.length),0,s); return s},
  getSheets:()=>sheets, deleteSheet(s){sheets.splice(sheets.indexOf(s),1)} };
function builder(){const b={checkbox:false, requireValueInList(){return b}, setAllowInvalid(){return b}, requireCheckbox(){b.checkbox=true;return b}, build(){return b}}; return b}
const ctx={ SpreadsheetApp:{ getActiveSpreadsheet:()=>ss, getUi(){throw new Error('no ui')}, newDataValidation:builder },
  Logger:{log:t=>console.log('[log]',t)}, console };
vm.createContext(ctx);
for(const f of ['Schema.gs','Setup.gs']) vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
const run=c=>vm.runInContext(c,ctx);
const assert=(c,m)=>{ if(!c){console.error('FAIL',m);process.exitCode=1} else console.log('ok  ',m) };

run('zalozitStrukturu()');
assert(sheets.map(s=>s.name).join()==='Členové,Výběhy,Účasti,Odznaky,Nastavení,Fotky','listy ve správném pořadí, List 1 smazán: '+sheets.map(s=>s.name));
const g=(n,r,c)=>ss.getSheetByName(n).cells.get(r+','+c);
assert(g('Členové',1,2).v==='Celé jméno','hlavička Členové');
assert(g('Výběhy',1,14).f.startsWith('={"Pojmenovaných";ARRAYFORMULA('),'vzorec v hlavičce Výběhy: '+g('Výběhy',1,14).f);
assert(Object.prototype.toString.call(g('Výběhy',2,2).v)==='[object Date]','ukázkové datum převedeno na Date');
const nOdz=run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Odznaky"))');
assert(nOdz-1===run('vychoziOdznaky().length'),'odznaky na začátku listu (bez ohledu na FALSE v zaškrtávátkách): '+(nOdz-1));
const nNast=run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Nastavení"))');
console.log(run('zalozitStrukturu()'));
assert(run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Nastavení"))')===nNast,'druhé spuštění nic neduplikuje (Nastavení)');
assert(run('posledniRadek_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Odznaky"))')===nOdz,'druhé spuštění nic neduplikuje (Odznaky)');
// změněná hodnota v Nastavení se nepřepíše
g('Nastavení',4,3).v='17:05'; run('zalozitStrukturu()'); assert(g('Nastavení',4,3).v==='17:05','úprava v Nastavení zůstala');
// nahrání členů pod ukázky
const cl=ss.getSheetByName('Členové');
[['','  Petr   Novák ','','běh'],['','Novák Petr','','NW'],['','Karel','',''],['','Jana Svobodová','','NW']].forEach((r,i)=>cl.getRange(4+i,1,1,4).setValues([r]));
const out=run('doplnitIdClenum()'); console.log(out);
assert(g('Členové',4,1).v==='M003' && g('Členové',7,1).v==='M006','ID navazují na ukázky (M003…M006)');
assert(g('Členové',4,2).v==='Petr Novák','jméno očištěno od mezer');
assert(g('Členové',4,7).v===true && g('Členové',4,5).v==='člen','doplněn stav a Aktivní');
assert(/duplicita/.test(out) && /není celé jméno/.test(out) && /chybí výchozí aktivita/.test(out),'kontrola hlásí duplicitu, neúplné jméno a chybějící aktivitu');
// cizí hlavička se nepřepíše
const x=ss.getSheetByName('Fotky'); x.getRange(1,1).setValues([['Moje']]); const t=run('zalozitStrukturu()');
assert(/POZOR: list Fotky/.test(t) && g('Fotky',1,1).v==='Moje','odlišná hlavička se nepřepíše a nahlásí');
