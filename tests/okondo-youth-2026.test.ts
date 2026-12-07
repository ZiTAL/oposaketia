import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseOkondoYouth2026} from '../scripts/scrapers/okondo-youth-2026';

const notice=`PLAN DE CONTRATACIÓN LOCAL PARA JÓVENES
Se ha remitido a Lanbide-Servicio Vasco de Empleo oferta para la contratación de 3 personas para trabajos de mantenimiento y mejora del entorno urbano, parque y jardines (jardinera/o) y 1 persona de apoyo a oficinas municipales (auxiliar administrativa/o).
En ambos casos, deberán ser mayores de 16 años y menores de 30 años y tener un ciclo formativo de grado medio, superior o bachillerato.
El plazo finaliza el 25 de noviembre.
Okondo, 13 de noviembre de 2026.`;
const sha='61c26de1c3154683227ecc819909b79aa43294fd02f3ce4dcce03f1ab3f460a7';

test('Okondo keeps the two expired roles and their headcounts distinct',()=>{
  const calls=parseOkondoYouth2026(notice,sha,'2026-12-07T00:00:00Z');
  assert.deepEqual(calls.map(call=>call.places),[3,1]);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.ok(calls.every(call=>call.status==='Cerrada' && call.deadline==='2026-11-25'));
  assert.ok(calls.every(call=>call.documents[0].url===NOTICE && call.topics.length===0));
});

test('Okondo rejects altered or unrelated official evidence',()=>{
  assert.throws(()=>parseOkondoYouth2026(notice,'0'.repeat(64),'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseOkondoYouth2026(notice.replace('3 personas','2 personas'),sha,'2026-12-07T00:00:00Z'));
});
