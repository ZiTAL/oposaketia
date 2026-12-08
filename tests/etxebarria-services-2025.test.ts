import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseEtxebarriaServices2025} from '../scripts/scrapers/etxebarria-services-2025';

const page=`<h1>Operario de servicios múltiples</h1><p>25/04/2025 - 23/05/2025</p><p>Ayuntamiento de Etxebarria</p><a href="${BASES}">BASES</a>`;
const bases=`BOB-2025a048-(II-1226) Ayuntamiento de Etxebarria
puesto de operario de servicios múltiples. Grupo: C2. Perfil lingüístico 1.
permiso de conducir B1. ANEXO II. Tema 5: Mantenimiento y conservación de edificios y mobiliario público`;
const sha='3e94d429f7eb79cedeb87ef96cfd555319f9cb22cfbc2dafc08da7746788439f';

test('Etxebarria imports the verified closed call without inventing a qualification',()=>{
  const call=parseEtxebarriaServices2025(page,bases,sha,'2026-12-08T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Etxebarria');
  assert.equal(call.places,1);assert.equal(call.deadline,'2025-05-23');assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,sha);
});

test('Etxebarria rejects a changed document or unrelated official page',()=>{
  assert.throws(()=>parseEtxebarriaServices2025(page,bases,'0'.repeat(64),'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseEtxebarriaServices2025(page.replace(BASES,'https://www.etxebarri.eus/'),bases,sha,'2026-12-08T00:00:00Z'));
});
