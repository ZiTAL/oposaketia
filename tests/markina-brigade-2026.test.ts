import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOARD,JUNE_BASES,MAY_BASES,parseMarkinaBrigade2026} from '../scripts/scrapers/markina-brigade-2026';

const first=`<a href="${JUNE_BASES}">Akats zuzenketa</a>`;
const second=`<a href="${MAY_BASES}">Oinarriak</a>`;
const may='BAO-2026a081-(II-2132) 5 peoi plaza GAI-ZERRENDA';
const june='BAO-2026a116-(II-3296) Eskola Ziurtagiria Hizkuntza-eskakizuna: Gidabaimena: B';
const mayHash='7e48bf920dd7a16af5a77266f7bd26d628401cbe5882d4365a0f029443adea92';
const juneHash='7a5e4a4964ef2b9fae0ba973952df6efc05f298264d070d2285ff352281122a0';
const now='2026-12-08T00:00:00Z';

test('Markina scraper records one five-post call without assuming a BOE deadline',()=>{
  const call=parseMarkinaBrigade2026(first,second,may,mayHash,june,juneHash,now);
  assert.equal(call.sourceUrl,BOARD);
  assert.equal(call.places,5);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.syllabusUrl,MAY_BASES);
  assert.equal(call.documents.length,2);
});

test('Markina scraper rejects a missing municipal link or changed document',()=>{
  assert.throws(()=>parseMarkinaBrigade2026(first,'',may,mayHash,june,juneHash,now));
  assert.throws(()=>parseMarkinaBrigade2026(first,second,may,mayHash,june,'0'.repeat(64),now));
});
