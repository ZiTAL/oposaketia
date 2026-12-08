import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DOCUMENTS,PAGE,parseLemoaPeon2022} from '../scripts/scrapers/lemoa-peon-2022';

const root='https://www.euskadi.eus/contenidos/empleo_publico/lemoa_batzuk/es_def/adjuntos/';
const page=`<body>Ayuntamiento de Lemoa. Tres plazas de Peón. 02/11/2023 - 29/11/2023
${DOCUMENTS.map(document=>`<a href="${root+document.file}">${document.title}</a>`).join('')}</body>`;
const docs=DOCUMENTS.map((document,index)=>({sha256:document.sha256,text:`Ayuntamiento de Lemoa ${document.marker} ${index===0?'graduado escolar o equivalente El sistema de selección será el de 1, de carácter preceptivo Del presente proceso selectivo no se':''}`}));

test('Lemoa peon stabilization stays historical and uses corrected official documents',()=>{
  const call=parseLemoaPeon2022(page,docs,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2023-11-29');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.sha256),DOCUMENTS.map(document=>document.sha256));
});

test('Lemoa scraper rejects missing corrections and changed PDFs',()=>{
  assert.throws(()=>parseLemoaPeon2022(page.replace(`href="${root+DOCUMENTS[2].file}"`,'href="/other"'),docs,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseLemoaPeon2022(page,docs.map((document,i)=>i===1?{...document,sha256:'0'.repeat(64)}:document),'2026-12-08T00:00:00Z'));
});
