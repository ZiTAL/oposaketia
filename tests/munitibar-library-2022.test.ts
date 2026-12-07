import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseMunitibarLibrary2022} from '../scripts/scrapers/munitibar-library-2022';

const page=`<body>Auxiliar de Biblioteca 17/05/2023 - 13/06/2023 AYUNTAMIENTO DE MUNITIBAR <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2022h248-(II-5434) Ayuntamiento de Munitibar-Arbatzegi Gerrikaitz Se convocan 1 plaza de auxiliar administrativo biblioteca/liburutegiko Personal laboral/ lan-kontratuko langilea titulación de Graduado/a en Educación Secundaria Obligatoria o equivalente. El sistema de selección será el de concurso';
const digest='bcce0cf23c2816293ff4588c7fa68b92ae098f680a566b63b77dda429e84eef3';
const now='2026-12-07T00:00:00.000Z';

test('Munitibar records only the historical library assistant vacancy',()=>{
  const call=parseMunitibarLibrary2022(page,bases,digest,now);
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2023-06-13');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.topics,[]);
});

test('Munitibar rejects changed bases and a page without the linked document',()=>{
  assert.throws(()=>parseMunitibarLibrary2022(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseMunitibarLibrary2022('<body>Auxiliar de Biblioteca AYUNTAMIENTO DE MUNITIBAR</body>',bases,digest,now));
});
