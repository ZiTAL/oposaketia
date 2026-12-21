import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseMelidaCulture2024} from '../scripts/scrapers/melida-culture-2024';

const title='Convocatoria para la provisión temporal, mediante concurso-oposición, de una plaza de gestor cultural, con funciones de coordinación deportiva';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 22 - 30 de enero de 2024</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">MÉLIDA</p><p><a href="/es/anuncio/-/texto/2024/22/13">${title}</a></p></div>`;
const facts=[
  'El Pleno del Ayuntamiento de Mélida aprobó la convocatoria.',
  '1.1. Es objeto de la presente convocatoria la provisión temporal, mediante concurso-oposición, de la plaza de gestor cultural (nivel B) del Ayuntamiento de Mélida con jornada parcial del 57,4%, con funciones de coordinación deportiva.',
  '2.3. Estar en posesión, o en condiciones de obtenerlo, de un título de Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente.',
  '3.2. El plazo de presentación será hasta el vigésimo día natural a partir del siguiente al de la publicación.',
  'ANEXO II.–TEMARIO',
  ...[1,2,3,4,5,6,7,11,12,13,14,15,16].map(n=>`Tema ${n}.–${n===1?'Diseño y difusión de proyectos culturales':n===11?'La red de teatros de Navarra':n===16?'Ley Foral 1/2019':'Materia cultural o deportiva'} y otros contenidos.`),
];
function article(paragraphs=facts){return `<h2>BOLETÍN Nº 22 - 30 de enero de 2024</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">MÉLIDA</p><p class="a-titulo">${title}</p>${paragraphs.map(p=>`<p class="foral-normal">${p}</p>`).join('')}`;}

test('Mélida historical call preserves only published syllabus entries and rejects changed bases',()=>{
  const call=parseMelidaCulture2024(summary,article(),'2026-12-21T00:00:00Z');
  assert.equal(call.sourceId,'melida-culture-2024');
  assert.equal(call.organization,'Ayuntamiento de Mélida');
  assert.equal(call.group,'B');assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.topics.length,13);
  assert.equal(call.topics.some(topic=>/^Tema (8|9|10)[.]/.test(topic)),false);
  assert.throws(()=>parseMelidaCulture2024(summary,article(facts.map(p=>p.replace('57,4%','100%'))),'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseMelidaCulture2024(summary,article(facts.slice(0,-1)),'2026-12-21T00:00:00Z'));
});
