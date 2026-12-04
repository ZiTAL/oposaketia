import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAyalaSecretary2024} from '../scripts/scrapers/ayala-secretary-2024';

const text=`lunes, 1 de julio de 2024 • Núm. 73
AYUNTAMIENTO DE AYALA
secretaría-intervención del Ayuntamiento de Ayala
La formación de la bolsa de trabajo no implica necesariamente que se vaya a realizar un nombramiento interino
Perfil lingüístico: 4 (C2) sin fecha de preceptividad
Plazo de presentación de solicitudes: cinco (5) días hábiles`;
const sha='4c0e5398591a49793681e6e7a7ddc45da6301095277433e1a8f7615709f3fa28';

test('Ayala historical pool preserves official requirements and relative deadline',()=>{
  const call=parseAyalaSecretary2024(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Ayala');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.language,null);
  assert.equal(call.languageStatus,'known');
  assert.doesNotMatch(call.requirements.join(' '),/C2|permiso de conducción/i);
  assert.match(call.description,/C2.*mérito/);
  assert.equal(call.documents[0].url,BASES);
});

test('Ayala source rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseAyalaSecretary2024(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseAyalaSecretary2024(text.replace('AYUNTAMIENTO DE AYALA','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
