import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseOchagaviaServices2025,OCHAGAVIA_BASES} from '../scripts/scrapers/ochagavia-services-2025';

const topics=Array.from({length:15},(_,index)=>`<p>${index+1}.–Tema ${index+1} publicado.</p>`).join('');
const bases=`<h2>BOLETÍN Nº 227 - 13 de noviembre de 2025</h2>
<p class="a-denominacion">OCHAGAVÍA</p>
<p class="a-titulo">Convocatoria para la provisión, mediante concurso-oposición, y en régimen funcionarial, del puesto de trabajo de empleado de servicios múltiples</p>
<p>un puesto de empleado de servicios múltiples del Ayuntamiento de Ochagavía / Otsagabia</p>
<p>retribuciones correspondientes al nivel D</p>
<p>perfil lingüístico preceptivo en euskera: nivel B2</p>
<p>título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente</p>
<p>carné de conducir, al menos de categoría B</p>
<p>plazo de 20 días naturales a contar desde el día siguiente</p>
<p>ANEXO II.–TEMARIO</p>${topics}`;
const result='<h1 class="entry-title">Propuesta de nombramiento empleado/a de servicios múltiples</h1><div class="entry-content"><a href="https://www.ochagavia.com/wp-content/uploads/2026/06/propuesta-nombramiento.pdf">propuesta</a></div>';

test('imports only the verified closed call with its 15 BON topics',()=>{
  const call=parseOchagaviaServices2025(bases,result,'2026-12-02T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.language?.level,'B2');
  assert.equal(call.topics.length,15);
  assert.equal(call.documents[0].url,OCHAGAVIA_BASES);
  assert.throws(()=>parseOchagaviaServices2025(bases.replace('OCHAGAVÍA','ODIETA'),result,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseOchagaviaServices2025(bases.replace('15.–Tema','16.–Tema'),result,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseOchagaviaServices2025(bases,result.replace('propuesta-nombramiento.pdf','otro.pdf'),'2026-12-02T00:00:00Z'));
});
