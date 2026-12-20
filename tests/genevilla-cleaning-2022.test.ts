import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,OUTCOME,parseGenevillaCleaning2022} from '../scripts/scrapers/genevilla-cleaning-2022';

const bases=readFileSync(new URL('./fixtures/genevilla-cleaning-2022.html',import.meta.url),'utf8');
const outcome=readFileSync(new URL('./fixtures/genevilla-cleaning-outcome-2024.html',import.meta.url),'utf8');
const now='2026-12-21T00:00:00Z';

test('Genevilla BON bases and final resolution support one closed cleaning call',()=>{
  const call=parseGenevillaCleaning2022(bases,outcome,now);
  assert.equal(call.organization,'Ayuntamiento de Genevilla');
  assert.equal(call.places,1);assert.equal(call.group,'E');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.educationText,'Certificado de Escolaridad o equivalente.');
  assert.equal(call.topics.length,7);
  assert.match(call.topics[3],/Callejero de Genevilla/);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,OUTCOME]);
});

test('Genevilla scraper fails closed when the issuer, syllabus or outcome changes',()=>{
  assert.throws(()=>parseGenevillaCleaning2022(bases.replace('AYUNTAMIENTO DE GENEVILLA.','AYUNTAMIENTO DE OTRO.'),outcome,now));
  assert.throws(()=>parseGenevillaCleaning2022(bases.replace('7. Productos químicos.','7. Otro tema.'),outcome,now));
  assert.throws(()=>parseGenevillaCleaning2022(bases,outcome.replace('Declarar desierta la convocatoria','Continuar la convocatoria'),now));
});
