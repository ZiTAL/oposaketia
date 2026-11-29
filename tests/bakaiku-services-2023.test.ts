import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBakaikuServices2023} from '../scripts/scrapers/bakaiku-services-2023';

const now='2026-11-29T15:20:23Z';
const topics=Array.from({length:15},(_,i)=>`<p class="foral-texto">Tema ${i+1}.–${i===14?'Bakaiku':'Materia'}.</p>`).join('');
const html=`<p class="a-denominacion">BAKAIKU</p><p class="a-titulo">Convocatoria para la contratación de un puesto de trabajo de servicios múltiples</p><h2>BOLETÍN Nº 249 - 30 de noviembre de 2023</h2>
<p class="foral-texto">Contratación mediante concurso-oposición al servicio del Ayuntamiento de Bakaiku.</p>
<p class="foral-texto">Graduado Escolar, Formación Profesional de Primer Grado o equivalente.</p>
<p class="foral-texto">Estar en posesión del permiso de conducir vehículos de la clase B.</p>
<p class="foral-texto">El nivel de conocimiento exigido será el calificado como B2.</p>
<p class="foral-texto">Solicitudes en el plazo de 30 días naturales a partir del siguiente al de la publicación.</p>
<p class="foral-texto">ANEXO II.–TEMARIO</p>${topics}`;

test('Bakaiku reads the published syllabus and leaves the relative deadline unknown',()=>{
  const call=parseBakaikuServices2023(html,now);
  assert.equal(call.organization,'Ayuntamiento de Bakaiku');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,15);
  assert.equal(call.language?.level,'B2');
  assert.equal(call.documents[0].kind,'bases');
});

test('Bakaiku rejects changed issuer or missing syllabus',()=>{
  assert.throws(()=>parseBakaikuServices2023(html.replace('>BAKAIKU<','>ITURMENDI<'),now));
  assert.throws(()=>parseBakaikuServices2023(html.replace('Tema 15.','Tema 16.'),now));
});
