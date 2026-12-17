import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseZumarragaUrbanism2024} from '../scripts/scrapers/zumarraga-urbanism-2024';

const bases='AYUNTAMIENTO DE ZUMARRAGA GAO-I-2024-08442 DECRETO 1101/2024 1 PLAZA DE TÉCNICO/A DE ADMINISTRACIÓN GENERAL 1 PLAZA DE ARQUITECTO/A';
const boe='Ayuntamiento de Zumarraga Una plaza de Técnico/a de Administración General Una plaza de Arquitecto/a veinte días hábiles';
const basesHash='0ed7919d1a04928013b23112f9acbab3aaaadfdf8b4bd0ff0c62f9e0830c462c';
const boeHash='fa19540e09c4a23f908c4d6e392bd8e683a47d0e566cb314a2dfae041c3e7cb0';
const now='2026-12-17T00:00:00Z';

test('Zumarraga imports only two closed and documented urbanism calls',()=>{
  const calls=parseZumarragaUrbanism2024(bases,basesHash,boe,boeHash,now);
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[1,1]);
  assert.deepEqual(calls.map(call=>call.status),['Cerrada','Cerrada']);
  assert.deepEqual(calls.map(call=>call.deadline),[null,null]);
  assert.deepEqual(calls.map(call=>call.syllabusUrl),[BASES,BASES]);
  assert.deepEqual(calls.map(call=>call.documents.map(document=>document.url)),[[BASES,BOE],[BASES,BOE]]);
  assert.notEqual(calls[0].id,calls[1].id);
});

test('Zumarraga rejects changed or unrelated official documents',()=>{
  assert.throws(()=>parseZumarragaUrbanism2024(bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseZumarragaUrbanism2024(bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseZumarragaUrbanism2024(bases.replace('ARQUITECTO/A','INGENIERO/A'),basesHash,boe,boeHash,now));
  assert.throws(()=>parseZumarragaUrbanism2024(bases,basesHash,boe.replace('Zumarraga','Urretxu'),boeHash,now));
});
