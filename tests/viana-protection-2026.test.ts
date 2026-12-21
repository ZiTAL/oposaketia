import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseVianaProtection2026,VIANA_BASES} from '../scripts/scrapers/viana-protection-2026';

const html=`<h2>BOLETÍN Nº 206 - 15 de octubre de 2026</h2><p class="a-denominacion">VIANA</p>
<p>concurso-oposición de dos plazas de auxiliar de protección ciudadana</p>
<li>1 plaza en el turno libre.</li><li>1 plaza en el turno de promoción.</li>
<p>graduado escolar, graduado en ESO, formación profesional de primer grado o equivalente</p>
<p>Estar en posesión del permiso de conducir clase B.</p>
<p>veinte días naturales contados a partir del día siguiente al de su publicación</p>
<p>ANEXO II.–TEMARIO</p>${Array.from({length:10},(_,i)=>`<p>${i+1}.–Tema verificado ${i+1}</p>`).join('')}
<p>Código del anuncio: L2612909</p>`;
const detail=`<div class="mt-3"><a href="${VIANA_BASES}">Convocatoria</a>Plazo presentación de instancias: del 16-10-2026 al 4-11-2026.</div>`;

test('Viana keeps the ten official topics and separate open and promotion turns',()=>{
  const call=parseVianaProtection2026(html,detail,'2026-12-21T00:00:00Z');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-11-04');
  assert.equal(call.topics.length,10);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.deepEqual(call.documents.map(document=>document.url),[VIANA_BASES]);
});

test('Viana rejects a changed employer or missing open turn',()=>{
  assert.throws(()=>parseVianaProtection2026(html.replace('>VIANA<','>OTRO<'),detail,'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseVianaProtection2026(html.replace('1 plaza en el turno libre.','2 plazas en el turno libre.'),detail,'2026-12-21T00:00:00Z'));
  assert.throws(()=>parseVianaProtection2026(html,detail.replace('4-11-2026','5-11-2026'),'2026-12-21T00:00:00Z'));
});
