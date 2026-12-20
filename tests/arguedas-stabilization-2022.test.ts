import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARGUEDAS_BASES,parseArguedasStabilization2022} from '../scripts/scrapers/arguedas-stabilization-2022';

const html=`<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">ARGUEDAS</p>
<p>concurso de méritos. El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.</p>
<p>Resolución RE 22-212, de 30 de noviembre de 2022.</p>
<table><tr><td>ENTIDAD LOCAL CONVOCANTE</td><td>AYUNTAMIENTO DE ARGUEDAS</td></tr>
<tr><td>192.3</td><td>Oficial administrativo-Tesorería</td><td>C</td><td>Funcionario</td><td>Completa</td><td>Oficina Ayuntamiento</td><td>Título de Bachillerato, Formación Profesional de Segundo Grado o equivalente</td><td>Inglés FrancésAlemán</td></tr>
<tr><td>192.5</td><td>Auxiliar administrativo</td><td>D</td><td>Funcionario</td><td>Completa</td><td>Oficina Ayuntamiento</td><td>Graduado escolar, Formación Profesional de primer grado o equivalente.</td><td>Inglés FrancésAlemán</td></tr></table>`;

test('Arguedas imports the two distinct closed stabilization posts from the official bases',()=>{
  const calls=parseArguedasStabilization2022(html,'2026-12-20T00:00:00.000Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.group),['C','D']);
  assert.deepEqual(calls.map(call=>call.acceptedQualifications),[['bachiller','fp-superior'],['eso','fp-medio']]);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  for(const call of calls){
    assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
    assert.equal(call.places,1);assert.deepEqual(call.topics,[]);
    assert.equal(call.organization,'Ayuntamiento de Arguedas');
    assert.equal(call.documents[0].url,ARGUEDAS_BASES);
  }
  assert.throws(()=>parseArguedasStabilization2022(html.replace('192.5','192.6'),'2026-12-20T00:00:00.000Z'));
  assert.throws(()=>parseArguedasStabilization2022(html.replace('ENTIDAD LOCAL CONVOCANTE','ENTIDAD CONVOCANTE'),'2026-12-20T00:00:00.000Z'));
  assert.throws(()=>parseArguedasStabilization2022(html.replace('15 días naturales','20 días naturales'),'2026-12-20T00:00:00.000Z'));
});
