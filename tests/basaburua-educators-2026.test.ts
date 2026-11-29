import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASABURUA_BASES,BASABURUA_RESULT,parseBasaburuaEducators} from '../scripts/scrapers/basaburua-educators-2026';

const page=`<h1>Haur eskolako hezitzaile lanposturako ZERRENDA</h1><a href="${BASABURUA_BASES}">DEIALDIA</a><a href="${BASABURUA_RESULT}">TTIKIENA HAUR ESKOLAKO HEZITZAILE LANPOSTURAKO ZERRENDAK.</a>`;
const topics=Array.from({length:15},(_,i)=>`${i+1}. Gai ${i+1}.`).join('\n');
const bases=`Basaburuko Udala CIF P 3104900 J\nTtikiena haur-eskolarako euskara dakiten haur-hezitzaile lanpostua aldi baterako\nHaur Hezkuntzako goi-mailako teknikariaren titulua, Haur Hezkuntzako maisu-lanbidean aritzeko gaitzen duen gradu-titulua\nC1 menderatze-mailako euskararen ezagutza\n15 egun naturaleko epean\nII. eranskina. Gai-zerrenda\n${topics}\f`;
const result='Basaburuko Udala 2026/06/03 TTIKIENA HAUR ESKOLAKO HEZITZAILE LANPOSTURAKO ZERRENDAK.';
const now='2026-11-29T12:00:00Z';

test('Basaburua keeps the historical deadline unknown and reads 15 published topics',()=>{
  const call=parseBasaburuaEducators(page,bases,'pdf-sha',result,now);
  assert.equal(call.organization,'Ayuntamiento de Basaburua');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.language?.level,'C1');
  assert.equal(call.topics.length,15);
  assert.equal(call.documents[0].sha256,'pdf-sha');
});

test('Basaburua rejects unlinked bases, changed issuer or incomplete syllabus',()=>{
  assert.throws(()=>parseBasaburuaEducators(page.replace(BASABURUA_BASES,'/wrong.pdf'),bases,'pdf-sha',result,now));
  assert.throws(()=>parseBasaburuaEducators(page,bases.replace('CIF P 3104900 J','CIF P 3105000 J'),'pdf-sha',result,now));
  assert.throws(()=>parseBasaburuaEducators(page,bases.replace('15. Gai 15.','16. Gai 16.'),'pdf-sha',result,now));
});
