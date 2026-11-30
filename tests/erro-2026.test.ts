import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseErro2026} from '../scripts/scrapers/erro-2026';

const titles=[
  'Concurso-oposición de una plaza de empleado de servicios múltiples para la brigada del Ayuntamiento del Valle de Erro',
  'Concurso-oposición de una plaza de personal de limpieza y constitución de una relación de aspirantes para posibles sustituciones, bajas o necesidades de refuerzo',
];
const summary='<div><p id="numero_boletin">BOLETÍN Nº 52 - 12 de marzo de 2026</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">ERRO</p>'+titles.map((title,i)=>`<p><a href="/es/anuncio/-/texto/2026/52/${i+23}">${title}</a></p>`).join('')+'</div>';
function article(title:string,extra:string){
  return `<h2>BOLETÍN Nº 52 - 12 de marzo de 2026</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">ERRO</p><p class="a-titulo">${title}</p><p class="foral-normal">1.1. Plaza al servicio del Ayuntamiento del Valle de Erro; ${extra}</p><p class="foral-normal">2.–Requisitos.</p><p class="foral-normal">c) Hallarse en posesión del título de graduado escolar, formación profesional de primer grado o equivalente.</p><p class="foral-normal">f) Disponer del permiso de conducir de la clase B.</p><p class="foral-normal">3.1. Solicitudes en el plazo de treinta días naturales desde la publicación.</p><p class="foral-normal">ANEXO II.–MATERIAS OBJETO DE LA PRUEBA TEÓRICA</p>${Array.from({length:8},(_,i)=>`<p class="foral-normal">${i+1}.–Materia oficial ${i+1} del proceso de selección.</p>`).join('')}`;
}
test('Erro historical calls keep their own requirements and reject changed official bases',()=>{
  const services=article(titles[0],'Conocimiento de euskera preceptivo B2');
  const cleaning=article(titles[1],'jornada parcial (43,63%)');
  const calls=parseErro2026(summary,[services,cleaning],'2026-11-30T00:00:00Z');
  assert.equal(calls.length,2);
  assert.equal(calls[0].language?.level,'B2');
  assert.equal(calls[1].language,null);
  assert.equal(calls[1].topics.length,8);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.deadline===null&&call.places===1));
  assert.throws(()=>parseErro2026(summary,[services,cleaning.replace('permiso de conducir de la clase B','permiso de conducir de la clase C')],'2026-11-30T00:00:00Z'));
});
