import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OLZA_BASES,parseOlzaGardening2025} from '../scripts/scrapers/olza-gardening-2025';

const topics=Array.from({length:10},(_,index)=>`<p>${index+1}. Tema ${index+1} publicado.</p>`).join('');
const bases=`<h2>BOLETÍN Nº 159 - 11 de agosto de 2025</h2>
<p class="a-denominacion">CENDEA DE OLZA</p>
<p>una plaza del puesto de trabajo de servicios múltiples-jardinería al servicio del Ayuntamiento de Cendea de Olza / Oltza Zendea, en régimen laboral fijo</p>
<p>por turno libre</p><p>encuadrado en el nivel o grupo D</p>
<p>título de graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente</p>
<p>permiso de conducir vehículos de la clase B</p>
<p>20 días naturales contados a partir del día siguiente</p>
<p>ANEXO II.–TEMARIO</p>${topics}`;

test('imports the verified historical Olza call and its ten BON topics',()=>{
  const call=parseOlzaGardening2025(bases,'2026-12-02T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.topics.length,10);
  assert.equal(call.documents[0].url,OLZA_BASES);
  assert.throws(()=>parseOlzaGardening2025(bases.replace('CENDEA DE OLZA','ODIETA'),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseOlzaGardening2025(bases.replace('10. Tema','11. Tema'),'2026-12-02T00:00:00Z'));
});
