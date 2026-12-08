import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZeberioLibrary2022} from '../scripts/scrapers/zeberio-library-2022';

const html=`<body>Ayuntamiento de Zeberio Auxiliar Administrativo/a y de Biblioteca 17/05/2023 - 13/06/2023 <a href="${BASES}">BASES</a></body>`;
const text='BOB-2022k248-(II-6182) AUXILIAR ADMINISTRATIVO/A Y DE Una plaza de Auxiliar Administrativo/a y de Biblioteca, personal laboral. Graduado escolar, Formación Profesional de 1.er grado o equivalente. lingüístico de euskera PL2 El sistema de selección será el de concurso';
const sha='e2f0189d5783679d8f0001e957ad3e2e633ba6961f0762f6b941f03ef739b658';

test('Zeberio historical call preserves verified deadline and merit-only selection',()=>{
  const call=parseZeberioLibrary2022(html,text,sha,'2026-12-08T00:00:00Z');
  assert.equal(call.deadline,'2023-06-13');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BASES);
});

test('Zeberio source refuses unlinked or changed bases',()=>{
  assert.throws(()=>parseZeberioLibrary2022(html.replace(BASES,'/other'),text,sha,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseZeberioLibrary2022(html,text,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
