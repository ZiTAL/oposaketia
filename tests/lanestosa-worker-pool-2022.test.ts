import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseLanestosaWorkerPool2022} from '../scripts/scrapers/lanestosa-worker-pool-2022';

const page=`<body>Ayuntamiento de Lanestosa 06/05/2022 creación de bolsa de trabajo <a href="${BASES}">Bases</a></body>`;
const bases='contrato laboral temporal de un trabajador Reparación del empedrado de las calles Limpieza de sendas en temporada primavera-verano plazo de 10 días naturales Disponer de carnet de conducir tipo B.';
const sha256='ac573863af30fdee1b959fd513d11a2ef8198a3ab445b79d5a621e3f836a03ed';
const now='2026-12-08T00:00:00.000Z';

test('Lanestosa records the historical temporary contract without promoting scored merits to requirements',()=>{
  const call=parseLanestosaWorkerPool2022(page,bases,sha256,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.requirements.some(r=>r.includes('permiso B')),false);
  assert.equal(call.documents[0].sha256,sha256);
});

test('Lanestosa rejects a missing official bases link or changed PDF',()=>{
  assert.throws(()=>parseLanestosaWorkerPool2022(page.replace(BASES,'/other.pdf'),bases,sha256,now));
  assert.throws(()=>parseLanestosaWorkerPool2022(page,bases,'0'.repeat(64),now));
});
