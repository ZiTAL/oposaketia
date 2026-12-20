import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBarillasServices2024} from '../scripts/scrapers/barillas-services-2024';

const title='Convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado de servicios múltiples';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 221 - 31 de octubre de 2024</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">BARILLAS</p><p><a href="/es/anuncio/-/texto/2024/221/35">${title}</a></p></div>`;
const facts=[
  '1.1. Es objeto de la presente convocatoria, la provisión, mediante concurso-oposición, de una plaza de empleado de servicios múltiples al servicio del ayuntamiento de Barillas, en régimen funcionarial y nivel D.',
  '2.–Requisitos.',
  '–Estar en posesión del título de graduado en E.S.O, Graduado escolar, formación profesional de grado medio o equivalente.',
  '–Estar en posesión del permiso de conducir clase B.',
  'La presentación de solicitudes de participación en la convocatoria deberá realizarse en el plazo de quince días naturales contados a partir del día siguiente al de su publicación.',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:19},(_,i)=>`${i+1}.–${i===0?'Barillas:':i===18?'Piscinas municipales:':'Materia'} tema ${i+1}.`),
];
function article(paragraphs=facts){return `<h2>BOLETÍN Nº 221 - 31 de octubre de 2024</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">BARILLAS</p><p class="a-titulo">${title}</p>${paragraphs.map(p=>`<p class="foral-normal">${p}</p>`).join('')}`;}

test('Barillas historical call uses its official bases and rejects changed requirements or syllabus',()=>{
  const call=parseBarillasServices2024(summary,article(),'2026-12-20T00:00:00Z');
  assert.equal(call.sourceId,'barillas-services-2024');
  assert.equal(call.organization,'Ayuntamiento de Barillas');
  assert.equal(call.places,1);
  assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,19);
  assert.ok(call.requirements.some(row=>row.includes('clase B')));
  assert.throws(()=>parseBarillasServices2024(summary,article(facts.map(p=>p.replace('clase B','clase C'))),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseBarillasServices2024(summary,article(facts.slice(0,-1)),'2026-12-20T00:00:00Z'));
});
