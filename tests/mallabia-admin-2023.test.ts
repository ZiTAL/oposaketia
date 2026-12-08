import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseMallabiaAdmin2023} from '../scripts/scrapers/mallabia-admin-2023';

const html=`<body>administrativo/a 21/04/2023 - 22/05/2023 Plaza 3 Administrativo contabilidad <a href="${BASES}">BASES</a></body>`;
const text='BOB-2022a241-(II-5659) Se convocan 3 plazas de la subescala Administrativa Bachiller Superior o equivalente El sistema de selección será el de concurso';
const sha256='cc126755fd740c14e377ddafffc93b6ba28a6833bd1a15f289ebc66ab1ba7d76';

test('Mallabia scraper records the three closed posts without a disputed deadline',()=>{
  const call=parseMallabiaAdmin2023(html,text,sha256,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,3);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].sha256,sha256);
});

test('Mallabia scraper rejects an absent official link or changed bases',()=>{
  assert.throws(()=>parseMallabiaAdmin2023(html.replace(BASES,'/other'),text,sha256,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseMallabiaAdmin2023(html,text,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
