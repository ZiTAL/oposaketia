import test from 'node:test';
import assert from 'node:assert/strict';
import {BON,DOCUMENT,DOCUMENT_SHA256,parseAndosillaCleaner2026} from '../scripts/scrapers/andosilla-cleaner-2026';

const now='2026-12-20T00:00:00.000Z';
test('Andosilla parser accepts only the verified municipal notice and PDF digest',()=>{
  const html=`<article><h1>Oposición de una plaza de limpiador/a de edificios en Andosilla</h1><p>Oposición de una plaza de limpiador/a de edificios en régimen laboral fijo mediante contrato de relevo en Andosilla. <a href="${DOCUMENT}">ENLACE</a></p></article>`;
  const bon=`<div>BOLETÍN Nº 139 - 17 de julio de 2026 Oposición de una plaza de limpiador/a de edificios en régimen laboral fijo mediante contrato de relevo título de certificado de escolaridad o título declarado equivalente plazo de treinta días hábiles contados a partir del siguiente al de la publicación de esta convocatoria</div><p>ANEXO II.–TEMARIO</p>${Array.from({length:8},(_,index)=>`<p>${index+1}.–Tema ${index+1}</p>`).join('')}`;
  const call=parseAndosillaCleaner2026(html,bon,DOCUMENT_SHA256,now);
  assert.equal(call.organization,'Ayuntamiento de Andosilla');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,8);
  assert.deepEqual(call.documents.map(document=>document.url),[DOCUMENT,BON]);
  assert.throws(()=>parseAndosillaCleaner2026(html,bon,'0'.repeat(64),now));
  assert.throws(()=>parseAndosillaCleaner2026(html.replace(DOCUMENT,'https://other.example/bases.pdf'),bon,DOCUMENT_SHA256,now));
  assert.throws(()=>parseAndosillaCleaner2026(html,bon.replace('título de certificado de escolaridad','título universitario'),DOCUMENT_SHA256,now));
  assert.throws(()=>parseAndosillaCleaner2026(html,bon.replace('<p>8.','<p>9.'),DOCUMENT_SHA256,now));
});
