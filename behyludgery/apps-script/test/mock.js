// Napodobenina Google Sheets / Apps Scriptu pro testy bez Googlu.
const fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = function nacist(soubory, dir) {
  dir = dir || path.join(__dirname, '..');
function makeSheet(name){
  const cells = new Map(); // "r,c" -> {v, f, note}
  const sh = { name, maxRows: 1000, maxCols: 26, cells,
    getName(){return name},
    getMaxColumns(){return this.maxCols}, getMaxRows(){return this.maxRows},
    insertColumnsAfter(a,n){this.maxCols+=n},
    getLastRow(){let m=0; for(const [k,x] of cells){ if(x.v!==''&&x.v!==undefined||x.f) m=Math.max(m,+k.split(',')[0]);} return m;},
    setFrozenRows(){}, setFrozenColumns(){}, setTabColor(){}, setColumnWidth(){},
    deleteRow(r){ const nove=new Map(); for(const [k,x] of cells){ const [rr,cc]=k.split(',').map(Number); if(rr===r) continue; nove.set((rr>r?rr-1:rr)+','+cc,x);} cells.clear(); for(const [k,x] of nove) cells.set(k,x); },
    getRange(r,c,nr=1,nc=1){ const self=this;
      const cell=(i,j)=>{const k=(r+i)+','+(c+j); if(!cells.has(k)) cells.set(k,{v:''}); return cells.get(k);};
      const each=f=>{for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)f(cell(i,j),i,j)};
      const rg={
        getValues(){const o=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(cell(i,j).v);o.push(row)}return o},
        getValue(){return cell(0,0).v}, setValue(v){ each(x=>{x.v=v; delete x.f}); return rg},
        setValues(v){ if(v.length!==nr||v[0].length!==nc) throw new Error(`setValues size ${v.length}x${v[0].length} vs ${nr}x${nc}`); each((x,i,j)=>{x.v=v[i][j]; delete x.f}); return rg},
        clearContent(){ each(x=>{x.v=''; delete x.f}); return rg},
        getDisplayValue(){const x=cell(0,0); if(!x.f) return String(x.v); const m=x.f.match(/^=\{"([^"]*)";/); return m&&mockCarky?m[1]:m&&!x.f.includes(',')?m[1]:(m?'#ERROR!':'')},
        getFormula(){return cell(0,0).f||''}, setFormula(f){cell(0,0).f=f; return rg},
        getNote(){return cell(0,0).note||''}, setNote(n){cell(0,0).note=n; return rg},
        sort(o){ const rows=rg.getValues(); const k=o.column-c; rows.sort((a,b)=>(a[k]>b[k])-(a[k]<b[k])); each((x,i,j)=>{x.v=rows[i][j]}); return rg },
        setDataValidation(dv){ if(dv.checkbox) each(x=>{ if(x.v==='') x.v=false }); return rg},
      };
      for(const m of ['setFontWeight','setBackground','setFontColor','setWrap','setVerticalAlignment','setNumberFormat']) rg[m]=()=>rg;
      return rg; } };
  return sh;
}
const sheets=[makeSheet('List 1')];
const ss={ setSpreadsheetTimeZone(){}, getUrl:()=>'https://docs.google.com/spreadsheets/d/TEST', getSheetByName:n=>sheets.find(s=>s.name===n)||null,
  insertSheet(n,i){const s=makeSheet(n); sheets.splice(Math.min(i,sheets.length),0,s); return s},
  getSheets:()=>sheets, deleteSheet(s){sheets.splice(sheets.indexOf(s),1)} };
const soubor=(id,name)=>({getId:()=>id,getName:()=>name});
const iter=a=>{let i=0;return{hasNext:()=>i<a.length,next:()=>a[i++]}};
const slozka=(files,folders=[])=>({getFiles:()=>iter(files),getFolders:()=>iter(folders)});
const mockSlozka=slozka([soubor('a1','1.JPG'),soubor('x','PF2025 BKL.png')],
  [slozka([soubor('a2','2.jpg'),soubor('a96a','96a.jpg'),soubor('a96b','96b.jpg'),soubor('i','IMG_1.jpg')]),
   slozka([soubor('a200','200.JPG')]), slozka([soubor('a200b','200.JPG')])]);
function builder(){const b={checkbox:false, requireValueInList(){return b}, setAllowInvalid(){return b}, requireCheckbox(){b.checkbox=true;return b}, build(){return b}}; return b}
const props=new Map();
let mockCarky=true;
const ctx={ SpreadsheetApp:{ flush(){}, getActiveSpreadsheet:()=>ss, getUi(){throw new Error('no ui')}, newDataValidation:builder },
  Logger:{log:t=>console.log('[log]',t)}, console,
  DriveApp:{ getFolderById(id){ if(id!=='SLOZKA') throw new Error('nenalezeno'); return mockSlozka; } },
  Utilities:{ getUuid:()=>require('crypto').randomUUID(), DigestAlgorithm:{SHA_256:'sha256'}, Charset:{UTF_8:'utf8'},
    computeDigest:(alg,s)=>Array.from(require('crypto').createHash('sha256').update(String(s),'utf8').digest()).map(b=>b>127?b-256:b),
    base64Encode:b=>Buffer.from(b.map(x=>x<0?x+256:x)).toString('base64'), formatDate(d,tz,f){ const p=n=>String(n).padStart(2,'0');
    const o=-d.getTimezoneOffset();
    const map={'yyyy':()=>String(d.getFullYear()),'yyyy-MM':()=>d.getFullYear()+'-'+p(d.getMonth()+1),
      'yyyy-MM-dd':()=>d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),
      'd. M. yyyy':()=>d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear(),
      'd. M. yyyy HH:mm':()=>d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes()),
      'd. M.':()=>d.getDate()+'. '+(d.getMonth()+1)+'.',
      'HH:mm':()=>p(d.getHours())+':'+p(d.getMinutes()),
      'u':()=>String(d.getDay()||7),
      'Z':()=>(o<0?'-':'+')+p(Math.floor(Math.abs(o)/60))+p(Math.abs(o)%60)};
    if(!map[f]) throw new Error('format '+f); return map[f](); } },
  PropertiesService:{ getScriptProperties:()=>({getProperty:k=>props.has(k)?props.get(k):null,setProperties:o=>{for(const k in o)props.set(k,o[k])},setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k),getProperties:()=>Object.fromEntries(props)}) },
  LockService:{ getScriptLock:()=>({waitLock(){},releaseLock(){}}) },
  CacheService:{ getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)}) },
  MailApp:{ sendEmail:(...a)=>maily.push(a) },
  // Open-Meteo a jiné HTTP: test si nastaví ctx.odpovedUrl = url => ({kod, text}); jinak prázdná data.
  UrlFetchApp:{ fetch(url,opt){ fetche.push(url); const o=ctx.odpovedUrl?ctx.odpovedUrl(url,opt):{kod:200,text:'{"hourly":{}}'};
    return { getResponseCode:()=>o.kod, getContentText:()=>o.text }; } },
  ContentService:{ MimeType:{JSON:'json'}, createTextOutput:t=>({text:t,setMimeType(){return this}}) } };
const cache=new Map(), maily=[], fetche=[];
vm.createContext(ctx);
for(const f of soubory) vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
const run=c=>vm.runInContext(c,ctx);
  const lokalizace=cs=>{mockCarky=!cs};
  return {ss,sheets,run,ctx,maily,cache,props,lokalizace,fetche,g:(n,r,c)=>ss.getSheetByName(n).cells.get(r+','+c)};
};
