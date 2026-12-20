import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES_LINK,NOTICE,parseBerriozarMonitor2026,scrapeBerriozarMonitor2026} from '../scripts/scrapers/berriozar-monitor-2026';
import {OfficialClient} from '../scripts/scrapers/http';

const notice=`<h1>MONITORADO DE TIEMPO LIBRE con destino a la empresa pública USALANDA</h1><p>El plazo será del 1 al 5 de junio</p><a href="${BASES_LINK}">Bases de la convocatoria de castellano</a><a>Resultados definitivos del proceso selectivo (castellano)</a>`;
const bases='MONITORADO DE TIEMPO LIBRE EN CASTELLANO USALANDA GESTIÓN PÚBLICA, S.L. título de monitora de tiempo libre o equivalente desde el 1 de junio hasta el 5 de junio de 2026 ANEXO 3 - 3 ERANSKINA TEMARIO';
const digest='eb5d42d5a2e4176420c16a45608ab68b7b28949b767f027284c7b2866a1709f4';
const now='2026-12-20T00:00:00Z';

test('Berriozar imports only the closed Spanish monitor list with pinned bases',()=>{
  const call=parseBerriozarMonitor2026(notice,bases,digest,now);
  assert.equal(call.organization,'Usalanda Gestión Pública, S.L.');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2026-06-05');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.sourceUrl,NOTICE);
  assert.equal(call.documents[0].sha256,digest);
});

test('Berriozar rejects a changed municipal link, deadline or bases',()=>{
  const parse=(n=notice,b=bases,h=digest)=>parseBerriozarMonitor2026(n,b,h,now);
  assert.throws(()=>parse(notice.replace(BASES_LINK,'https://example.org/other')));
  assert.throws(()=>parse(notice.replace('1 al 5 de junio','1 al 6 de junio')));
  assert.throws(()=>parse(notice,bases.replace('5 de junio de 2026','6 de junio de 2026')));
  assert.throws(()=>parse(notice,bases,'0'.repeat(64)));
});

test('Berriozar live official notice and PDF still match the pinned evidence',{skip:!process.env.LIVE_OFFICIAL_TEST},async()=>{
  const client=new OfficialClient('/tmp/oposaketia-berriozar-monitor-test-cache');
  try {const calls=await scrapeBerriozarMonitor2026(client,now);assert.equal(calls.length,1);}
  finally {await client.close();}
});
