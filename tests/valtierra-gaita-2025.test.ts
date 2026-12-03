import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,RESOLUTION,parseValtierraGaita2025} from '../scripts/scrapers/valtierra-gaita-2025';

const html=`<table><tr><td>Contratación profesor/a de gaita y tambor</td><td><a href="${BASES}">Bases</a><a href="${RESOLUTION}">Resolución</a></td></tr></table>`;
const bases='AYUNTAMIENTO DE VALTIERRA PROFESOR/A DE GAITA Y TAMBOR título de grado medio en cualquier especialidad (plan 66) o el título profesional de música en cualquier especialidad con conocimientos en Gaita y Tambor';
const resolution='Resolución 379/2025 del Ayuntamiento de Valtierra por la que se constituye relación de aspirantes';
const basesHash='3ede56fe9332aa37ce9e779e94d391ee38665c3a0685c8a7097b129ba9184867';
const resolutionHash='2a6e4e49739b2330e2ed3ceb3f39172e9f51bfb5531dd3336c5182c48db342a2';
const now='2026-12-03T00:00:00Z';

test('Valtierra historical list retains published qualifications without inventing places or deadline',()=>{
  const call=parseValtierraGaita2025(html,bases,basesHash,resolution,resolutionHash,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,RESOLUTION]);
});

test('Valtierra rejects a changed or unlinked official document',()=>{
  assert.throws(()=>parseValtierraGaita2025(html,bases,'0'.repeat(64),resolution,resolutionHash,now));
  assert.throws(()=>parseValtierraGaita2025(html.replace(RESOLUTION,'https://example.org/result.pdf'),bases,basesHash,resolution,resolutionHash,now));
});
