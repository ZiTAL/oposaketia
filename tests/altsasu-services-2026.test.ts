import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAltsasuServices2026,ALTSASU_BASES} from '../scripts/scrapers/altsasu-services-2026';

const sha256='39e954392101daee517cebcb770ac2a52c63450fc00c8e172adfa656b879dbca';
const text=`Expediente 279822R
El Ayuntamiento de Altsasu/Alsasua desea contratar a 8 personas desempleadas
Oficial u oficiala de servicios múltiples: Nº puestos: 4
Contrato temporal de 6 meses a jornada completa.
Peón o peona de servicios múltiples: Nº puestos: 4
Las inscripciones deberán realizarse con fecha límite el 31 de marzo de 2026`;

test('separates the two verified temporary roles and keeps the closed deadline',()=>{
  const calls=parseAltsasuServices2026(text,sha256,'2026-12-20T00:00:00Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.places),[4,4]);
  assert.deepEqual(calls.map(call=>call.group),['D','E']);
  assert.deepEqual(calls.map(call=>call.deadline),['2026-03-31','2026-03-31']);
  assert.ok(calls.every(call=>call.status==='Cerrada'&&call.topics.length===0));
  assert.ok(calls.every(call=>call.documents[0].url===ALTSASU_BASES));
  assert.match(calls[0].requirements.join(' '),/permiso B/);
  assert.doesNotMatch(calls[1].requirements.join(' '),/permiso B|EGB/);
  assert.throws(()=>parseAltsasuServices2026(text,'bad', '2026-12-20T00:00:00Z'));
  assert.throws(()=>parseAltsasuServices2026(text.replace('Nº puestos: 4','Nº puestos: 3'),sha256,'2026-12-20T00:00:00Z'));
});
