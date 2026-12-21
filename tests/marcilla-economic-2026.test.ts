import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MARCILLA_BASES,parseMarcillaEconomic2026} from '../scripts/scrapers/marcilla-economic-2026';

const now='2026-12-21T00:00:00Z';
const title='Oposición de una plaza de técnico/a de grado medio del Área Económica';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 226 - 12 de noviembre de 2026</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">MARCILLA</p><p><a href="${MARCILLA_BASES}">${title}</a></p></div>`;
const topics=Array.from({length:35},(_,i)=>`<p class="foral-normal">Tema ${i+1}.–Materia ${i+1}.</p>`).join('');
const article=`<h2>BOLETÍN Nº 226 - 12 de noviembre de 2026</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">MARCILLA</p><p class="a-titulo">${title}</p><p class="foral-normal">1.1. Es objeto de la presente convocatoria la provisión definitiva de una plaza de técnico/a de grado medio del Área Económica del Ayuntamiento de Marcilla, en régimen funcionarial, plaza 01-06.</p><p class="foral-normal">2.–Requisitos de las personas aspirantes.</p><p class="foral-normal">Estar en posesión del título de diplomado/a o graduado/a universitario/a en Administración y Dirección de Empresas, o equivalente.</p><p class="foral-normal">3.–Solicitudes. El plazo de treinta días naturales desde el día siguiente a la publicación.</p><p class="foral-normal">ANEXO II.–TEMARIO</p>${topics}`;

test('Marcilla imports only its identified BON call, bases and 35 syllabus topics',()=>{
  const call=parseMarcillaEconomic2026(summary,article,now);
  assert.equal(call.sourceId,'marcilla-economic-2026');
  assert.equal(call.sourceUrl,MARCILLA_BASES);
  assert.equal(call.organization,'Ayuntamiento de Marcilla');
  assert.equal(call.places,1);assert.equal(call.group,'B');
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['ade']);
  assert.equal(call.topics.length,35);assert.equal(call.syllabusUrl,MARCILLA_BASES);
  assert.equal(call.documents[0].url,MARCILLA_BASES);
  assert.throws(()=>parseMarcillaEconomic2026(summary.replace('MARCILLA','PERALTA'),article,now));
  assert.throws(()=>parseMarcillaEconomic2026(summary,article.replace('MARCILLA</p>','PERALTA</p>'),now));
  assert.throws(()=>parseMarcillaEconomic2026(summary,article.replace('plaza 01-06','plaza 01-07'),now));
  assert.throws(()=>parseMarcillaEconomic2026(summary,article.replace('Tema 35.','Tema 36.'),now));
});
