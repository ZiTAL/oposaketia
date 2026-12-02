import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BON,parseUjueServices2024} from '../scripts/scrapers/ujue-services-2024';

const topics=['Reglas básicas de aritmética y geometría',...Array.from({length:13},(_,i)=>`Materia ${i+2}`),'Seguridad vial: primeros auxilios'];
const html=`<h2>BOLETÍN Nº 176 - 29 de agosto de 2024</h2><p class="a-denominacion">UJUÉ</p>
<p>El Pleno del ayuntamiento de Ujué / Uxue, en sesión celebrada el 1 de agosto de 2024 aprobó una plaza de empleado de servicios múltiples en régimen laboral fijo.</p>
<p>servicios múltiples, grupo D. Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente.</p>
<p>Hallarse en posesión del permiso de conducir B1.</p>
<p>Las solicitudes se presentarán en el plazo de treinta días naturales contados a partir del siguiente al de la publicación.</p>
<p>ANEXO II.–TEMARIO</p>${topics.map((topic,i)=>`<p>${i+1}.–${topic}</p>`).join('')}<p>Nota: Todas las materias</p>`;

test('Ujué call keeps the published B1 requirement and fifteen ordered topics',()=>{
  const call=parseUjueServices2024(html,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Ujué / Uxue');
  assert.equal(call.places,1);assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.requirements,[
    'Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente.',
    'Permiso de conducir B1.',
  ]);
  assert.equal(call.topics.length,15);
  assert.deepEqual(call.documents.map(document=>document.url),[BON]);
});

test('Ujué call rejects changed identity, B1 requirement or syllabus order',()=>{
  assert.throws(()=>parseUjueServices2024(html.replace('a-denominacion">UJUÉ','a-denominacion">OTRO'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseUjueServices2024(html.replace('conducir B1','conducir B'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseUjueServices2024(html.replace('14.–Materia 14','16.–Materia 14'),'2026-12-02T00:00:00Z'));
});
