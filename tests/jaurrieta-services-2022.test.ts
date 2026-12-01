import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseJaurrietaServices2022,JAURRIETA_BASES} from '../scripts/scrapers/jaurrieta-services-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022</h2><p class="a-denominacion">JAURRIETA</p>
<p>ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE JAURRIETA</p>
<p class="foral-f-parrafo-c">concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table><tr><td>1</td><td>Empleado de servicios múltiples</td><td>D</td><td>Laboral fijo</td><td>Completa</td><td>Ayuntamiento de Jaurrieta</td><td>Graduado Escolar, Formación profesional de primer grado o equivalente</td><td>Euskera</td></tr></table>`;

test('Jaurrieta imports only the verified closed municipal post',()=>{
  const now='2026-12-01T00:00:00.000Z';
  const call=parseJaurrietaServices2022(html,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.organization,'Ayuntamiento de Jaurrieta');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,JAURRIETA_BASES);
  assert.throws(()=>parseJaurrietaServices2022(html.replace('Ayuntamiento de Jaurrieta</td>','Agrupación de Ayuntamientos</td>'),now));
  assert.throws(()=>parseJaurrietaServices2022(html.replace('Euskera</td>','Euskera C1</td>'),now));
  assert.throws(()=>parseJaurrietaServices2022(html.replace('15 días naturales','30 días naturales'),now));
});
