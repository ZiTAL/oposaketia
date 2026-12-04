import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseLanciegoStabilization2022} from '../scripts/scrapers/lanciego-stabilization-2022';

const text=`AYUNTAMIENTO DE LANCIEGO 2022-03405
Se convoca 1 plazade Encargado/a de agencia
Perfil lingüístico 2; fecha de preceptividad 30/01/2015
Se convoca 1 plazade la Operario de servicios
Perfil lingüístico 1 (sin fecha)
Graduado en educación secundaria obligatoria o equivalente
Deberán presentarse en el plazo de veinte (20)
publicación del extracto de la convocatoria en
el Boletín Oficial del Estado`;
const sha='c49a1a4fd6e48902386996c8204ce821e94ffec575325a03722c3fc50a95cd39';
const now='2026-12-04T00:00:00Z';

test('Lanciego keeps the two historical posts and their language requirements distinct',()=>{
  const calls=parseLanciegoStabilization2022(text,sha,now);
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.group),['C2','E']);
  assert.deepEqual(calls.map(call=>call.language),[{name:'euskera',level:'B2'},null]);
  assert.ok(calls.every(call=>call.deadline===null && call.status==='Cerrada'));
  assert.ok(calls.every(call=>call.topics.length===0 && call.documents[0].url===BASES));
});

test('Lanciego rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseLanciegoStabilization2022(text,'0'.repeat(64),now));
  assert.throws(()=>parseLanciegoStabilization2022(text.replace('AYUNTAMIENTO DE LANCIEGO','OTRO'),sha,now));
});
