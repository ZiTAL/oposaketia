import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,parseTorresDelRioAdmin2022} from '../scripts/scrapers/torres-del-rio-admin-2022';

const fixture=readFileSync(new URL('./fixtures/torres-del-rio-admin-2022.html',import.meta.url),'utf8');

test('BON bases preserve the joint destination, requirements and 15 published topics',()=>{
  const call=parseTorresDelRioAdmin2022(fixture,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Torres del Río');
  assert.equal(call.location,'Torres del Río, Armañanzas y Lazagurría');
  assert.equal(call.places,1);assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);assert.equal(call.topics.length,15);
  assert.equal(call.documents[0].url,BASES);
  assert.match(call.requirements.join(' '),/Permiso de conducir B/);
});

test('BON parser fails closed if the municipal identity or programme changes',()=>{
  assert.throws(()=>parseTorresDelRioAdmin2022(fixture.replace('AYUNTAMIENTO DE TORRES DEL RÍO','AYUNTAMIENTO DE OTRO'), '2026-12-02T00:00:00Z'));
  assert.throws(()=>parseTorresDelRioAdmin2022(fixture.replace('15. Los municipios','15. Otros municipios'),'2026-12-02T00:00:00Z'));
});
