import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DOCUMENTS,INDEX,PAGE,parseElorrioLibraryTechnician2026} from '../scripts/scrapers/elorrio-library-technician-2026';

const now='2026-12-16T00:00:00.000Z';
const index=`<a href="${PAGE}">Técnico o técnica de Biblioteca</a>`;
const page=`<h3 class="ms-WPTitle">Técnico o técnica de Biblioteca</h3>${DOCUMENTS.map(doc=>`<a href="https://www.elorrio.eus/es-ES/Ayuntamiento/Secretaria/Empleo_publico/20252026tecnicoabiblioteca/${doc.name}">${doc.title}</a>`).join('')}`;
const pdfs=DOCUMENTS.map(doc=>({text:`Ayuntamiento de Elorrio ${doc.marker}`,sha256:doc.sha256}));

test('Elorrio library technician requires the municipal listing and all three unchanged official PDFs',()=>{
  const call=parseElorrioLibraryTechnician2026(index,page,pdfs,now);
  assert.equal(call.sourceId,'elorrio-library-technician-2026');
  assert.equal(call.places,1);assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.sourceUrl,PAGE);assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(doc=>doc.sha256),DOCUMENTS.map(doc=>doc.sha256));
  assert.throws(()=>parseElorrioLibraryTechnician2026(index.replace(PAGE,INDEX),page,pdfs,now));
  assert.throws(()=>parseElorrioLibraryTechnician2026(index,page.replace(DOCUMENTS[2].name,'missing.pdf'),pdfs,now));
  assert.throws(()=>parseElorrioLibraryTechnician2026(index,page,pdfs.map((pdf,i)=>i===1?{...pdf,sha256:'0'.repeat(64)}:pdf),now));
  assert.throws(()=>parseElorrioLibraryTechnician2026(index,page,pdfs.map((pdf,i)=>i===0?{...pdf,text:'Other municipality'}:pdf),now));
});
