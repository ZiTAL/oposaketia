import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAmurrioSports2025,INDEX,DETAIL,BASES} from '../scripts/scrapers/amurrio-sports-2025';

const index=`<main><a href="${DETAIL}">Una técnico o técnica de deportes</a><a href="${BASES}">BOTHA 2025</a></main>`;
const detail='<main>Resultados definitivos del segundo ejercicio del proceso selectivo para la provisión de una plaza de técnico/-a de Deportes</main>';
const bases=`AYUNTAMIENTO DE AMURRIO 2025-02623
UNA PLAZA DE TÉCNICO/A DE DEPORTES
Una de técnica/o de Deportes con perfil lingüístico 3 de carácter preceptivo
Titulación: titulación universitaria de grado o equivalente.
Permiso de conducir B.
TEMARIO DE TÉCNICO/A DEPORTES`;

test('Amurrio imports only the documented sports vacancy as closed',()=>{
  const call=parseAmurrioSports2025(index,detail,bases,'a'.repeat(64),'2026-12-03T19:00:00.000Z');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['grado']);
  assert.equal(call.languageStatus,'unknown');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,'a'.repeat(64));
  assert.throws(()=>parseAmurrioSports2025(index.replace(DETAIL,'https://evil.example/call'),detail,bases,'a'.repeat(64),'2026-12-03'));
  assert.throws(()=>parseAmurrioSports2025(index,detail,bases.replace('Permiso de conducir B.',''),'a'.repeat(64),'2026-12-03'));
  assert.throws(()=>parseAmurrioSports2025(index,detail.replace('Resultados definitivos','Resultados provisionales'),bases,'a'.repeat(64),'2026-12-03'));
  assert.equal(new URL(INDEX).origin,new URL(BASES).origin);
});
