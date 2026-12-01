import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EULATE_BASES,parseEulateStabilization2022} from '../scripts/scrapers/eulate-stabilization-2022';

const page=`<h1>Procesos de Estabilización</h1><a href="${EULATE_BASES}">Resolución convocatoria concurso de méritos</a>`;
const pdf=`Ayuntamiento de Eulate, concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente.
Graduado escolar, Ninguno Euskera 2 D Funcionario 100 profesional Servicios GENERALES.
Bachiller Ninguno Euskera 3 administra D Funcionario 100 GENERALES FP2 o tivo equivalente.`;
const sha256='f7e7451b0bf98db5f1d2f70bbb1cf0636c01035de0226890d684e2bc39c0133e';

test('Eulate records two distinct closed municipal vacancies and treats Basque as merit',()=>{
  const calls=parseEulateStabilization2022(page,pdf,sha256,'2026-12-01T00:00:00Z');
  assert.equal(calls.length,2);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.deadline),[null,null]);
  assert.deepEqual(calls.map(call=>call.languageStatus),['unknown','unknown']);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['eso','fp-medio'],['bachiller','fp-superior']]);
  assert.deepEqual(calls.map(call=>call.topics),[[],[]]);
  assert.throws(()=>parseEulateStabilization2022(page,pdf,'0'.repeat(64),'2026-12-01T00:00:00Z'));
  assert.throws(()=>parseEulateStabilization2022(page.replace('www.eulate.es','example.org'),pdf,sha256,'2026-12-01T00:00:00Z'));
});
