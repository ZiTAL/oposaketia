import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARRIETA_BASES,parseArrietaAdmin2022} from '../scripts/scrapers/arrieta-admin-2022';

const now='2026-12-07T21:53:09Z';
const page=`<body>Ayuntamiento de Arrieta Auxiliar Administrativo/a 14/11/2022 - 13/12/2022 <a href="${ARRIETA_BASES}">BASES</a></body>`;
const bases='BOB-2022a202-(II-4550) Ayuntamiento de Arrieta CONCURSO-OPOSICIÓN LIBRE PARA PROVISIÓN DE UNA PLAZA DE AUXILIAR ADMINISTRATIVO/A Graduado/a en Educación Secundaria Obligatoria perfil lingüístico preceptivo exigido para el puesto: PL 2 (B 2) plazo de 20 días hábiles ANEXO I TEMARIO';
const digest='0d0715a8a31c3d22881b348b03fe6367f39392160da05e2d478e34c1f98de6c6';

test('Arrieta imports only the verified historical administrative call',()=>{
  const call=parseArrietaAdmin2022(page,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Arrieta');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2022-12-13');
  assert.equal(call.syllabusUrl,ARRIETA_BASES);
  assert.deepEqual(call.topics,[]);
});

test('Arrieta requires both the official listing link and the reviewed BOB document',()=>{
  assert.throws(()=>parseArrietaAdmin2022(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseArrietaAdmin2022(page.replace(ARRIETA_BASES,'https://example.com/other.pdf'),bases,digest,now));
});
