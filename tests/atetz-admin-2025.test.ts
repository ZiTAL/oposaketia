import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ATETZ_BASES,parseAtetzAdmin2025} from '../scripts/scrapers/atetz-admin-2025';

const topics=Array.from({length:14},(_,i)=>`<p>${i+1}.–Materia publicada.</p>`).join('');
const html=`<h2>BOLETÍN Nº 171 - 28 de agosto de 2025</h2><p class="a-denominacion">ATETZ</p>
<p>una plaza de oficial administrativo/a del Ayuntamiento de Atetz en régimen funcionarial</p>
<p>una plaza de puesto de trabajo de oficial administrativo/a, en régimen funcionarial y nivel C</p>
<p>título de Bachiller, Formación profesional de segundo grado o equivalente a alguno de los anteriores</p>
<p>nivel C1 de euskera</p>
<p>en el plazo de veinte días naturales, contados a partir del siguiente al de publicación de esta convocatoria en el Boletín Oficial de Navarra</p>
<p>ANEXO II.–TEMARIO</p>${topics}<p>ANEXO III.–NORMAS DE GESTIÓN DE LAS LISTAS DE CONTRATACIÓN</p><p>Código del anuncio: L2510921</p>`;

test('imports only the verified Atetz call and rejects changed bases',()=>{
  const call=parseAtetzAdmin2025(html,'2026-12-20T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Atetz');
  assert.equal(call.places,1);assert.equal(call.group,'C');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.topics.length,14);assert.equal(call.documents[0].url,ATETZ_BASES);
  assert.throws(()=>parseAtetzAdmin2025(html.replace('ATETZ</p>','AYEGUI</p>'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseAtetzAdmin2025(html.replace('nivel C1 de euskera','nivel B2 de euskera'),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseAtetzAdmin2025(html.replace('14.–','15.–'),'2026-12-20T00:00:00Z'));
});
