import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aenaDocumentUrls} from '../scripts/scrapers/aena-vitoria-2026';

const listing='<h3>24 PLAZAS TITULADOS/AS UNIVERSITARIOS/AS</h3><span>Fecha fin inscripción: 14/07/2026</span>';
const ids=['0050569EE56D1FE19DA64FB28EFE9382','0050569EE56D1FE19DA65A24504F939D','0050569EE56D1FE19DA66415C390339D','0050569EE56D1FE19DA668F88EA3739F','0050569EE5161FE19F8A5446EE20C9C4'];
const page=(links=ids)=>'<h1>24 PLAZAS TITULADOS/AS UNIVERSITARIOS/AS</h1>'+links.map(id=>`<a href="http://empleo.aena.es/documentos?get&pVersion=0047&docId=${id}&expiration=tomorrow&secKey=temporary">PDF</a>`).join('');

test('Aena document links keep official IDs and remove expiring signatures',()=>{
  const urls=aenaDocumentUrls(listing,page());
  assert.equal(Object.keys(urls).length,5);
  assert.match(urls.places,/docId=0050569EE56D1FE19DA65A24504F939D/);
  assert.match(urls.places,/\?get&pVersion=/);
  assert(!urls.places.includes('expiration'));
  assert(!urls.places.includes('secKey'));
});

test('Aena rejects a changed deadline or missing official annex',()=>{
  assert.throws(()=>aenaDocumentUrls(listing.replace('14/07','12/07'),page()));
  assert.throws(()=>aenaDocumentUrls(listing,page(ids.slice(1))));
});
