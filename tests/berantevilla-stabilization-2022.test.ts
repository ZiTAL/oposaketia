import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseBerantevillaStabilization2022} from '../scripts/scrapers/berantevilla-stabilization-2022';

const text=`lunes, 19 de diciembre de 2022
AYUNTAMIENTO DE BERANTEVILLA
Aprobar la convocatoria del proceso de selección y las bases específicas
materia presupuestaria, tributaria y de contabilidad pública
por la tarde en la Biblioteca
titulación de E.S.O y/o F.P Básica, o equivalente
plazo de veinte (20) días hábiles
Del presente proceso selectivo no se creará bolsa de empleo`;
const sha='a54347b5e9d0e66a0fafe501f260493488469e49c7ed9b2dc9f399631297172a';

test('Berantevilla keeps the two historical posts distinct and the deadline unknown',()=>{
  const calls=parseBerantevillaStabilization2022(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.ok(calls.every(call=>call.deadline===null && call.status==='Cerrada'));
  assert.ok(calls.every(call=>call.topics.length===0 && call.documents[0].url===BASES));
  assert.match(calls[0].description,/31\/12\/2024/);
  assert.match(calls[1].description,/sin fecha de preceptividad/);
});

test('Berantevilla rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseBerantevillaStabilization2022(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseBerantevillaStabilization2022(text.replace('AYUNTAMIENTO DE BERANTEVILLA','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
