import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAlegiaServices2024} from '../scripts/scrapers/alegia-services-2024';

const html=`<body>Ayuntamiento de Alegia Operario Polivalente de Servicios 22/10/2024 - 19/11/2024 <a href="${BASES}">BASES</a></body>`;
const bases='GAO-I-2024-07048 AYUNTAMIENTO DE ALEGIA una plaza de Operario Polivalente de Servicios Perfil lingüístico exigido: 2, preceptivo Carnet de conducir B y A1 TEMARIO GENERAL TEMARIO ESPECÍFICO';
const sha='f3d41fcc6b7550a5034997b0dd7d19576b2304dea232b02497b96de49f3b3217';

test('Alegia historical call uses its linked official bases',()=>{
  const call=parseAlegiaServices2024(html,bases,sha,'2026-12-16T00:00:00Z');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2024-11-19');
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,sha);
});

test('Alegia call refuses changed or unlinked bases',()=>{
  assert.throws(()=>parseAlegiaServices2024(html,bases,'0'.repeat(64),'2026-12-16T00:00:00Z'));
  assert.throws(()=>parseAlegiaServices2024(html.replace(BASES,'/other.pdf'),bases,sha,'2026-12-16T00:00:00Z'));
});
