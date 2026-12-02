import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUrraulAltoStabilization2022,BASES} from '../scripts/scrapers/urraul-alto-stabilization-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">URRAÚL ALTO</p>
<p>La plaza ofertada se cubrirá por el turno libre, a través del procedimiento de concurso de méritos.</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<p>ENTIDAD LOCAL CONVOCANTE</p><p>AYUNTAMIENTO DE URRAÚL ALTO</p>
<table><tr><th>PUESTO DE TRABAJO</th></tr><tr><td></td><td>AUXILIAR ADMINISTRATIVO</td><td>D</td><td>LABORAL FIJO</td><td>50%</td><td>OFICINA MUNICIPAL</td><td>Graduado escolar, formación profesional primer grado o equivalentes</td><td>NO</td><td>Inglés, francés, alemán y euskera</td></tr></table>`;

test('Urraúl Alto keeps optional languages out of access requirements',()=>{
  const call=parseUrraulAltoStabilization2022(html,'2026-12-02T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Urraúl Alto');
  assert.equal(call.places,1);assert.equal(call.group,'D');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.language,null);assert.equal(call.languageStatus,'known');
  assert.equal(call.deadline,null);assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);assert.equal(call.documents[0].url,BASES);
  assert.throws(()=>parseUrraulAltoStabilization2022(html.replace('AYUNTAMIENTO DE URRAÚL ALTO','AYUNTAMIENTO DE URRAÚL BAJO'),'2026-12-02T00:00:00.000Z'));
  assert.throws(()=>parseUrraulAltoStabilization2022(html.replace('<td>NO</td>','<td>Euskera B1</td>'),'2026-12-02T00:00:00.000Z'));
  assert.throws(()=>parseUrraulAltoStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-02T00:00:00.000Z'));
});
