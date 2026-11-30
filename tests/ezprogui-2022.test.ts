import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEzprogui2022,EZPROGUI_BASES} from '../scripts/scrapers/ezprogui-2022';

const page=`<h1>Proceso de estabilización</h1><a href="${EZPROGUI_BASES}">Publicación convocatoria</a><a href="https://ayuntamientoezprogui.es/wp-content/uploads/2024/12/BON-nombramiento.pdf">BON nombramiento</a>`;
const bases='<h2>BOLETÍN Nº 231 - 21 de noviembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">EZPROGUI</p><p class="a-titulo">Resolución número 11, de 9 de noviembre de 2022, de alcaldía-presidencia, por la que se aprueba la convocatoria por concurso de méritos</p><p>Todas las plazas ofertadas se cubrirán por el turno libre. El plazo de presentación de solicitudes será de 15 días naturales. Nacionalidad española requerida (indicar el número de la/s plaza/s): 1.</p><table class="t7-con-rayas-c"><tr><th>Plaza</th></tr><tr><td>1</td><td>Oficial administrativo</td><td>C</td><td>Funcionario</td><td>40%</td><td>Ayuntamiento de Ezprogui</td><td>Título de Bachillerato, título de Formación Profesional de segundo grado o equivalente</td><td>Carnet de conducir B</td></tr></table>';

test('Ezprogui imports only the municipal call with matching official bases',()=>{
  const now='2026-11-30T00:00:00.000Z';
  const call=parseEzprogui2022(page,bases,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,EZPROGUI_BASES);
  assert.throws(()=>parseEzprogui2022(page,bases.replace('EZPROGUI','ESLAVA'),now));
  assert.throws(()=>parseEzprogui2022(page,bases.replace('Carnet de conducir B','Carnet de conducir C'),now));
  assert.throws(()=>parseEzprogui2022(page.replace('BON-nombramiento.pdf','other.pdf'),bases,now));
});
