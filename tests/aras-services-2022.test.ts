import test from 'node:test';
import assert from 'node:assert/strict';
import {ARAS_BASES,parseArasServices2022} from '../scripts/scrapers/aras-services-2022';

const bases=`<h2>BOLETÍN Nº 253 - 19 de diciembre de 2022 - EXTRAORDINARIO</h2>
<p class="a-denominacion">ARAS</p>
<p class="a-titulo">Resolución de Alcaldía del Ayuntamiento de Aras, por la que se aprueba la convocatoria para la provisión, mediante concurso de méritos, de vacantes de puestos</p>
<p>El plazo de presentación de solicitudes será de 15 días naturales.</p>
<table><tr><td>ENTIDAD LOCAL CONVOCANTE: AYUNTAMIENTO DE ARAS</td></tr></table>
<table class="t7-con-rayas-c"><tr><th>PUESTO DE TRABAJO</th></tr><tr><td>Empleado municipal de servicios múltiples</td><td>E</td><td>Laboral</td><td>A tiempo parcial (10 horas)</td><td>Brigada municipal</td><td>Certificado de Escolaridad o equivalente</td></tr></table>`;
const appointment=`<h2>BOLETÍN Nº 252 - 13 de diciembre de 2024</h2><p class="a-denominacion">ARAS</p><p class="a-titulo">Convocatoria para la provisión de una plaza de empleado de servicios múltiples. Nombramiento</p><p>Boletín Oficial de Navarra extraordinario número 253, de 19 de diciembre de 2022</p><p>empleado de servicios múltiples. Nivel E. Jornada a tiempo parcial (10 horas semanales)</p><p>23 de diciembre de 2024</p>`;

test('Aras historical call requires matching BON bases and appointment',()=>{
  const call=parseArasServices2022(bases,appointment,'2026-12-20T11:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Aras');
  assert.equal(call.places,1);
  assert.equal(call.group,'E');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,ARAS_BASES);
  assert.throws(()=>parseArasServices2022(bases.replace('AYUNTAMIENTO DE ARAS','AYUNTAMIENTO DE ARRÓNIZ'),appointment,'2026-12-20T11:00:00Z'));
  assert.throws(()=>parseArasServices2022(bases.replace('Certificado de Escolaridad','Graduado Escolar'),appointment,'2026-12-20T11:00:00Z'));
  assert.throws(()=>parseArasServices2022(bases,appointment.replace('2024','2023'),'2026-12-20T11:00:00Z'));
});
