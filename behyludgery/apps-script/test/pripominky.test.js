// Test připomínek km e-mailem (Pripominky.gs) bez Googlu.
// Spuštění z kořene repozitáře: TZ=Europe/Prague node behyludgery/apps-script/test/pripominky.test.js
const nacist = require('./mock.js');
const M = nacist(['Schema.gs', 'Setup.gs', 'Historie.gs', 'Api.gs', 'Kilometry.gs', 'Statistiky.gs', 'Odznaky.gs', 'FotkyPocet.gs', 'Profil.gs', 'FotkyClenu.gs', 'Losovani.gs', 'Pocasi.gs', 'Pripominky.gs']);
const { ss, run, g, maily, props } = M;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const nastav = (k, v) => { for (let r = 2; r < 80; r++) if (g('Nastavení', r, 2) && g('Nastavení', r, 2).v === k) { g('Nastavení', r, 3).v = v; return; } throw k; };

run('zalozitStrukturu()');
nastav('km_beh_vychozi', '8'); nastav('admin_email', 'admin@example.org');
run('vygenerovatVybehy("2026-12-09")');
[['M001', 'Jana Zkušební', '', 'běh', 'člen', '', true, 'jana@example.org'],
 ['M002', 'Petr Pokusný', '', 'NW', 'člen', '', true, 'petr@example.org'],
 ['M003', 'Eva Bezmailová', '', 'běh', 'člen', '', true, ''],
 ['M004', 'Karel Hotový', '', 'běh', 'člen', '', true, 'karel@example.org'],
 ['H001', 'Host Sloučený', '', 'běh', 'sloučen', 'M001', true, 'host@example.org'],
 ['M005', 'Iva Špatná', '', 'běh', 'člen', '', true, 'neni-email']]
  .forEach((r, i) => ss.getSheetByName('Členové').getRange(2 + i, 1, 1, 8).setValues([r]));
const U = ss.getSheetByName('Účasti');
[['U1', 206, 'M001', 'běh', 8, true, 'QR'], ['U2', 206, 'M002', 'NW', 10, true, 'QR'], ['U3', 206, 'M003', 'běh', 8, true, 'QR'],
 ['U4', 206, 'M004', 'běh', 9.4, false, 'QR'], ['U5', 206, 'H001', 'běh', 8, true, 'QR'], ['U6', 206, 'M005', 'běh', 8, true, 'QR'],
 ['U7', 205, 'M004', 'běh', 8, true, 'QR'], ['U8', 206, 'M001', 'běh', 8, true, 'QR']]
  .forEach((r, i) => U.getRange(2 + i, 1, 1, 7).setValues([r]));

const komu = run('komuPripomenoutKm_(206)');
assert(komu.map(x => x.id).join() === 'M001,M002', 'jen zapsaní s odhadem km a platným e-mailem, bez duplicit');

let t = run('textPripominky_({jmeno:"Jana Zkušební", km:8, aktivita:"běh"}, 206)');
assert(/Kolik jsi dnes uběhla\?/.test(t.predmet) && /Ahoj Jano/.test(t.text) && /odhad 8 km/.test(t.text), 'text pro ženu, běh, oslovení');
t = run('textPripominky_({jmeno:"Petr Pokusný", km:10, aktivita:"NW"}, 206)');
assert(/ušel\?/.test(t.predmet) && /ses zapsal /.test(t.text), 'text pro muže, NW');
assert(/behyludgery\/zapis\//.test(t.html) && !/example\.org/.test(t.html), 'odkaz na zápis, žádný cizí e-mail v textu');

const cas = c => 'casZParametru_({cas:"' + c + '"})';
assert(/není výběh/.test(run('pripomenoutKm_(' + cas('2026-12-10T20:10') + ')')), 've čtvrtek nic');
let r = run('pripomenoutKm_(' + cas('2026-12-09T20:10') + ')');
assert(/odesláno 2/.test(r) && maily.length === 2, 've středu odejdou 2 e-maily: ' + r);
assert(maily[0][0] === 'jana@example.org' && maily[0][3].replyTo === 'admin@example.org' && maily[0][3].htmlBody, 'adresát, odpověď adminovi, HTML');
assert(/už odešla/.test(run('pripomenoutKm_(' + cas('2026-12-09T20:30') + ')')) && maily.length === 2, 'podruhé se neposílá');
nastav('pripominka_zapnuta', 'ne'); props.delete('pripominka_206');
assert(/vypnuté/.test(run('pripomenoutKm_(' + cas('2026-12-09T20:10') + ')')) && maily.length === 2, 'vypnuto v Nastavení → nic');
