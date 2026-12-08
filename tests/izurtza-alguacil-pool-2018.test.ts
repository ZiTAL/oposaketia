import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseIzurtzaAlguacilPool2018} from '../scripts/scrapers/izurtza-alguacil-pool-2018';

const html=`<a href="${BASES}">Convocatoria y bases (PDF)</a>`;
const hash='88343e13caf0dc8f38e0a27ca1b5d734a63f8abad72b2a374344c36bd7a61f54';
const now='2026-12-08T00:00:00.000Z';

test('Izurtza records only the closed historical pool and its verified six topics',()=>{
  const call=parseIzurtzaAlguacilPool2018(html,hash,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,6);
  assert.equal(call.documents[0].sha256,hash);
});

test('Izurtza rejects a missing official bases link or changed scanned PDF',()=>{
  assert.throws(()=>parseIzurtzaAlguacilPool2018('<a>Convocatoria y bases</a>',hash,now));
  assert.throws(()=>parseIzurtzaAlguacilPool2018(html,'0'.repeat(64),now));
});
