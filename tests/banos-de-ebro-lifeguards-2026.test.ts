import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBanosDeEbroLifeguards2026} from '../scripts/scrapers/banos-de-ebro-lifeguards-2026';

const text=`viernes, 15 de mayo de 2026 • Núm. 55
AYUNTAMIENTO DE BAÑOS DE EBRO
se ha omitido, por error, la publicación de las bases
BOLSA DE TRABAJO PARA CONTRATACIONES
Título de Graduado en Educación Secundaria Obligatoria
Socorrismo en instalaciones acuáticas (AFDP0109)
No se exige perfil de euskara
Concurso de méritos
plazo de 10 días hábiles`;
const sha='67bd4bbbd81e7e01b286486878306aa9513b11d1b95bd5f15436f0b88713bb77';

test('Baños de Ebro pool preserves qualifications and does not invent a deadline or fixed places',()=>{
  const call=parseBanosDeEbroLifeguards2026(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Baños de Ebro');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.topics,[]);
  assert.doesNotMatch(call.requirements.join(' '),/euskera/i);
  assert.equal(call.documents[0].url,BASES);
});

test('Baños de Ebro source rejects altered and unrelated bases',()=>{
  assert.throws(()=>parseBanosDeEbroLifeguards2026(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseBanosDeEbroLifeguards2026(text.replace('AYUNTAMIENTO DE BAÑOS DE EBRO','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
