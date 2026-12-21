import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLiedenaStabilization2022,LIEDENA_BASES} from '../scripts/scrapers/liedena-stabilization-2022';

const html=`<h2>BOLETÍN Nº 237 - 28 de noviembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">LIÉDENA</p><p>AYUNTAMIENTO DE LIÉDENA</p>
<p>Convocatoria por concurso de méritos. Resolución 2022-0128, de 15 de noviembre.</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table><tr><th>Número</th><th>Puesto</th></tr><tr><td>1</td><td>Encargado/a del Centro Social y Cultural</td><td>D</td><td>Laboral fijo</td><td>100%</td><td>Centro Social y Cultural</td><td>Título de Graduado Escolar, Formación Profesional de primer grado o equivalentes</td><td>No</td><td>No</td><td>No</td></tr></table>
<p>Código del anuncio: L2215408</p>`;

test('Liédena extracts only the documented historical stabilization post',()=>{
  const call=parseLiedenaStabilization2022(html,'2026-12-21T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Liédena');
  assert.equal(call.places,1);
  assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,LIEDENA_BASES);
  assert.throws(()=>parseLiedenaStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-21T00:00:00.000Z'));
  assert.throws(()=>parseLiedenaStabilization2022(html.replace('LIÉDENA</p>','YESA</p>'),'2026-12-21T00:00:00.000Z'));
  assert.throws(()=>parseLiedenaStabilization2022(html.replace('100%','50%'),'2026-12-21T00:00:00.000Z'));
});
