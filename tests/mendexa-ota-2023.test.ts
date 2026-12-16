import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseMendexaOta2023} from '../scripts/scrapers/mendexa-ota-2023';

const now='2026-12-16T00:00:00Z';
const digest='1cbe88c3adf9ce266db7de4a9c43d69a175054bdad634856ba94fb970236520b';
const html=`<div id="titlenews"><h3>Convocatoria para la contratación de dos trabajadores de OTA 2023</h3></div>
  <div class="articleInfoBox"><span class="date">03/04/2023</span></div>
  <div class="contentArticle">Vea la convocatoria en el siguiente documento <a href="${NOTICE}">PDF (45KB)</a></div>`;

test('Mendexa 2023 OTA requires the municipal page and pinned notice',()=>{
  const call=parseMendexaOta2023(html,digest,now);
  assert.equal(call.sourceId,'mendexa-ota-2023');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2023-04-25');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents[0].sha256,digest);
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseMendexaOta2023(html.replace('03/04/2023','04/04/2023'),digest,now));
  assert.throws(()=>parseMendexaOta2023(html.replace(NOTICE,'https://example.org/notice.pdf'),digest,now));
  assert.throws(()=>parseMendexaOta2023(html,'0'.repeat(64),now));
});
