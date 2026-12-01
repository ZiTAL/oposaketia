import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLapoblacionServices2022,LAPOBLACION_BASES} from '../scripts/scrapers/lapoblacion-services-2022';

const bases=`<h2>BOLETÍN Nº 253 - 19 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">LAPOBLACIÓN</p>
<p>ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE LAPOBLACIÓN-MEANO</p><p>a través del procedimiento de concurso de méritos</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra</p><p>Nacionalidad española requerida</p>
<table><tr><td>Empleado municipal de servicios múltiples</td><td>D</td><td>Laboral</td><td>A tiempo parcial (18 horas)</td><td>Brigada municipal</td><td>Graduado escolar, Formación Profesional de primer grado o equivalente</td></tr></table>`;
const appointment=`<h2>BOLETÍN Nº 252 - 13 de diciembre de 2024</h2><p class="a-denominacion">LAPOBLACIÓN</p>
<p>De conformidad con lo dispuesto en la base número 11 de la convocatoria publicada en el Boletín Oficial de Navarra extraordinario número 253, de 19 de diciembre de 2022</p><p>Jornada a tiempo parcial (18 horas semanales)</p>`;

test('Lapoblación imports only the verified completed post and rejects changed official facts',()=>{
  const call=parseLapoblacionServices2022(bases,appointment,'2026-12-01T00:00:00.000Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.organization,'Ayuntamiento de Lapoblación-Meano');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,LAPOBLACION_BASES);
  assert.throws(()=>parseLapoblacionServices2022(bases.replace('18 horas','20 horas'),appointment,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLapoblacionServices2022(bases.replace('AYUNTAMIENTO DE LAPOBLACIÓN-MEANO','AYUNTAMIENTO DE MEANO'),appointment,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLapoblacionServices2022(bases,appointment.replace('número 253','número 254'),'2026-12-01T00:00:00.000Z'));
});
