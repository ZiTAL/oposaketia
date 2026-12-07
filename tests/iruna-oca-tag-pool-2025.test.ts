import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseIrunaOcaTagPool2025} from '../scripts/scrapers/iruna-oca-tag-pool-2025';

const notice='AYUNTAMIENTO DE IRUÑA DE OCA Convocatoria creación bolsa de empleo El plazo de presentación de instancias es de diez días hábiles 2025-02972';
const bases='resolución de Alcaldía nº 724/25 BOLSA DE EMPLEO, CON CARÁCTER TEMPORAL Grupo: A1 P.L 3- C1-Preceptividad 14 de julio de 2025 Ciencias Actuariales y Financieras Grado en Relaciones Laborales y Recursos Humanos El sistema de selección será mediante concurso.';
const noticeHash='4508fbcec4edb313fd7efbc2a75e16f0c928c0418b8c59b0b57be12d84e17293';
const basesHash='16be9222d473672b36fbc9705f1bc1f6ccb55719815e51934e4f53c414a9183f';

test('Iruña de Oca historical TAG pool retains official conditions without an invented deadline or syllabus',()=>{
  const call=parseIrunaOcaTagPool2025(notice,noticeHash,bases,basesHash,'2026-12-07T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Iruña de Oca');
  assert.equal(call.places,1);assert.equal(call.group,'A1');
  assert.equal(call.language?.level,'C1');assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Iruña de Oca parser rejects changed or unrelated PDFs',()=>{
  assert.throws(()=>parseIrunaOcaTagPool2025(notice,'0'.repeat(64),bases,basesHash,'2026-12-07T00:00:00.000Z'));
  assert.throws(()=>parseIrunaOcaTagPool2025(notice,noticeHash,bases.replace('Grupo: A1','Grupo: C1'),basesHash,'2026-12-07T00:00:00.000Z'));
});
