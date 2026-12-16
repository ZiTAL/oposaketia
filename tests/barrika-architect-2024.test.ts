import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBarrikaArchitect2024} from '../scripts/scrapers/barrika-architect-2024';

const html=`<body>Ayuntamiento de Barrika Una plaza de Arquitecto/a Técnico/a a jornada parcial del 67% 02/12/2024 - 31/12/2024 Perfil lingüístico 3 preceptivo <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2024a226-(II-6398) Ayuntamiento de Barrika Denominación del puesto Arquitecto Técnico Se convoca 1 plaza de la subescala técnica la titulación de Arquitecto Técnico El sistema de selección será el de concurso';
const sha='248ded1c29d94cd2b18078cbbf46b3912b256fbe9018c2f6227d3a3ea81d1391';

test('Barrika historical call uses IVAP dates and official bases',()=>{
  const call=parseBarrikaArchitect2024(html,bases,sha,'2026-12-16T00:00:00Z');
  assert.equal(call.deadline,'2024-12-31');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.syllabusUrl,null);
});

test('Barrika source refuses unlinked or changed bases',()=>{
  assert.throws(()=>parseBarrikaArchitect2024(html.replace(BASES,'/unrelated'),bases,sha,'2026-12-16T00:00:00Z'));
  assert.throws(()=>parseBarrikaArchitect2024(html,bases,'0'.repeat(64),'2026-12-16T00:00:00Z'));
});
