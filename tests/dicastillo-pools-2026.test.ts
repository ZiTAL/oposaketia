import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTICES,parseDicastilloPools2026} from '../scripts/scrapers/dicastillo-pools-2026';

const now='2026-12-20T00:00:00.000Z';
const html=`<article><h1>Piscinas Dicastillo 2026</h1><p>El Ayuntamiento de Dicastillo va a proceder a la contratación temporal de personal para las Piscinas municipales durante la temporada estival 2026 (desde 05 de junio a 6 de Septiembre)</p>${NOTICES.map(notice=>`<a href="${notice.url.replace('https:','http:')}">${notice.label}</a>`).join('')}</article>`;
const digests=NOTICES.map(notice=>notice.sha256);

test('Dicastillo: three signed pool notices produce only historical calls',()=>{
  const calls=parseDicastilloPools2026(html,digests,now);
  assert.deepEqual(calls.map(call=>call.places),[1,2,2]);
  assert.deepEqual(calls.map(call=>call.deadline),[null,null,null]);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.organization==='Ayuntamiento de Dicastillo'));
  assert.ok(calls.every(call=>call.topics.length===0&&call.acceptedQualifications.length===0));
  assert.deepEqual(calls.map(call=>call.documents[0].sha256),digests);
  assert.throws(()=>parseDicastilloPools2026(html,digests.map((digest,index)=>index===1?'0'.repeat(64):digest),now));
  assert.throws(()=>parseDicastilloPools2026(html.replace(NOTICES[0].url.replace('https:','http:'),'https://other.example/bando.pdf'),digests,now));
  assert.throws(()=>parseDicastilloPools2026(html.replace('Piscinas Dicastillo 2026','Piscinas 2027'),digests,now));
});
