import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseArminonStabilization2022} from '../scripts/scrapers/arminon-stabilization-2022';

const text=`2022-03428 AYUNTAMIENTO DE ARMIÑÓN
El proceso de la convocatoria excepcional de estabilización de empleo temporal de larga duración
se articulará en base al sistema de concurso
Deberán presentarse en el plazo de veinte (20) días hábiles
Se convocan 1 PLAZA de la subescala administrativo
PL: 1 31/12/2022
se exige la titulación de Bachillerato, técnico o equivalente
Se convocan 1 plaza de la subescala subalterno
PL1 - Sin preceptividad
se exige la titulación de certificado de escolaridad o equivalente`;
const sha='f572257afe42b24602348b297a84f9b9f90ea68de0781e6ef803d2fb93409743';

test('Armiñón historical calls preserve separate language requirements and closed scope',()=>{
  const calls=parseArminonStabilization2022(text,sha,'2026-12-19T00:00:00Z');
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.group),['C1','AP']);
  assert.deepEqual(calls.map(call=>call.language),[{name:'euskera',level:'A2'},null]);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['bachiller','fp-medio'],[]]);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');
    assert.equal(call.deadline,null);
    assert.deepEqual(call.topics,[]);
    assert.equal(call.documents[0].url,BASES);
  }
});

test('Armiñón scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseArminonStabilization2022(text,'0'.repeat(64),'2026-12-19T00:00:00Z'));
  assert.throws(()=>parseArminonStabilization2022(text.replace('AYUNTAMIENTO DE ARMIÑÓN','OTRO'),sha,'2026-12-19T00:00:00Z'));
});
