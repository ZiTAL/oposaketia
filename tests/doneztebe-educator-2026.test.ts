import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDoneztebeEducator2026} from '../scripts/scrapers/doneztebe-educator-2026';

const title='Concurso-oposición de una vacante del puesto de trabajo de educador/a infantil';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 52 - 12 de marzo de 2026</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">DONEZTEBE / SANTESTEBAN</p><p><a href="/es/anuncio/-/texto/2026/52/22">${title}</a></p></div>`;
const facts=[
  '1.1. Es objeto de la presente convocatoria, la provisión, mediante concurso-oposición, de una plaza del puesto de trabajo de educador/a infantil (nivel C), con conocimiento de euskera, a media jornada, con carácter laboral fijo, con destino a la Escuela Infantil Municipal Askin de Doneztebe / Santesteban.',
  '2.–Requisitos.',
  'c) Hallarse en posesión del título universitario de grado que habilite para el ejercicio de la profesión de maestro de Educación Infantil, o título universitario de Magisterio con la especialidad de Educación Infantil, o título de formación profesional de técnico superior en Educación Infantil, o título declarado equivalente.',
  'f) Acreditar el conocimiento de euskera C1.',
  '3.–Instancias.',
  '3.1. El plazo de presentación de solicitudes será de 20 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:5},(_,i)=>`Tema ${i+1}.–${i===0?'La Administración Municipal.':'Materia general.'}`),
  ...Array.from({length:38},(_,i)=>`Tema ${i+1}.–${i===0?'La Educación Infantil en la Ley Orgánica 2/2006':i===37?'La escuela infantil 0-3 inclusiva':'Materia específica.'}`),
];
function article(lines=facts){return `<h2>BOLETÍN Nº 52 - 12 de marzo de 2026</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">DONEZTEBE / SANTESTEBAN</p><p class="a-titulo">${title}</p>${lines.map(p=>`<p class="foral-normal">${p}</p>`).join('')}`;}

test('Doneztebe requires its official bases and full two-part syllabus',()=>{
  const call=parseDoneztebeEducator2026(summary,article(),'2026-12-21T00:00:00Z');
  assert.equal(call.places,1);assert.equal(call.group,'C');assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,43);assert.equal(call.syllabusUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/52/22');
  assert.throws(()=>parseDoneztebeEducator2026(summary,article(facts.filter(p=>!p.includes('euskera C1.'))),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseDoneztebeEducator2026(summary,article(facts.slice(0,-1)),'2026-12-21T00:00:00Z'));
});
