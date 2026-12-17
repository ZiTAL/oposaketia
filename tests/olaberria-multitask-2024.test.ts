import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseOlaberriaMultitask2024} from '../scripts/scrapers/olaberria-multitask-2024';

const bases='AYUNTAMIENTO DE OLABERRIA GAO-I-2024-00270 una plaza de Oficial de Cometidos Múltiples Carácter: Funcionario. Grupo: C 2. Perfil lingüístico: 2, con fecha de preceptividad 01-01-2022. permiso de conducción B en vigor TEMARIO GENERAL TEMARIO ESPECÍFICO Tema 16. El municipio de Olaberria.';
const boe='BOE-A-2024-1739 Ayuntamiento de Olaberria Una plaza de Oficial de Cometidos Múltiples veinte días hábiles';
const basesHash='ed2680d7efd917b6bd4cb5bfc4e3e1a77f58ec32425206fd1efdcd5ddd2669d4';
const boeHash='6e8914aa4c8784b8fc123d5cd7a52d7c76837729e482b0432947dba1ee48496a';
const now='2026-12-17T00:00:00Z';

test('Olaberria records only the verified closed 2024 call',()=>{
  const call=parseOlaberriaMultitask2024(bases,basesHash,boe,boeHash,now);
  assert.equal(call.organization,'Ayuntamiento de Olaberria');
  assert.equal(call.places,1);assert.equal(call.group,'C2');
  assert.equal(call.deadline,null);assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
});

test('Olaberria rejects changed or unrelated official documents',()=>{
  assert.throws(()=>parseOlaberriaMultitask2024(bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseOlaberriaMultitask2024(bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseOlaberriaMultitask2024(bases.replace('Funcionario','Laboral'),basesHash,boe,boeHash,now));
  assert.throws(()=>parseOlaberriaMultitask2024(bases,basesHash,boe.replace('Olaberria','Lazkao'),boeHash,now));
});
