import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,RESOLUTION,parseZugarramurdiServices2026} from '../scripts/scrapers/zugarramurdi-services-2026';

const notice=`<article>Convocatoria para contratación temporal de una persona desempleada para puesto de peón de servicios múltiples.
Fecha y hora límite de presentación: 23 de junio de 2026, antes de las 14:00 horas.
<a href="${BASES.replace('https:','http:')}">ProtocoloZugarramurdi2026</a>
<a href="${RESOLUTION.replace('https:','http:')}">Resolución Alcaldía</a></article>`;
const bases=`PROTOCOLO PARA LA CONTRATACIÓN DE UN/A EMPLEADO/A DE SERVICIOS MÚLTIPLES DEL AYUNTAMIENTO DE ZUGARRAMURDI.
OFERTA Nº 15/2026/001549
Graduado escolar, FP1 o equivalente.
Euskera a nivel hablado.
permiso de conducir de categoría B
Estar inscrito como demandante en el SNE
Los solicitantes deberán presentar la documentación antes de las 14.00 horas del día 05 de mayo de 2026`;
const resolution='Contratación de un Empleado de Servicios Múltiples del Ayuntamiento de Zugarramurdi para el año 2026. Resolución Nº 10 de 22/04/2026';
const now='2026-12-03T00:00:00Z';

test('Zugarramurdi retains required qualifications and the conflicting deadlines',()=>{
  const call=parseZugarramurdiServices2026(notice,bases,'a'.repeat(64),resolution,'b'.repeat(64),now);
  assert.equal(call.organization,'Ayuntamiento de Zugarramurdi');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.languageStatus,'unknown');
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
});

test('Zugarramurdi rejects changed links or unsupported requirements',()=>{
  assert.throws(()=>parseZugarramurdiServices2026(notice.replace(BASES.replace('https:','http:'),'http://www.zugarramurdi.es/other.pdf'),bases,'a'.repeat(64),resolution,'b'.repeat(64),now));
  assert.throws(()=>parseZugarramurdiServices2026(notice,bases.replace('Graduado escolar, FP1','Grado universitario'),'a'.repeat(64),resolution,'b'.repeat(64),now));
  assert.throws(()=>parseZugarramurdiServices2026(notice,bases,'a'.repeat(64),resolution.replace('Zugarramurdi','Urdax'),'b'.repeat(64),now));
});
