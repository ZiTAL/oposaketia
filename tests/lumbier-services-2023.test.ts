import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,NOTICE,parseLumbierServices2023} from '../scripts/scrapers/lumbier-services-2023';

const html=`<main><h1>Convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado/a de servicios múltiples</h1><a href="${BASES}">Convocatoria</a></main>`;
const topics=Array.from({length:15},(_,index)=>`Tema ${index+1}.- ${index===0?'Lumbier: Población y geografía':index===14?'Plantaciones de árboles, arbustos, setos':`Materia ${index+1}`}.`).join('\n');
const pdf=`Convocatoria para la constitución de una relación de aspirantes al desempeño, mediante contratación temporal del puesto de trabajo de servicios múltiples nivel C para el Ayuntamiento de Lumbier.
Es objeto de la presente convocatoria constituir una relación de aspirantes a desempeñar el puesto de trabajo de servicios múltiples, nivel C.
Hallarse en posesión, como mínimo del título de Bachillerato, Formación Profesional de segundo grado o equivalente.
Estar en posesión del permiso de conducir vehículos de la clase B.
El plazo de presentación de instancias hasta las 14:00 horas del día 29 de agosto de 2023.
ANEXO II
TEMARIO
${topics}
ANEXO III: BAREMO DE MÉRITOS`;
const now='2026-12-21T06:00:00Z';

test('imports the municipal temporary list with the published deadline, qualifications and syllabus',()=>{
  const call=parseLumbierServices2023(html,pdf,BASES_SHA256,now);
  assert.equal(call.organization,'Ayuntamiento de Lumbier');
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2023-08-29');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(call.requirements,['Bachillerato, Formación Profesional de segundo grado o equivalente','Permiso de conducir vehículos de la clase B.']);
  assert.equal(call.topics.length,15);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[NOTICE,BASES]);
});

test('rejects altered municipal identity, bases link, hash and syllabus',()=>{
  assert.throws(()=>parseLumbierServices2023(html.replace('una plaza de empleado/a','dos plazas de empleado/a'),pdf,BASES_SHA256,now));
  assert.throws(()=>parseLumbierServices2023(html.replace(BASES,'https://lumbier.com/other.pdf'),pdf,BASES_SHA256,now));
  assert.throws(()=>parseLumbierServices2023(html,pdf,'0'.repeat(64),now));
  assert.throws(()=>parseLumbierServices2023(html,pdf.replace('Tema 15.-','Tema 16.-'),BASES_SHA256,now));
});
