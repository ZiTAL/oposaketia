import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseDurangoAdminPool2020} from '../scripts/scrapers/durango-admin-pool-2020';

const page=`<a href="${BASES}">Bases: BOB nº 108 de 9 de junio de 2020</a>`;
const bases=`BOB-2020a108-(II-1637) Ayuntamiento de Durango
bolsa de trabajo de administrativo/a
Subgrupo C-1 de titulación, con PL3 preceptivo
Título de Bachiller, Técnico o equivalente
nuevo plazo de presentación de instancias de 10 días hábiles
TEMARIO Tema 30: El derecho sancionador`;
const sha='93191b27bfd2b8554a43cf3136246bcfba1615c84234d2a198848b87947f24d4';

test('Durango imports only the closed administrative work pool',()=>{
  const call=parseDurangoAdminPool2020(page,bases,sha,'2026-12-08T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'C1');
  assert.equal(call.language?.level,'C1');
  assert.equal(call.deadline,null);
  assert.equal(call.documents[0].sha256,sha);
});

test('Durango rejects a changed document or unrelated page',()=>{
  assert.throws(()=>parseDurangoAdminPool2020(page,bases,'0'.repeat(64),'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseDurangoAdminPool2020('<a href="/">Bases</a>',bases,sha,'2026-12-08T00:00:00Z'));
});
