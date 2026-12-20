import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,parseAguilarDeCodesServices2022} from '../scripts/scrapers/aguilar-de-codes-services-2022';

const bases=readFileSync(new URL('./fixtures/aguilar-de-codes-services-2022.html',import.meta.url),'utf8');
const appointment=readFileSync(new URL('./fixtures/aguilar-de-codes-appointment-2024.html',import.meta.url),'utf8');
const now='2026-12-20T00:00:00Z';

test('BON bases identify one closed part-time municipal services call by merits',()=>{
  const call=parseAguilarDeCodesServices2022(bases,appointment,now);
  assert.equal(call.organization,'Ayuntamiento de Aguilar de Codés');
  assert.equal(call.places,1);assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.match(call.educationText,/Graduado escolar/);
  assert.match(call.description,/18 horas semanales/);
  assert.match(call.description,/concurso de méritos/);
  assert.equal(call.documents[0].url,BASES);
});

test('parser rejects a changed employer, post or appointment',()=>{
  assert.throws(()=>parseAguilarDeCodesServices2022(bases.replace('AYUNTAMIENTO DE AGUILAR DE CODÉS','AYUNTAMIENTO DE OTRO'),appointment,now));
  assert.throws(()=>parseAguilarDeCodesServices2022(bases.replace('18 horas','10 horas'),appointment,now));
  assert.throws(()=>parseAguilarDeCodesServices2022(bases,appointment.replace('18 horas semanales','10 horas semanales'),now));
});
