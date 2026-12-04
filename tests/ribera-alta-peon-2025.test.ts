import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseRiberaAltaPeon2025} from '../scripts/scrapers/ribera-alta-peon-2025';

const text=`AYUNTAMIENTO DE RIBERA ALTA 2025-01538
bases que regirán la creación de una bolsa de trabajo temporal de peón
El sistema de selección será mediante concurso
Estar en posesión del certificado de escolaridad
Tener en vigor el permiso de conducción B
P. L 1 no preceptivo
El plazo de presentación será de diez días hábiles`;
const sha='92cb267b58cfe321ad67980e1335f90c1d5021d18c91063218a30a6cb9bed21c';

test('Ribera Alta preserves the verified work pool without invented places, syllabus or deadline',()=>{
  const call=parseRiberaAltaPeon2025(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.doesNotMatch(call.requirements.join(' '),/PL1|B1/);
});

test('Ribera Alta rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseRiberaAltaPeon2025(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseRiberaAltaPeon2025(text.replace('AYUNTAMIENTO DE RIBERA ALTA','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
