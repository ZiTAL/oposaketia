import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_HASH,BON,parseTulebrasServices2024} from '../scripts/scrapers/tulebras-services-2024';

const topics=['Tulebras: población y geografía',...Array.from({length:16},(_,i)=>`Materia ${i+2}`),'Seguridad vial: primeros auxilios'];
const html=`<h2>BOLETÍN Nº 150 - 23 de julio de 2024</h2><p class="a-denominacion">TULEBRAS</p>
<p>Mediante decreto de alcaldía del Ayuntamiento de Tulebras, firmado el 25 de junio de 2024 ha quedado aprobada la convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado de servicios múltiples, en régimen laboral fijo y nivel D.</p>
<p>Estar en posesión del título de graduado en E.S.O, Graduado escolar, formación profesional de grado medio o equivalente.</p>
<p>Estar en posesión del permiso de conducir clase B.</p>
<p>Solicitudes en el plazo de quince días naturales contados a partir del día siguiente al de su publicación.</p>
<p>ANEXO II.–TEMARIO</p>${topics.map((topic,i)=>`<p>${i+1}.–${topic}</p>`).join('')}<p>Nota: Todas las materias</p>`;

test('Tulebras call retains its published requirements, topics and official documents',()=>{
  const call=parseTulebrasServices2024(html,BASES_HASH,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Tulebras');
  assert.equal(call.places,1);assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.topics.length,18);
  assert.deepEqual(call.documents.map(document=>document.url),[BON,BASES]);
});

test('Tulebras call rejects changed identity, syllabus or municipal PDF',()=>{
  assert.throws(()=>parseTulebrasServices2024(html.replace('a-denominacion">TULEBRAS','a-denominacion">OTRO'),BASES_HASH,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseTulebrasServices2024(html.replace('18.–Seguridad vial','18.–Otra materia'),BASES_HASH,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseTulebrasServices2024(html,'0'.repeat(64),'2026-12-02T00:00:00Z'));
});
