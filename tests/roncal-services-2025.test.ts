import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseRoncalServices2025,RONCAL_BASES} from '../scripts/scrapers/roncal-services-2025';

const topics=Array.from({length:12},(_,i)=>`<p class="foral-parrafo">Tema ${i+1}.–Materia ${i+1}.</p>`).join('');
const html=`<h2>BOLETÍN Nº 95 - 15 de mayo de 2025</h2>
<p class="a-denominacion">RONCAL</p>
<p class="a-titulo">Convocatoria para la contratación, mediante concurso-oposición, de un puesto de trabajo de empleado / a de servicios múltiples en régimen laboral fijo, a jornada parcial y de un puesto de trabajo de empleado/a de servicios múltiples en régimen laboral fijo, a jornada completa</p>
<p class="foral-parrafo">Ayuntamiento de Roncal / Erronkari</p>
<p class="foral-parrafo">una plaza de puesto de trabajo a jornada parcial</p>
<p class="foral-parrafo">una plaza de puesto de trabajo a jornada completa de servicios múltiples, nivel D</p>
<p class="foral-parrafo">jornada parcial el régimen de jornada de trabajo será del 50%</p>
<p class="foral-parrafo">jornada completa el régimen de jornada de trabajo será del 100%</p>
<p class="foral-parrafo">Graduado Escolar, Graduado en ESO, Formación Profesional de primer grado o equivalente.</p>
<p class="foral-parrafo">Disponer del permiso de conducir de la clase B1.</p>
<p class="foral-parrafo">15 días naturales, contados a partir del día siguiente de la publicación</p>
<p class="foral-parrafo">ANEXO II.–TEMARIO</p>${topics}`;

test('imports the two verified posts as one closed call with twelve published topics',()=>{
  const call=parseRoncalServices2025(html,'2026-12-03T00:00:00Z');
  assert.equal(call.places,2);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,12);
  assert.equal(call.documents[0].url,RONCAL_BASES);
  assert.match(call.requirements.join(' '),/B1/);
  assert.throws(()=>parseRoncalServices2025(html.replace('RONCAL','ISABA'),'2026-12-03T00:00:00Z'));
  assert.throws(()=>parseRoncalServices2025(html.replace('Tema 12.','Tema 13.'),'2026-12-03T00:00:00Z'));
});
