import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSantacaraServices2025} from '../scripts/scrapers/santacara-services-2025';

const title='Convocatoria para la provisión, mediante concurso-oposición, de 2 plazas de empleado de servicios múltiples';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 202 - 9 de octubre de 2025</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">SANTACARA</p><p><a href="/es/anuncio/-/texto/2025/202/22">${title}</a></p></div>`;
const facts=[
  '1.7. La plazas ofertadas se cubrirán por turno libre, no existiendo plazas para el turno de promoción.',
  'Puesto 4: empleado servicios múltiples. Régimen jurídico: funcionarial. Nivel D. Acceso: concurso-oposición.',
  'Puesto 5: empleado servicios múltiples. Régimen jurídico: laboral. Nivel E. Acceso: concurso-oposición.',
  '–Puesto 4: empleado servicios múltiples. Régimen jurídico: funcionarial. Nivel D: título de Graduado Escolar, Formación Profesional de primer grado o equivalente.',
  '–Puesto 5: empleado servicios múltiples. Régimen jurídico: laboral. Nivel E: Certificado de Escolaridad o equivalente.',
  'd) Hallarse en posesión del carnet de conducir clase B.',
  'Las solicitudes deberán presentarse en el 30 días naturales, contados a partir del siguiente al de publicación.',
  '15.–Temario.',
  ...Array.from({length:14},(_,i)=>`Tema ${i+1}.–${i===0?'El Municipio de Santacara:':i===13?'Ordenanza municipal sobre parada':'Materia'} contenido.`),
];
function article(lines=facts){return `<h2>BOLETÍN Nº 202 - 9 de octubre de 2025</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">SANTACARA</p><p class="a-titulo">${title}</p>${lines.map(p=>`<p class="foral-normal">${p}</p>`).join('')}`;}

test('Santacara separates the two posts and verifies the common syllabus',()=>{
  const calls=parseSantacaraServices2025(summary,article(),'2026-12-21T00:00:00Z');
  assert.deepEqual(calls.map(c=>[c.group,c.places,c.educationText,c.topics.length]),[
    ['D',1,'Graduado Escolar, Formación Profesional de primer grado o equivalente.',14],
    ['E',1,'Certificado de Escolaridad o equivalente.',14],
  ]);
  assert.notEqual(calls[0].id,calls[1].id);
  assert.throws(()=>parseSantacaraServices2025(summary,article(facts.filter(p=>!p.includes('Nivel E: Certificado'))),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseSantacaraServices2025(summary,article(facts.slice(0,-1)),'2026-12-21T00:00:00Z'));
});
