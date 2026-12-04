import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,parseSorladaSharedAdmin2025} from '../scripts/scrapers/sorlada-shared-admin-2025';

const fixture=readFileSync(new URL('./fixtures/sorlada-shared-admin-2025.html',import.meta.url),'utf8');

test('BON bases keep Lana as employer and Sorlada as a shared destination',()=>{
  const call=parseSorladaSharedAdmin2025(fixture,'2026-12-04T00:00:00Z');
  assert.match(call.organization,/Ayuntamiento del Valle de Lana/);
  assert.match(call.location,/Sorlada/);
  assert.equal(call.places,1);assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.topics.length,14);
  assert.equal(call.documents[0].url,BASES);
  assert.match(call.educationText??'',/Graduado Escolar/);
});

test('BON parser fails closed when the shared municipality or syllabus changes',()=>{
  assert.throws(()=>parseSorladaSharedAdmin2025(fixture.replace('Mues y Sorlada','Mues y OTRO'),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseSorladaSharedAdmin2025(fixture.replace('Tema 14.','Tema 15.'),'2026-12-04T00:00:00Z'));
});
