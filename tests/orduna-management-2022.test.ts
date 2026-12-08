import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPOINTMENT,APPOINTMENT_HASH,BASES,BASES_HASH,PAGE,parseOrdunaManagement2022} from '../scripts/scrapers/orduna-management-2022';

const page=`<body>Técnico/a de Gestión <a href="${BASES}">Bases</a><a href="${APPOINTMENT}">Nombramiento</a></body>`;
const bases='BOB-2022i248-(II-6290) Ayuntamiento de Orduña concurso de méritos de 1 plaza de Técnico/a de gestión. PL3 con fecha de preceptividad 01/10/2017. Titulación académica: Diplomado/a Universitario/a o equivalente';
const appointment='BOB-2024a184-(II-5002) Ayuntamiento de Orduña. Nombramiento funcionario de carrera';
const now='2026-12-08T00:00:00Z';

test('Orduña historical management call is tied to its bases and appointment',()=>{
  const call=parseOrdunaManagement2022(page,bases,BASES_HASH,appointment,APPOINTMENT_HASH,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.group,'A2');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents[0].url,BASES);
});

test('Orduña parser rejects changed links or documents',()=>{
  assert.throws(()=>parseOrdunaManagement2022(page.replace(BASES,'/other'),bases,BASES_HASH,appointment,APPOINTMENT_HASH,now));
  assert.throws(()=>parseOrdunaManagement2022(page,bases,'0'.repeat(64),appointment,APPOINTMENT_HASH,now));
  assert.throws(()=>parseOrdunaManagement2022(page,bases,BASES_HASH,appointment,'0'.repeat(64),now));
});
