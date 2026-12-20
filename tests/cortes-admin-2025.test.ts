import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CORTES_BASES,parseCortesAdmin2025} from '../scripts/scrapers/cortes-admin-2025';

const topics=Array.from({length:20},(_,index)=>`<p class="foral-f-parrafo-c">${index+1}.–${index===0?'El Padrón Municipal de habitantes':index===19?'Ordenanza reguladora de los aprovechamientos comunales':'Tema oficial'}</p>`).join('');
const html=`<h2>BOLETÍN Nº 90 - 8 de mayo de 2025</h2>
<p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p>
<p class="a-denominacion">CORTES</p><p class="a-titulo">Convocatoria de una plaza de oficial administrativo</p>
<p class="foral-f-parrafo-c">Ayuntamiento de Cortes con el número siete</p>
<p class="foral-f-parrafo-c">retribuciones correspondientes al nivel C</p>
<p class="foral-f-parrafo-c">título de Bachillerato, Formación Profesional de Segundo Grado o equivalente</p>
<p class="foral-f-parrafo-c">plazo de treinta días naturales, contados a partir del siguiente al de publicación</p>
<p class="foral-f-titulo2-t2-c">ANEXO II.–TEMARIO</p>${topics}<p class="foral-f-parrafo-c">Notas:</p>`;

test('imports only the verified historical Cortes call and all 20 official topics',()=>{
  const call=parseCortesAdmin2025(html,'2026-12-20T00:00:00Z');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.places,1);assert.equal(call.topics.length,20);
  assert.equal(call.documents[0].url,CORTES_BASES);
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.throws(()=>parseCortesAdmin2025(html.replace('CORTES</p>','MURCHANTE</p>'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseCortesAdmin2025(html.replace('20.–Ordenanza','21.–Ordenanza'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseCortesAdmin2025(html.replace('Bachillerato, Formación Profesional de Segundo Grado','Graduado Escolar'),'2026-12-20T00:00:00Z'));
});
