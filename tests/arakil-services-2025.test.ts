import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,LIST,NOTICE,parseArakilServices2025} from '../scripts/scrapers/arakil-services-2025';

const now='2026-12-20T10:47:28Z';
const basesHash='d6775aa50b41cfa0260b295fea8c5450c24b0d3dae093b01ad881ea5628a91ea';
const listHash='c462750211a44d1baee6a0cc5911851cbbfd34d2b7394924bb5d1fa4d19c9bb2';
const notice=`<h1 class="entry-title">CONVOCATORIA PARA PUESTO DE SERVICIOS MÚLTIPLES</h1><div class="et_pb_post_content">Aquí se pueden visualizar las bases de la convocatoria para constituir una lista de aspirantes a la contratación temporal en el puesto de servicios múltiples del Ayuntamiento de Arakil.<a href="${BASES}">Bases</a><a href="${LIST}">Lista</a></div>`;
const bases=`AYUNTAMIENTO DE ARAKIL. Convocatoria para la contratación temporal como empleado/a de servicios múltiples del Ayuntamiento de Arakil. Nivel D de las Administraciones Públicas de Navarra. Graduado Escolar, Formación Profesional de primer grado o equivalente. Título que acredite un nivel de conocimiento B1 de euskera. carnet de conducir B. El plazo de presentación de solicitudes finalizará el día 21 de mayo de 2025. La puntuación máxima total del concurso-oposición será de 100 puntos.`;
const list='RESOLUCIÓN DE ALCALDÍA POR LA QUE SE CONSTITUYE LA RELACIÓN DE ASPIRANTES AL DESEMPEÑO, MEDIANTE CONTRATACIÓN TEMPORAL, DEL PUESTO DE SERVICIOS MÚLTIPLES. Fecha Firma: 28/05/2025';

test('Arakil services list yields one closed historical call',()=>{
  const call=parseArakilServices2025(notice,bases,basesHash,list,listHash,now);
  assert.equal(call.sourceUrl,NOTICE);
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2025-05-21');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.language,{name:'euskera',level:'B1'});
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BASES);
});

test('Arakil scraper rejects a different municipality, changed bases, or missing list',()=>{
  assert.throws(()=>parseArakilServices2025(notice.replace('Ayuntamiento de Arakil','Ayuntamiento de Otro'),bases,basesHash,list,listHash,now));
  assert.throws(()=>parseArakilServices2025(notice,bases.replace('21 de mayo de 2025','22 de mayo de 2025'),basesHash,list,listHash,now));
  assert.throws(()=>parseArakilServices2025(notice,bases,basesHash,list,'0'.repeat(64),now));
});
