import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,parseAllinAdmin2023} from '../scripts/scrapers/allin-admin-2023';

const fixture=readFileSync(new URL('./fixtures/allin-admin-2023.html',import.meta.url),'utf8');
const now='2026-12-20T00:00:00Z';

test('Allín BON call preserves the historical status, qualification and 14 topics',()=>{
  const call=parseAllinAdmin2023(fixture,now);
  assert.equal(call.organization,'Ayuntamiento de Allín');
  assert.equal(call.places,1);
  assert.equal(call.group,'C');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,14);
  assert.equal(call.documents[0].url,BASES);
});

test('Allín parser rejects a changed issuer or syllabus',()=>{
  assert.throws(()=>parseAllinAdmin2023(fixture.replace('>ALLÍN<','>ALLO<'),now));
  assert.throws(()=>parseAllinAdmin2023(fixture.replace('14.–Manejo de navegadores','14.–Otra materia'),now));
});
