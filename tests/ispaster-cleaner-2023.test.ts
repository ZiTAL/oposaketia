import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOE,MUNICIPAL_BASES,parseIspasterCleaner2023} from '../scripts/scrapers/ispaster-cleaner-2023';

const now='2026-12-08T09:18:26Z';
const basesHash='062ee1d96c4de74161ea278ed2183b8ccaf8ffcd791d168fe323e1b15c61ef74';
const boeHash='f7bef786a7d7501ff5790c1e53dd41ab9e419d047c1cec0d726a0169187b1016';
const html=`<div class="accordion-panel"><h3>Operario/a de limpieza</h3><div>Fecha fin: 17/07/2023</div><div>Turno libre - PL2P - 1</div><a href="${MUNICIPAL_BASES}">Bases específicas</a><a href="${BOE}">Bases BOE</a></div>`;
const bases='Ayuntamiento de Ispaster: 1 plaza de Operario de Limpieza';
const boe='Ayuntamiento de Ispaster (Bizkaia): Una plaza de Operario/a de limpieza';

test('Ispaster cleaner requires the municipal call and matching official documents',()=>{
  const call=parseIspasterCleaner2023(html,bases,basesHash,boe,boeHash,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2023-07-17');
  assert.equal(call.places,1);
  assert.deepEqual(call.documents.map(document=>document.sha256),[basesHash,boeHash]);
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseIspasterCleaner2023(html.replace('17/07/2023','18/07/2023'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseIspasterCleaner2023(html.replace(MUNICIPAL_BASES,'https://example.org/bases.pdf'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseIspasterCleaner2023(html,bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseIspasterCleaner2023(html,bases,basesHash,boe,'0'.repeat(64),now));
});
