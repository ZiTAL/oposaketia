import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,INDEX,PAGE,parseUsansoloServices2026} from '../scripts/scrapers/usansolo-services-2026';

const index=`<a href="${PAGE}">Oferta Operario/a de servicios múltiples</a>`;
const page=`<h1>Oferta Operario/a de servicios múltiples</h1><a href="${BASES}">Convocatoria y bases</a>`;
const bases='DECRETO DE ALCALDÍA Fecha decreto: 09/11/2026 CONTRATACION DE DOS OPERARIO/AS DE SERVICIOS MÚLTIPLES Ayuntamiento de Usansolo Grupo: AP certificado de escolaridad o equivalente carnet de conducir clase B recepción y gestión de las ofertas a través del Lanbide- Servicio Vasco de Empleo';
const sha256='08731ecd4686dba42b06c0eaf22acc147c1a6aa91efdd933385afefd76a2c6ab';
const now='2026-12-14T00:00:00Z';

test('Usansolo records the linked temporary services call without inventing a deadline',()=>{
  const call=parseUsansoloServices2026(index,page,bases,sha256,now);
  assert.equal(call.organization,'Ayuntamiento de Usansolo');
  assert.equal(call.places,2);assert.equal(call.group,'AP');
  assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.languageStatus,'unknown');assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);assert.equal(call.documents[0].sha256,sha256);
});

test('Usansolo rejects a missing official link or changed bases',()=>{
  assert.throws(()=>parseUsansoloServices2026(index.replace(PAGE,INDEX),page,bases,sha256,now));
  assert.throws(()=>parseUsansoloServices2026(index,page.replace(BASES,'/unrelated.pdf'),bases,sha256,now));
  assert.throws(()=>parseUsansoloServices2026(index,page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseUsansoloServices2026(index,page,bases.replace('Grupo: AP','Grupo: C1'),sha256,now));
});
