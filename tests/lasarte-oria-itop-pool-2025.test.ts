import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,INDEX,PAGE,parseLasarteOriaItopPool2025,scrapeLasarteOriaItopPool2025} from '../scripts/scrapers/lasarte-oria-itop-pool-2025';
import {OfficialClient} from '../scripts/scrapers/http';

const index=`<a href="${PAGE}">Herri Lanetako Ingenieri Teknikoak (A2) lanpoltsa berria sortzeko prozesua</a>`;
const page=`<h1>Herri Lanetako Ingenieri Teknikoak (A2) lanpoltsa</h1><p>2025·10·20</p><p>Urriaren 20tik 24ra</p><a href="${BASES}">Oinarriak</a>`;
const bases='2025IP440050 bolsa de trabajo de Ingenieros/as Técnicos/as de Obras Públicas Ingeniero/a Técnico/a de Obras Públicas o de Grado Perfil Lingüístico 3º 24 de octubre de 2025';
const digest='8399fb2bfdc9106d0ebee05964672a83abfaacebbdd9c505e57dff755be73be6';
const now='2026-12-17T19:22:05Z';

test('Lasarte-Oria imports only the closed ITOP work pool with official bases',()=>{
  const call=parseLasarteOriaItopPool2025(index,page,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Lasarte-Oria');
  assert.equal(call.group,'A2');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2025-10-24');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
  assert.deepEqual(call.topics,[]);
});

test('Lasarte-Oria rejects changed source links and bases',()=>{
  const parse=(i=index,p=page,b=bases,h=digest)=>parseLasarteOriaItopPool2025(i,p,b,h,now);
  assert.throws(()=>parse(index.replace(PAGE,'https://example.org/other')));
  assert.throws(()=>parse(index,page.replace(BASES,'https://example.org/other')));
  assert.throws(()=>parse(index,page.replace('Urriaren 20tik 24ra','Urriaren 20tik 25era')));
  assert.throws(()=>parse(index,page,bases,'0'.repeat(64)));
  assert.throws(()=>parse(index,page,bases.replace('Perfil Lingüístico 3º','Perfil Lingüístico 2º')));
});

test('Lasarte-Oria live official source still matches pinned public evidence',{skip:!process.env.LIVE_OFFICIAL_TEST},async()=>{
  const client=new OfficialClient('/tmp/oposaketia-lasarte-oria-itop-test-cache');
  try {
    const calls=await scrapeLasarteOriaItopPool2025(client,now);
    assert.equal(calls.length,1);
    assert.equal(calls[0].deadline,'2025-10-24');
  } finally {await client.close();}
});
