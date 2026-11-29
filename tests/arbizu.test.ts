import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARBIZU_CALL,parseArbizuPage,parseArbizuDocument} from '../scripts/scrapers/arbizu';

const path='/files/documents/2025/1049e32fa0b077a451499a6d5184f99daisialdiko-begiraleak-2025pdf.pdf';
const pdfUrl='https://www.arbizu.eus'+path;

test('Arbizu follows only the linked municipal announcement PDF',()=>{
  const page=(href:string)=>`<h1>AISIALDIKO BEGIRALEAK 2025-2026 GAZTETXOKORAKO KONTRATATZEKO DEIALDIA</h1><a href="${href}">hemen</a>`;
  assert.equal(parseArbizuPage(page('http://www.arbizu.eus'+path)),pdfUrl);
  assert.throws(()=>parseArbizuPage(page('https://example.com'+path)));
  assert.throws(()=>parseArbizuPage(page('https://www.arbizu.eus/other.pdf')));
  assert.throws(()=>parseArbizuPage(page(pdfUrl).replace('BEGIRALEAK','BESTE')));
});

test('Arbizu historical call keeps the undated November deadline unset',()=>{
  const text='AISIALDIKO BEGIRALEAK 2025-2026 GAZTETXOKORAKO KONTRATATZEKO DEIALDIA. Arbizuko Udalak Askalats-ekin batera aisialdiko 2 monitore kontratatzeko deialdia egiten du. Gutxieneko Baldintzak: 18 urte edukitzea. Batxilergoa edota Lanbide Heziketako erdi-mailako titulua izatea. C1 Euskara maila. Baloratuko da Begirale titulua edukitzea. Azaroaren 11a baino lehen.';
  const call=parseArbizuDocument(text,pdfUrl,'a'.repeat(64),'2026-11-29T01:21:06Z');
  assert.equal(call.sourceUrl,ARBIZU_CALL);assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.places,2);assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.equal(call.requirements.some(x=>x.includes('Begirale titulua')),false);
  assert.equal(call.documents[0].url,pdfUrl);
  assert.throws(()=>parseArbizuDocument(text.replace('C1 Euskara maila','B2 Euskara maila'),pdfUrl,'a'.repeat(64),'2026-11-29T01:21:06Z'));
});
