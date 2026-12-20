import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAzueloServices2022} from '../scripts/scrapers/azuelo-services-2022';

const now='2026-12-20T00:00:00Z';
const html=`<p class="a-denominacion">AZUELO</p><h2>BOLETÍN Nº 237 - 28 de noviembre de 2022</h2>
<p>ENTIDAD LOCAL CONVOCANTEAYUNTAMIENTO DE AZUELO</p>
<p>a través del procedimiento de concurso de méritos</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra</p>
<table><tr><td>1</td><td>Peón servicios múltiples</td><td>E</td><td>Contratado laboral fijo</td><td>33%</td><td>Obras y servicios</td><td>Título de Graduado Escolar, Formación Profesional de primer grado o equivalente</td><td>NO</td><td>NO</td><td>Carnet de conducir B</td></tr></table>`;

test('Azuelo records only its verified municipal stabilization post',()=>{
  const call=parseAzueloServices2022(html,now);
  assert.equal(call.organization,'Ayuntamiento de Azuelo');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].kind,'bases');
});

test('Azuelo rejects a different issuer or changed post requirements',()=>{
  assert.throws(()=>parseAzueloServices2022(html.replace('>AZUELO<','>ESPRONCEDA<'),now));
  assert.throws(()=>parseAzueloServices2022(html.replace('Carnet de conducir B','Carnet de conducir C'),now));
});
