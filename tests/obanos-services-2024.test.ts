import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseObanosServices2024} from '../scripts/scrapers/obanos-services-2024';

const title='Convocatoria para la provisión, mediante concurso-oposición, de dos plazas de empleado de servicios múltiples';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 61 - 21 de marzo de 2024</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">OBANOS</p><p><a href="/es/anuncio/-/texto/2024/61/31">${title}</a></p></div>`;
const facts=[
  '1.1. Es objeto de la presente convocatoria la provisión, mediante concurso-oposición, de dos plazas de personal de servicios múltiples al servicio del Ayuntamiento de Obanos.',
  '1.2. El nombramiento conferirá a las personas designadas el carácter de personal funcionario.',
  '1.3. Los puestos están dotados con las retribuciones del nivel D.',
  'c) Estar en posesión del título de Graduado Escolar, Graduado en E.S.O., Formación Profesional de Grado Medio o equivalente.',
  'f) Estar en posesión del carnet de conducir vehículos de la clase B.',
  'Las solicitudes se presentarán en el plazo de 30 días naturales contados a partir del siguiente al de su publicación.',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:11},(_,i)=>`Tema ${i+1}.–${i===0?'El municipio de Obanos:':i===10?'Informática nivel de usuario.':'Materia'} contenido de la materia.`),
];
function article(paragraphs=facts){return `<h2>BOLETÍN Nº 61 - 21 de marzo de 2024</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">OBANOS</p><p class="a-titulo">${title}</p>${paragraphs.map(p=>`<p class="foral-normal">${p}</p>`).join('')}`;}

test('Obanos historical call verifies its bases and eleven syllabus topics',()=>{
  const call=parseObanosServices2024(summary,article(),'2026-12-21T00:00:00Z');
  assert.equal(call.sourceId,'obanos-services-2024');assert.equal(call.places,2);
  assert.equal(call.group,'D');assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,11);
  assert.throws(()=>parseObanosServices2024(summary,article(facts.map(p=>p.replace('clase B','clase C'))),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseObanosServices2024(summary,article(facts.slice(0,-1)),'2026-12-21T00:00:00Z'));
});
