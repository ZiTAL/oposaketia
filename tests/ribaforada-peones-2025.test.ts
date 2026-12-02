import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseRibaforadaPeones2025} from '../scripts/scrapers/ribaforada-peones-2025';

const text=`20 de enero de 2025, se han aprobado las Bases de la convocatoria para la selección de cuatro peones.
cuatro puestos de trabajo de peones, en régimen laboral temporal, en el Ayuntamiento de Ribaforada.
La selección se efectúa hasta un máximo de cuatro.
Estar desempleadas e inscritas como demandantes de empleo en la oficina de empleo de Tudela.
Residir en Ribaforada. Tener carné de conducir clase B.
Fecha tope para inscribirse en la oficina de empleo: 24 de enero de 2025.
Solicitudes hasta antes de las 14:00 del martes 5 de febrero de 2025.
Anexo II: Temario. 8.- Primeros auxilios o curas.`;
const digest='62058cbb2b05fa7149e73c12f22cc6b5cf76bd3790654d7f0ae6214e768038af';

test('Ribaforada: operative clauses determine four posts and municipal deadline',()=>{
  const call=parseRibaforadaPeones2025(text,digest,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Ribaforada');
  assert.equal(call.places,4);
  assert.equal(call.deadline,'2025-02-05');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,call.documents[0]?.url);
});

test('Ribaforada: changed bases or missing operative count stop extraction',()=>{
  assert.throws(()=>parseRibaforadaPeones2025(text,'0'.repeat(64),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseRibaforadaPeones2025(text.replace('cuatro puestos','seis puestos'),digest,'2026-12-02T00:00:00Z'));
});
