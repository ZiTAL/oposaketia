import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAsparrenaSecretary2024} from '../scripts/scrapers/asparrena-secretary-2024';

const text=`miércoles, 3 de julio de 2024 • Núm. 74
AYUNTAMIENTO DE ASPARRENA
Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo
mediante nombramiento interino
Perfil Lingüístico: 3
Tener el permiso de conducción B`;
const sha='e702d4c591efd92610f096f36380113bbc921facf4234be546d093ed3d0cb01a';

test('Asparrena historical pool retains the official bases and no calculated deadline or guaranteed appointment',()=>{
  const call=parseAsparrenaSecretary2024(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Asparrena');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,0);
  assert.equal(call.documents[0].url,BASES);
});

test('Asparrena source refuses changed or unrelated documents',()=>{
  assert.throws(()=>parseAsparrenaSecretary2024(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseAsparrenaSecretary2024(text.replace('ASPARRENA','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
