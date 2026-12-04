import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseKripanOperario2022} from '../scripts/scrapers/kripan-operario-2022';

const text=`AYUNTAMIENTO DE KRIPAN 2022-03342
Operario/a de servicios múltiples
Título de graduado en Educación Secundaria Obligatoria
Perfil lingüístico 1 Sin fecha de preceptividad
Dedicación 85,71%
sistema de concurso de méritos`;
const sha='d6df1aac60dcfd1f5be2cbb7a804c07e40b0e43648be5e18cbc98af34c8f3dd1';

test('Kripan imports only the verified operario vacancy with no invented syllabus or absolute deadline',()=>{
  const call=parseKripanOperario2022(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);
  assert.doesNotMatch(call.requirements.join(' '),/PL1/);
});

test('Kripan rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseKripanOperario2022(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseKripanOperario2022(text.replace('AYUNTAMIENTO DE KRIPAN','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
