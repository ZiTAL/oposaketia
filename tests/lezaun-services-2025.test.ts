import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLezaunServices2025,LEZAUN_BASES} from '../scripts/scrapers/lezaun-services-2025';

const bases=`<h2>BOLETÍN Nº 246 - 11 de diciembre de 2025</h2><p class="a-denominacion">LEZAUN</p>
<p>una plaza de empleado de servicios múltiples y enterrador al servicio del Ayuntamiento de Lezaun</p>
<p>una plaza a jornada completa en la modalidad de contrato relevo, con retribuciones correspondientes al nivel D</p>
<p>Graduado Escolar, Formación Profesional de primer grado o equivalente. Carnet de conducir tipo B.</p>
<p>20 días naturales, contados a partir del día siguiente al de la publicación</p>
<p>ANEXO II.–TEMARIO</p>
${Array.from({length:10},(_,i)=>`<p>Tema ${i+1}.–${i===0?'El término municipal de Lezaun':i===9?'Conocimientos de jardinería y trabajos forestales':'Materia oficial '+(i+1)}.</p>`).join('')}
<p>Código del anuncio: L2515370</p>`;
const appointment=`<h2>BOLETÍN Nº 52 - 12 de marzo de 2026</h2><p class="a-denominacion">LEZAUN</p>
<p>cuya convocatoria fue publicada en el Boletín Oficial de Navarra número 246, de 11 de diciembre de 2025, acordó el nombramiento</p>`;

test('Lezaun retains the ten published topics and closes the appointed call',()=>{
  const call=parseLezaunServices2025(bases,appointment,'2026-12-01T00:00:00.000Z');
  assert.equal(call.organization,'Ayuntamiento de Lezaun');
  assert.equal(call.places,1);
  assert.equal(call.group,'D');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.topics.length,10);
  assert.equal(call.syllabusUrl,LEZAUN_BASES);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.ok(call.requirements.includes('Permiso de conducir B.'));
  assert.equal(call.documents[0].url,LEZAUN_BASES);
  assert.throws(()=>parseLezaunServices2025(bases.replace('Carnet de conducir tipo B','Carnet de conducir tipo A'),appointment,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLezaunServices2025(bases.replace('Tema 10','Tema 11'),appointment,'2026-12-01T00:00:00.000Z'));
  assert.throws(()=>parseLezaunServices2025(bases,appointment.replace('LEZAUN','LEZO'),'2026-12-01T00:00:00.000Z'));
});
