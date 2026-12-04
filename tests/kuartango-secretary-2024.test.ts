import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseKuartangoSecretary2024} from '../scripts/scrapers/kuartango-secretary-2024';

const text=`viernes, 7 de junio de 2024 • Núm. 64
AYUNTAMIENTO DE KUARTANGO
Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo
Perfil Lingüístico: 4 (C2) sin fecha de preceptividad
Tener el permiso de conducción B
plazo de diez días hábiles`;
const sha='802f7e5fd3bd44aee2663d7b88f3abc296c6fcd6f27db209aa992826cef87fa2';

test('Kuartango historical pool retains the official bases and no inferred deadline or appointment',()=>{
  const call=parseKuartangoSecretary2024(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Kuartango');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,0);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.language,null);
});

test('Kuartango source refuses changed or unrelated documents',()=>{
  assert.throws(()=>parseKuartangoSecretary2024(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseKuartangoSecretary2024(text.replace('KUARTANGO','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
