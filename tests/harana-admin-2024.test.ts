import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseHaranaAdmin2024} from '../scripts/scrapers/harana-admin-2024';

const bases=`2022-03494 AYUNTAMIENTO DE VALLE DE ARANA
Se convoca 1 plaza de la subescala Administrativo/a
Título de Bachiller o Técnico (grupo C1)
Perfil lingüístico 2 con fecha de preceptividad 4 de agosto de 2018
ANEXO I. TEMARIO`;
const boe='<html><body>BOE-A-2024-16058 Una plaza de Administrativo de la plantilla de personal laboral fijo, a cubrir por el sistema de concurso-oposición. El plazo será de veinte días hábiles. Bases rectificadas en número 23, de 24 de febrero de 2023.</body></html>';
const sha='028204eb8f39c3168bc93061afd7760714ef0c6584f4596086c982180c0e14d6';

test('Harana historical call keeps the verified place and relative deadline',()=>{
  const call=parseHaranaAdmin2024(bases,sha,boe,'2026-12-07T00:00:00Z');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
});

test('Harana parser rejects changed bases and missing correction notice',()=>{
  assert.throws(()=>parseHaranaAdmin2024(bases,'0'.repeat(64),boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseHaranaAdmin2024(bases,sha,boe.replace('número 23, de 24 de febrero de 2023',''),'2026-12-07T00:00:00Z'));
});
