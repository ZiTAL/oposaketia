import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AMENDMENT,BASES,parseOiartzunPolice2026} from '../scripts/scrapers/oiartzun-police-2026';

const page=`<html><body>UDALTZAINGOAREN OINARRIZKO ESKALAKO AGENTEAREN 5 PLAZA 2026/06/01 <a href="${BASES}">1_GAO_oinarriak.pdf</a></body></html>`;
const amendmentPage=`<html><body><a href="${AMENDMENT}">Modificación</a></body></html>`;
const bases='subgrupo C1 Titulación mínima: Bachiller permiso B perfil lingüístico 3';
const amendment='dos plazas de Agente 40 temas';
const basesHash='e58afcd83dcac34fb7941a4a92b3f1849546439c0b63816621ab47dbb0e43d71';
const amendmentHash='a1e4887ff0bc4ab9950b5e39be5db62684659de615ce25d8f8d92d11c679ee40';
const now='2026-12-17T13:39:10.000Z';

test('Oiartzun uses the amended two-place call and syllabus',()=>{
  const call=parseOiartzunPolice2026(page,amendmentPage,bases,basesHash,amendment,amendmentHash,now);
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-06-01');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,AMENDMENT);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,AMENDMENT]);
});

test('Oiartzun rejects a missing amendment or changed official document',()=>{
  assert.throws(()=>parseOiartzunPolice2026(page,'',bases,basesHash,amendment,amendmentHash,now));
  assert.throws(()=>parseOiartzunPolice2026(page,amendmentPage,bases,basesHash,amendment,'0'.repeat(64),now));
  assert.throws(()=>parseOiartzunPolice2026(page,amendmentPage,bases,basesHash,'five places',amendmentHash,now));
});
