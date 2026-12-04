import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOE,BASES,parseCampezoOperario2026} from '../scripts/scrapers/campezo-operario-2026';

const bases=`AYUNTAMIENTO DE CAMPEZO 2026-01079 una plaza de operario/a
Titulación: certificado escolaridad
Poseer el permiso de conducir tipo B
fecha de preceptividad a 31 de diciembre de 2027
Tema 10. Igualdad de género`;
const boe='<html><body>BOE-A-2026-9479 Una plaza de Operario veinte días naturales</body></html>';
const sha='3c117dfa9a008524d13b200a66e9f41436033e77491ceda592c161de71e8f6ec';

test('Campezo preserves the verified historical call and relative deadline',()=>{
  const call=parseCampezoOperario2026(bases,sha,boe,'2026-12-04T00:00:00Z');
  assert.equal(call.places,1);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.topics.length,10);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[1].url,BOE);
  assert.doesNotMatch(call.requirements.join(' '),/PL1/);
});

test('Campezo rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseCampezoOperario2026(bases,'0'.repeat(64),boe,'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseCampezoOperario2026(bases.replace('AYUNTAMIENTO DE CAMPEZO','OTRO'),sha,boe,'2026-12-04T00:00:00Z'));
});
