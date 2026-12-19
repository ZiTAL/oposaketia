import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseElvillarStabilization2022} from '../scripts/scrapers/elvillar-stabilization-2022';

const bases=`AYUNTAMIENTO DE ELVILLAR 2022-03403
Se convoca 1 plaza deAlguacil Municipal
Se convocan 1 plaza de Limpiador/a municipal
Nivel: 15; Titulación: Graduado en Educación Secundaria Obligatoria, o equivalente; Perfil lingüístico: 2; Fecha preceptividad: Sin fecha
Titulación: Graduado en Educación Secundaria Obligatoria, o equivalente; Perfil lingüístico:1; Fecha preceptividad: Sin fecha`;
const boe=`<html><body>BOE-A-2023-7994 Una plaza de Alguacil Municipal Una plaza de Limpiador/a Municipal veinte días hábiles</body></html>`;
const sha='c27e6fce4c2153743e7b0d7c3f3168bf0643d76b3561b65e9468ac3b21def80f';
const now='2026-12-20T00:00:00Z';

test('Elvillar imports only the two documented closed stabilization posts',()=>{
  const calls=parseElvillarStabilization2022(bases,sha,boe,now);
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.ok(calls.every(call=>call.organization==='Ayuntamiento de Elvillar' && call.status==='Cerrada' && call.deadline===null));
  assert.ok(calls.every(call=>call.language===null && call.acceptedQualifications?.includes('eso') && call.topics.length===0));
  assert.ok(calls.every(call=>call.documents[0].url===BASES && call.documents[1].url===BOE));
});

test('Elvillar rejects changed or unrelated evidence',()=>{
  assert.throws(()=>parseElvillarStabilization2022(bases,'0'.repeat(64),boe,now));
  assert.throws(()=>parseElvillarStabilization2022(bases.replace('AYUNTAMIENTO DE ELVILLAR','OTRO'),sha,boe,now));
  assert.throws(()=>parseElvillarStabilization2022(bases,sha,boe.replace('Limpiador/a Municipal','Otro puesto'),now));
});
