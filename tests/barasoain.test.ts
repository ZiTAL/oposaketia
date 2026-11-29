import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBarasoain,BARASOAIN_BASES} from '../scripts/scrapers/barasoain';

const page='<h1>1. PROCESO DE ESTABILIZACIÓN DE LA PLAZA DE EMPLEADO DE SERVICIOS MÚLTIPLES</h1><a href="https://bon.navarra.es/es/boletin/-/sumario/2022/247">Enlace BON</a><p>Propuesta de nombramiento</p>';
const bases='<h2>BOLETÍN Nº 247 - 12 de diciembre de 2022 - EXTRAORDINARIO</h2><p class="a-denominacion">BARÁSOAIN</p><p class="a-titulo">Convocatoria para la provisión, mediante concurso de méritos, de una plaza vacante, de empleado de servicios múltiples de nivel E</p><p>Ayuntamiento de Barasoain de 5 de octubre de 2022. El plazo de presentación de solicitudes será de 15 días naturales.</p><table class="t7-con-rayas-c"><tr><th>Plaza</th></tr><tr><td>1</td><td>Empleado servicios múltiples</td><td>E</td><td>Laboral</td><td>100%</td><td>Barasoain</td><td>Certificado escolaridad</td><td>No</td><td>No</td><td>Carnet conducir tipo B</td></tr></table>';

test('Barásoain municipal call requires the matching official bases',()=>{
  const call=parseBarasoain(page,bases,'2026-11-29T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Barásoain');
  assert.equal(call.group,'E');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BARASOAIN_BASES);
  assert.throws(()=>parseBarasoain(page,bases.replace('BARÁSOAIN','ORVE TAFALLA'),'2026-11-29T00:00:00.000Z'));
  assert.throws(()=>parseBarasoain(page,bases.replace('Certificado escolaridad','Grado'),'2026-11-29T00:00:00.000Z'));
});
