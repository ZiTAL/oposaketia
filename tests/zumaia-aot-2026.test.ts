import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseZumaiaAot2026,scrapeZumaiaAot2026} from '../scripts/scrapers/zumaia-aot-2026';
import {OfficialClient} from '../scripts/scrapers/http';

const index=`<table><tr><td>2026ILAB0004</td><td><a href="${PAGE}">AOT</a></td><td>2026/11/19</td><td>2026/11/27 23:55</td></tr></table>`;
const page=`<h1>AOT</h1><p>2026ILAB0004</p><p>2026/11/27 23:55</p><a href="${BASES}">Oinarriak</a>`;
const bases='Técnico/a Superior de Administración General del Ayuntamiento de Zumaia Grupo de clasificación: A1 Licenciatura en Derecho Ciencias Políticas, Económicas o Empresariales Perfil Lingüístico 4 de euskera se aplicará a dicho puesto el perfil lingüístico C1';
const digest='c146ec4a03fe4f8dfdb70a36ebb2d4d6e54899f4a5139d1032c862ede9ef458c';
const now='2026-12-17T19:05:59Z';

test('Zumaia imports only the closed temporary AOT process with municipal bases',()=>{
  const call=parseZumaiaAot2026(index,page,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Zumaia');
  assert.equal(call.places,1);
  assert.equal(call.group,'A1');
  assert.equal(call.deadline,'2026-11-27');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
  assert.deepEqual(call.topics,[]);
  assert.match(call.requirements.join(' '),/C1 sólo si ninguna candidatura acredita C2/);
});

test('Zumaia rejects changed links, deadline, and bases',()=>{
  const parse=(i=index,p=page,b=bases,h=digest)=>parseZumaiaAot2026(i,p,b,h,now);
  assert.throws(()=>parse(index.replace(PAGE,'https://example.org/other')));
  assert.throws(()=>parse(index,page.replace(BASES,'https://example.org/other')));
  assert.throws(()=>parse(index.replace('2026/11/27','2026/11/28')));
  assert.throws(()=>parse(index,page,bases,'0'.repeat(64)));
  assert.throws(()=>parse(index,page,bases.replace('Grupo de clasificación: A1','Grupo de clasificación: A2')));
});

test('Zumaia live official source still matches pinned public evidence', {skip:!process.env.LIVE_OFFICIAL_TEST}, async()=>{
  const client=new OfficialClient('/tmp/oposaketia-zumaia-aot-test-cache');
  try {
    const calls=await scrapeZumaiaAot2026(client,now);
    assert.equal(calls.length,1);
    assert.equal(calls[0].deadline,'2026-11-27');
  } finally {await client.close();}
});
