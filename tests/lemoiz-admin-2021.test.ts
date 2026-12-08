import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseLemoizAdmin2021} from '../scripts/scrapers/lemoiz-admin-2021';

const html=`<body>Ayuntamiento de Lemoiz Administrativo/a 12/03/2021 - 14/04/2021 <a href="${BASES}">BASES</a></body>`;
const text='BOB-2021a040-(II-601) Ayuntamiento de Lemoiz una (1) plaza de administrativo/a concurso-oposición, turno libre título de Bachiller o técnico perfil lingüístico 2 de euskera ANEXO III TEMARIO';
const sha256='5d7ee52f0923a0052f27a2c4ac26040c97d18d86517e1cb4115078316b85f12c';

test('Lemoiz administrative call uses the official historical deadline and bases',()=>{
  const call=parseLemoizAdmin2021(html,text,sha256,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2021-04-14');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.equal(call.documents[0].sha256,sha256);
});

test('Lemoiz scraper rejects a missing official link or changed bases',()=>{
  assert.throws(()=>parseLemoizAdmin2021(html.replace(BASES,'/other'),text,sha256,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseLemoizAdmin2021(html,text,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
