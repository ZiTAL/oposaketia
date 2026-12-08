import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,RESOLUTION,parseGorlizGardeners2025} from '../scripts/scrapers/gorliz-gardeners-2025';

const basesHash='d4e2676343587f824ca04ea66d5d80c76cb3ba4e582754dff5f04ba59094567e';
const resolutionHash='ccface2ff633112e9d6b88c55479da9d277c3fefea0952306eaf74c884cbb55d';
const html=`<a href="${BASES}">Bases</a><a href="${RESOLUTION}">Bolsa de trabajo</a>`;
const bases='BOB-2025a115-(II-3588) bolsa de empleo temporal de jardineras del Ayuntamiento de Gorliz concurso de méritos finalizará el 8 de julio de 2025 reservada exclusivamente a mujeres';
const resolution='la Bolsa de Trabajo Temporal de eranskinean Jardineras, quedando constituida';

test('Gorliz gardener pool retains the published deadline without inventing places or syllabus',()=>{
  const call=parseGorlizGardeners2025(html,bases,basesHash,resolution,resolutionHash,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.deadline,'2025-07-08');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.documents.length,2);
});

test('Gorliz scraper rejects missing documents or changed PDFs',()=>{
  assert.throws(()=>parseGorlizGardeners2025(html.replace(BASES,'/other.pdf'),bases,basesHash,resolution,resolutionHash,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseGorlizGardeners2025(html,bases,'0'.repeat(64),resolution,resolutionHash,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseGorlizGardeners2025(html,bases,basesHash,resolution,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
