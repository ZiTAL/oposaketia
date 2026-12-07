import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseNavaridasStabilization2022} from '../scripts/scrapers/navaridas-stabilization-2022';

const bases=`AYUNTAMIENTO DE NAVARIDAS 2022-03400
Perfil lingüístico 2 (fecha preceptividad: 1 de mayo de 2016)
Graduado escolar, FP primer grado o equivalente
Operario de servicios múltiples
Perfil lingüístico 1, sin fecha de preceptividad
certificado de escolaridad o equivalente`;
const boe='<html><body>BOE-A-2023-7990 Una plaza de Auxiliar administrativo Una plaza de Oficial de segunda veinte días hábiles</body></html>';
const sha256='a5eed7b4115a8433c6af0f8730b421d0ed7cd6465e5ee67ce92f6d76977e0b7e';

test('Navaridas keeps the two historical posts and their access conditions distinct',()=>{
  const calls=parseNavaridasStabilization2022(bases,sha256,boe,'2026-12-07T00:00:00Z');
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.group),['C2','E']);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.language),[{name:'euskera',level:'B2'},null]);
  assert.deepEqual(calls.map(call=>call.requirements.length),[2,1]);
  assert.ok(calls.every(call=>call.status==='Cerrada' && call.deadline===null && call.topics.length===0));
  assert.ok(calls.every(call=>call.documents[0].url===BASES && call.documents[1].url===BOE));
});

test('Navaridas rejects altered bases or an unrelated BOE extract',()=>{
  assert.throws(()=>parseNavaridasStabilization2022(bases,'0'.repeat(64),boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseNavaridasStabilization2022(bases,sha256,boe.replace('Oficial de segunda','Otro puesto'),'2026-12-07T00:00:00Z'));
});
