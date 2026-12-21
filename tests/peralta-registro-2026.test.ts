import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {parsePeraltaRegistro2026} from '../scripts/scrapers/peralta-registro-2026';
const fixture=(name:string)=>readFileSync(new URL(`./fixtures/peralta-registro-2026/${name}.html`,import.meta.url),'utf8');
const bases=fixture('bases'),merits=fixture('merits'),topic=fixture('topic');
const now='2026-12-21T00:00:00.000Z';
test('Peralta call incorporates both official corrections',()=>{
  const call=parsePeraltaRegistro2026(bases,merits,topic,now);
  assert.equal(call.places,1);assert.equal(call.group,'D');assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,16);assert.match(call.topics[11],/Decreto Foral 27\/2021/);
  assert.equal(call.documents.length,3);assert.equal(call.deadline,null);
});
test('Peralta call rejects changed correction',()=>{
  assert.throws(()=>parsePeraltaRegistro2026(bases,merits,topic.replace('Decreto Foral 27/2021','Decreto Foral 27/2022'),now));
});
