import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseJavierAdmin2022,JAVIER_BASES} from '../scripts/scrapers/javier-admin-2022';

const bases=`<h2>BOLETÍN Nº 225 - 14 de noviembre de 2022</h2><p class="a-denominacion">JAVIER</p>
<p>ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE JAVIER</p>
<p>concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra. Nacionalidad española requerida (indicar el número de la/s plaza/s): 1.</p>
<table><tr><td>1</td><td>Oficial administrativo</td><td>C</td><td>Funcionario</td><td>30%</td><td>Ayuntamiento de Javier</td><td>Título de Bachillerato, título de Formación Profesional de segundo grado o equivalente</td><td>Carnet de conducir B</td></tr></table>`;
const appointment=`<p class="a-denominacion">JAVIER</p><p>El Ayuntamiento de Javier nombra personal funcionario para el puesto de oficial administrativo/a y señala el día 24 de octubre de 2023 para la toma de posesión.</p>`;

test('Javier imports the verified closed administrative post and rejects changed identity or conditions',()=>{
  const now='2026-12-01T00:00:00.000Z';
  const call=parseJavierAdmin2022(bases,appointment,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.organization,'Ayuntamiento de Javier');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,JAVIER_BASES);
  assert.throws(()=>parseJavierAdmin2022(bases.replace('Ayuntamiento de Javier</td>','Ayuntamiento de San Javier</td>'),appointment,now));
  assert.throws(()=>parseJavierAdmin2022(bases.replace('Carnet de conducir B</td>','Carnet de conducir C</td>'),appointment,now));
  assert.throws(()=>parseJavierAdmin2022(bases,appointment.replace('24 de octubre','25 de octubre'),now));
});
