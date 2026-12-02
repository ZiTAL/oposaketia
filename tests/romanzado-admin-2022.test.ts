import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseRomanzadoAdmin2022} from '../scripts/scrapers/romanzado-admin-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022</h2><p class="a-denominacion">ROMANZADO / ERROMANTZATUA</p>
<p class="foral-f-parrafo-c">Resolución número 43/2022, de 25 de noviembre. concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<table><tr><td>ENTIDAD LOCAL CONVOCANTE</td><td>AYUNTAMIENTO DE ROMANZADO</td></tr>
<tr><td>1</td><td>Auxiliar Administrativo</td><td>D</td><td>Laboral fijo</td><td>50%</td><td>Ayuntamiento de Romanzado</td><td>Título de Graduado Escolar, Formación Profesional de primer grado o equivalente</td></tr></table>`;

test('Romanzado: the historic merit call has one municipal post and no invented syllabus or absolute deadline',()=>{
  const call=parseRomanzadoAdmin2022(html,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Romanzado');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0]?.url,BASES);
});

test('Romanzado: a different employer, post or application period stops extraction',()=>{
  for(const changed of [
    html.replace('AYUNTAMIENTO DE ROMANZADO','MANCOMUNIDAD DE IZAGA'),
    html.replace('Auxiliar Administrativo','Empleado de servicios múltiples'),
    html.replace('15 días naturales','20 días naturales'),
  ]) assert.throws(()=>parseRomanzadoAdmin2022(changed,'2026-12-02T00:00:00Z'));
});
