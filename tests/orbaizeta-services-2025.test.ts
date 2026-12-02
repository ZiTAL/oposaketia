import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ORBAIZETA_BASES,parseOrbaizetaServices2025} from '../scripts/scrapers/orbaizeta-services-2025';

const topics=Array.from({length:20},(_,index)=>`<p>Tema ${index+1}.–Materia publicada.</p>`).join('');
const bases=`<h2>BOLETÍN Nº 202 - 9 de octubre de 2025</h2>
<p class="a-denominacion">ORBAIZETA</p>
<p>una plaza de persona empleada de servicios múltiples, en régimen funcionarial al servicio del Ayuntamiento de Orbaizeta</p>
<p>retribuciones del nivel D</p>
<p>título de Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente</p>
<p>carnet de conducir vehículos de la clase B</p>
<p>treinta días naturales contados a partir del siguiente al de la publicación</p>
<p>ANEXO II.–TEMARIO</p>${topics}<p>Nota: legislación vigente.</p><p>ANEXO III.–BAREMO</p>`;

test('imports only the verified Orbaizeta call and its twenty BON topics',()=>{
  const call=parseOrbaizetaServices2025(bases,'2026-12-02T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.equal(call.topics.length,20);
  assert.equal(call.documents[0].url,ORBAIZETA_BASES);
  assert.throws(()=>parseOrbaizetaServices2025(bases.replace('ORBAIZETA','ORBARA'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseOrbaizetaServices2025(bases.replace('Tema 20.','Tema 21.'),'2026-12-02T00:00:00Z'));
});
