import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,CORRECTION,PAGE,RESULT,parseHernialdeServices2022} from '../scripts/scrapers/hernialde-services-2022';

const basesHash='9f1cf4658cdb6b922a392ce23d408c551c2911014b1c841755a6ebcd05dbd9b0';
const correctionHash='e30a2f9b388f7429a5300d5215c0adb7bd66a8e7d07ed8444cb73d4aa63d0916';
const resultHash='7732dbcc1783cf7c841ce805ae17fe94640345a35cacc74adad1bb376ceb23ab';
const page=`<div class="journal-content-article" data-analytics-asset-title="ZERBITZU ANITZETAKO LANGILEA">
  <a href="${BASES}">GAOko iragarkia eta oinarri arautzaileak</a>
  <a href="${CORRECTION}">1. Errore zuzenketa</a>
  <a href="${RESULT}">Hernialdeko Udaleko Zerbitzu Anitzetako plaza betetzeko hautagai bakoitzaren azken kalifikazioa.</a>
</div>`;
const now='2026-12-07T00:00:00Z';

test('Hernialde exposes only the documented completed 2022 municipal call',()=>{
  const call=parseHernialdeServices2022(page,basesHash,correctionHash,resultHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.organization,'Ayuntamiento de Hernialde');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION,RESULT]);
});

test('Hernialde rejects changed documents and unrelated page content',()=>{
  assert.throws(()=>parseHernialdeServices2022(page,'0'.repeat(64),correctionHash,resultHash,now));
  assert.throws(()=>parseHernialdeServices2022(page,basesHash,'0'.repeat(64),resultHash,now));
  assert.throws(()=>parseHernialdeServices2022(page,basesHash,correctionHash,'0'.repeat(64),now));
  assert.throws(()=>parseHernialdeServices2022(page.replace('ZERBITZU ANITZETAKO LANGILEA','BESTE DEIALDIA'),basesHash,correctionHash,resultHash,now));
});
