import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseLekeitioWorksHead2021} from '../scripts/scrapers/lekeitio-works-head-2021';

const html=`<body>Lekeitioko Udala Kaleko Lanak burua 2021/06/29 - 2021/07/26 <a href="${BASES}">OINARRIAK</a></body>`;
const text='BAO-2021a116-(II-2332) Lekeitioko Udala C-1. Lanbide Heziketa GAI KOMUNAK';
const sha256='99f5c7673d8b01c416b911c90c97db5e2767c661c574e0bcada082abc90a5007';

test('Lekeitio scraper records the closed historical call and official bases',()=>{
  const call=parseLekeitioWorksHead2021(html,text,sha256,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2021-07-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,sha256);
});

test('Lekeitio scraper rejects a missing official link or changed bases',()=>{
  assert.throws(()=>parseLekeitioWorksHead2021(html.replace(BASES,'/other'),text,sha256,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseLekeitioWorksHead2021(html,text,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
