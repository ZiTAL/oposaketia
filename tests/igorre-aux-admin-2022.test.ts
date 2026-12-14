import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseIgorreAuxAdmin2022} from '../scripts/scrapers/igorre-aux-admin-2022';

const html=`<body>AYUNTAMIENTO DE IGORRE Auxiliar Administrativo Multiservicio 17/05/2023 - 13/06/2023 <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2022f248-(II-6139) Se convoca 1 plaza de la subescala Auxiliar de la Escala de Administración General, por el turno MULTISERVICIO Fecha precep.: 2008‐07‐21 graduado en Educación Secundaria Obligatoria o Ciclo Formativo de Formación Profesional Básica, o equivalente El sistema de selección será el de concurso BAREMOS DE MÉRITOS';
const sha='6027fa575916818b8706d7145a2d40516fccec2b4006baddfe4777cad7ab6994';
const now='2026-12-14T00:00:00Z';

test('Igorre uses its linked bases for one closed merit competition',()=>{
  const call=parseIgorreAuxAdmin2022(html,bases,sha,now);
  assert.equal(call.places,1);assert.equal(call.deadline,'2023-06-13');
  assert.equal(call.status,'Cerrada');assert.equal(call.language?.level,'C1');
  assert.deepEqual(call.topics,[]);assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].sha256,sha);
});

test('Igorre refuses changed dates, unlinked or changed bases',()=>{
  assert.throws(()=>parseIgorreAuxAdmin2022(html.replace('13/06/2023','14/06/2023'),bases,sha,now));
  assert.throws(()=>parseIgorreAuxAdmin2022(html.replace(BASES,'/other.pdf'),bases,sha,now));
  assert.throws(()=>parseIgorreAuxAdmin2022(html,bases,'0'.repeat(64),now));
});
