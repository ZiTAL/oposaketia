import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseArtziniegaSecretary2024} from '../scripts/scrapers/artziniega-secretary-2024';

const text=`miércoles, 17 de julio de 2024 • Núm. 80
AYUNTAMIENTO DE ARTZINIEGA
Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo
Perfil Lingüístico: 4 (C2) con fecha de preceptividad vencida
Tener el permiso de conducción B
en el plazo de diez días hábiles`;
const sha='ab9658cfb82cc6b64fa19885a3ccf2231b3106a90a77933dbc85435a89b204ee';

test('Artziniega historical pool keeps its official bases, requirements and unknown absolute deadline',()=>{
  const call=parseArtziniegaSecretary2024(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Artziniega');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.doesNotMatch(call.requirements.join(' '),/C2/);
  assert.match(call.description,/C2/);
  assert.equal(call.documents[0].url,BASES);
});

test('Artziniega source refuses changed or unrelated documents',()=>{
  assert.throws(()=>parseArtziniegaSecretary2024(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseArtziniegaSecretary2024(text.replace('ARTZINIEGA','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
