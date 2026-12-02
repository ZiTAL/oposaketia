import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseOliteMusic2023} from '../scripts/scrapers/olite-music-2023';

const html=`<body>El Ayuntamiento de Olite/Eriberri convoca. Presentación hasta el miércoles 20 de septiembre.
  <a href="${BASES}">Bases de la convocatoria</a></body>`;
const bases='AYUNTAMIENTO DE O L I T E - ERRIBERRI ESCUELA MUNICIPAL DE MÚSICA JESÚS GARCÍA LEOZ 1.TROMPETA 2.GAITA Y TAMBOR';
const hash='2410e8a04da56b7ad2033b2f1bc42ca1f1a49167af753485d8780511ae481aa7';

test('Olite music notice yields separate closed lists without invented places',()=>{
  const calls=parseOliteMusic2023(html,bases,hash,'2026-12-02T00:00:00Z');
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.deadline),['2023-09-20','2023-09-20']);
  assert.deepEqual(calls.map(call=>call.places),[null,null]);
  assert.deepEqual(calls.map(call=>call.status),['Cerrada','Cerrada']);
  assert.notEqual(calls[0].educationText,calls[1].educationText);
  assert(calls.every(call=>call.documents[0]?.url===BASES&&call.topics.length===0));
});

test('Olite music notice rejects changed or unlinked bases',()=>{
  assert.throws(()=>parseOliteMusic2023(html,bases,'0'.repeat(64),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseOliteMusic2023(html.replace(BASES,'https://example.org/bases.pdf'),bases,hash,'2026-12-02T00:00:00Z'));
});
