import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseYesaServices2026,YESA_BASES} from '../scripts/scrapers/yesa-services-2026';

const topics=Array.from({length:15},(_,i)=>`<p>Tema ${i+1}.–Materia publicada.</p>`).join('');
const html=`<h2>BOLETÍN Nº 57 - 20 de marzo de 2026</h2><p class="a-denominacion">YESA</p>
<p>Ayuntamiento de Yesa aprobó las bases de la convocatoria mediante concurso-oposición de una plaza de servicios múltiples</p>
<p>en régimen funcionarial, de una plaza de peón de servicios múltiples, de la brigada municipal, nivel D, a jornada completa</p>
<p>Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente</p>
<p>f) Hallarse en posesión del carnet de conducir clase B.</p>
<p>dentro del plazo de 20 días naturales, contados a partir del siguiente de la publicación de la convocatoria en el Boletín Oficial de Navarra</p>
<p>ANEXO II.–TEMARIO</p>${topics}<p>Código del anuncio: L2603114</p>`;

test('imports Yesa municipal call and rejects changed official bases',()=>{
  const call=parseYesaServices2026(html,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Yesa');
  assert.equal(call.places,1);assert.equal(call.group,'D');
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.topics.length,15);assert.equal(call.documents[0].url,YESA_BASES);
  assert.throws(()=>parseYesaServices2026(html.replace('YESA</p>','VALENCIA</p>'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseYesaServices2026(html.replace('carnet de conducir clase B','carnet de conducir clase C'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseYesaServices2026(html.replace('Tema 15.','Tema 16.'),'2026-12-02T00:00:00Z'));
});
