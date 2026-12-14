import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DOCUMENTS,parseZamudioAdministrativo2022} from '../scripts/scrapers/zamudio-administrativo-2022';

const html=`<main id="main-content">Administrativo/a Fecha inicio: 01/03/2024 Fecha fin: 02/04/2024 ${DOCUMENTS.map(document=>`<a href="${document.url}">PDF</a>`).join('')}</main>`;
const documents=DOCUMENTS.map(document=>({text:document.marker,sha256:document.sha256}));
documents[1].text+=' una plaza de Administrativo/a subgrupo C1';
documents[2].text+=' Primera prueba';
documents[3].text+=' TEMARIO GENERAL';
documents[4].text+=' veinte días hábiles';
const now='2026-12-14T00:00:00Z';

test('Zamudio records only the verified historical Administrativo/a call with corrections',()=>{
  const call=parseZamudioAdministrativo2022(html,documents,now);
  assert.equal(call.organization,'Ayuntamiento de Zamudio');
  assert.equal(call.places,1);assert.equal(call.group,'C1');assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2024-04-02');assert.equal(call.syllabusUrl,DOCUMENTS[1].url);
  assert.equal(call.documents.length,5);
});

test('Zamudio rejects a missing municipal link or altered official PDF',()=>{
  assert.throws(()=>parseZamudioAdministrativo2022(html.replace(DOCUMENTS[3].url,'/other.pdf'),documents,now));
  assert.throws(()=>parseZamudioAdministrativo2022(html,documents.map((document,index)=>index===1?{...document,sha256:'0'.repeat(64)}:document),now));
  assert.throws(()=>parseZamudioAdministrativo2022(html,documents.map((document,index)=>index===4?{...document,text:document.text.replace('veinte días hábiles','otro plazo')}:document),now));
});
