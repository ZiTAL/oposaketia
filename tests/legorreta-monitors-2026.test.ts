import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseLegorretaMonitors2026} from '../scripts/scrapers/legorreta-monitors-2026';

const text=`AYUNTAMIENTO DE LEGORRETA EK\\CV GAO-I-2026-01730
Bases reguladoras para la contratación de monito-
contratación laboral-temporal a través del sistema de concurso-
El plazo de presentación de las instancias será del 13 al 20
Bachille- nivel B-2 número de plazas`;
const sha='9c369c856027a56a464cee7718cc248439011c4f05cc707305f454a0c6aa68d6';
const now='2026-12-17T00:00:00Z';

test('Legorreta imports only the closed 2026 summer-monitor call with its official bases',()=>{
  const call=parseLegorretaMonitors2026(text,sha,now);
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2026-04-20');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
});

test('Legorreta rejects a changed or unrelated bulletin',()=>{
  assert.throws(()=>parseLegorretaMonitors2026(text,'0'.repeat(64),now));
  assert.throws(()=>parseLegorretaMonitors2026(text.replace('AYUNTAMIENTO DE LEGORRETA','AYUNTAMIENTO DE OTRO'),sha,now));
});
