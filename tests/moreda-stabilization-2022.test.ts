import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseMoredaStabilization2022} from '../scripts/scrapers/moreda-stabilization-2022';

const bases=`AYUNTAMIENTO DE MOREDA DE ÁLAVA 2022-03538
Número de plazas a jornada parcial: 1
Número de plazas a jornada completa: 1
FP1, graduación en educación secundaria o título equivalente
Certificado de escolaridad, grupo E / agrupaciones profesionales
Perfil lingüístico y fecha de preceptividad: 1, fecha preceptividad 31 de diciembre de 2017
Perfil lingüístico y fecha de preceptividad: 1, sin fecha de preceptividad
no se formará una bolsa de trabajo`;
const boe=`<html><body>BOE-A-2024-17157
Un puesto de Auxiliar administrativo
Un puesto de Operario/a de limpieza
Un puesto de Operario/a de servicios
veinte días hábiles</body></html>`;
const hash='ebc23b2d3333d57a7aec72a79f3901241ad28fb43c26f5b3ecad3bab319f9d99';

test('Moreda keeps the three historical posts and their access conditions distinct',()=>{
  const calls=parseMoredaStabilization2022(bases,hash,boe,'2026-12-07T00:00:00Z');
  assert.equal(calls.length,3);
  assert.equal(new Set(calls.map(call=>call.id)).size,3);
  assert.deepEqual(calls.map(call=>call.group),['C2','E','E']);
  assert.deepEqual(calls.map(call=>call.places),[1,1,1]);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['eso','fp-medio'],[],[]]);
  assert.deepEqual(calls.map(call=>call.language),[{name:'euskera',level:'B1'},null,null]);
  assert.ok(calls.every(call=>call.status==='Cerrada' && call.deadline===null && call.topics.length===0));
  assert.ok(calls.every(call=>call.documents[0].url===BASES && call.documents[1].url===BOE));
  assert.ok(calls.slice(1).every(call=>call.requirements.length===1));
});

test('Moreda rejects a changed document or unrelated BOE extract',()=>{
  assert.throws(()=>parseMoredaStabilization2022(bases,'0'.repeat(64),boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseMoredaStabilization2022(bases,hash,boe.replace('Operario/a de servicios','Otro puesto'),'2026-12-07T00:00:00Z'));
});
