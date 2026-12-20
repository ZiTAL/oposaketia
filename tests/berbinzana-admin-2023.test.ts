import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBerbinzanaAdmin2023} from '../scripts/scrapers/berbinzana-admin-2023';

const title='Convocatoria mediante oposición de una plaza de auxiliar administrativo/a, así como la creación de una relación de personas aspirantes para la contratación temporal';
const summary=`<div><p id="numero_boletin">BOLETÍN Nº 233 - 9 de noviembre de 2023</p><p class="b-ambito">2. Administración Local de Navarra</p><p class="b-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="b-denominacion">BERBINZANA</p><p><a href="/es/anuncio/-/texto/2023/233/10">${title}</a></p></div>`;
const facts=[
  '1.1. Es objeto de la presente convocatoria, la provisión, mediante oposición, de una plaza de auxiliar administrativo/a en régimen laboral fijo, nivel D, al servicio del Ayuntamiento de Berbinzana.',
  'Base 2. Requisitos. –Hallarse en posesión del título de Bachiller, Formación Profesional de grado medio o equivalente.',
  'Base 3. Solicitudes. La presentación de solicitudes de participación en la convocatoria deberá realizarse en el plazo de treinta días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.',
  'ANEXO II.–TEMARIO',
  ...Array.from({length:16},(_,i)=>`Tema ${i+1}.–${i===0?'Los interesados':i===15?'Conceptos elementales':'Materia'} de prueba.`),
];
const article=(rows=facts)=>`<h2>BOLETÍN Nº 233 - 9 de noviembre de 2023</h2><p class="a-ambito">2. Administración Local de Navarra</p><p class="a-seccion">2.1. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-denominacion">BERBINZANA</p><p class="a-titulo">${title}</p>${rows.map(row=>`<p class="foral-normal">${row}</p>`).join('')}`;
const correction=(education='Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o título declarado equivalente')=>`<h2>BOLETÍN Nº 259 - 15 de diciembre de 2023</h2><p class="a-denominacion">BERBINZANA</p><p class="a-titulo">Corrección de errores de la convocatoria mediante oposición de una plaza de auxiliar administrativo/a</p><p class="foral-normal">Advertido error en el anuncio publicado en el Boletín Oficial de Navarra número 233, de 9 de noviembre de 2023. Donde dice: Bachiller. Debe decir: Hallarse en posesión del título de ${education}.</p>`;

test('Berbinzana historical call applies the official correction and validates the syllabus',()=>{
  const call=parseBerbinzanaAdmin2023(summary,article(),correction(),'2026-12-20T00:00:00Z');
  assert.equal(call.sourceId,'berbinzana-admin-2023');
  assert.equal(call.organization,'Ayuntamiento de Berbinzana');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.group,'D');
  assert.equal(call.places,1);
  assert.equal(call.topics.length,16);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.ok(call.educationText?.includes('Graduado en ESO'));
  assert.equal(call.documents.length,2);
  assert.throws(()=>parseBerbinzanaAdmin2023(summary,article(),correction('Bachiller'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseBerbinzanaAdmin2023(summary,article(facts.slice(0,-1)),correction(),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseBerbinzanaAdmin2023(summary.replace('BERBINZANA','OTRA ENTIDAD'),article(),correction(),'2026-12-20T00:00:00Z'));
});
