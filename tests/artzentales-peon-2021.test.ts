import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseArtzentalesPeon2021} from '../scripts/scrapers/artzentales-peon-2021';

const now='2026-12-16T00:00:00Z';
const digest='6cd6e48ad9cbee7407fcb5909f0097c08cf6dddf5a14c63849f9c499d6c78f3f';
const page=`<body>Ayuntamiento de Artzentales Peón/a multiservicios 15/11/2021 - 07/12/2021 Laboral temporal <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2021a219-(II-4235) Ayuntamiento de Artzentales dos puestos de Peón/a multiservicios concurso de méritos';

test('Artzentales imports only the closed temporary multiservice call',()=>{
  const call=parseArtzentalesPeon2021(page,bases,digest,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2021-12-07');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,digest);
});

test('Artzentales rejects a missing official link or changed bases',()=>{
  assert.throws(()=>parseArtzentalesPeon2021(page.replace(BASES,'https://example.com/other.pdf'),bases,digest,now));
  assert.throws(()=>parseArtzentalesPeon2021(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseArtzentalesPeon2021(page,bases.replace('dos puestos','un puesto'),digest,now));
});
