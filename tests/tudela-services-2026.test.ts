import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASES,BASES_HASH,DETAIL,parseTudelaServices2026,RESOLUTION_HASH} from '../scripts/scrapers/tudela-services-2026';

const fixture=readFileSync(new URL('./fixtures/tudela-services-2026.html',import.meta.url),'utf8');
const now='2026-12-02T00:00:00Z';

test('Tudela retains the published closed deadline and only the stated qualification',()=>{
  const call=parseTudelaServices2026(fixture,RESOLUTION_HASH,BASES_HASH,now);
  assert.equal(call.sourceUrl,DETAIL);
  assert.equal(call.organization,'Ayuntamiento de Tudela');
  assert.equal(call.places,15);
  assert.equal(call.deadline,'2026-06-01');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[1].url,BASES);
  assert.match(call.description,/Tudela-Cultura/);
});

test('Tudela rejects a changed employer, deadline or official PDF',()=>{
  assert.throws(()=>parseTudelaServices2026(fixture.replace('Ayuntamiento de Tudela','Ayuntamiento de otro lugar'),RESOLUTION_HASH,BASES_HASH,now));
  assert.throws(()=>parseTudelaServices2026(fixture.replace('01/06/2026','02/06/2026'),RESOLUTION_HASH,BASES_HASH,now));
  assert.throws(()=>parseTudelaServices2026(fixture,RESOLUTION_HASH,'changed',now));
});
