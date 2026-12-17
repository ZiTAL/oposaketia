import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLeaburuAdmin2022} from '../scripts/scrapers/leaburu-admin-2022';

const bases='AYUNTAMIENTO DE LEABURU Número de plazas: 1. Grupo: C1. Perfil lingüístico: 3. Titulación: Bachiller o el título de Técnico o equivalente. Sistema de selección: Concurso.';
const correction='Corrección de errores encomienda de gestión a la Diputación Foral de Gipuzkoa';
const boe='BOE-A-2023-12703 Una plaza de Administrativo veinte días hábiles';
const hashes=[
  '5abdd254dfa04c9989932e2d7c20c65d9ed1e7e1cac4b7dd0f2b4bedea4cbaec',
  '978f325c758a2aef64d5a70a6e8e309c23b79df4979f8d2f1f12cb6cc6a2f069',
  'f6ce187d5a4d1ee4bea1cc055955b0623717c532e22201f0d9b6ced8a29d4628',
];
const parse=(b=bases,c=correction,e=boe,h=hashes)=>parseLeaburuAdmin2022(b,h[0],c,h[1],e,h[2],'2026-12-17T00:00:00Z');

test('Leaburu historical call preserves published terms and limits',()=>{
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Leaburu');
  assert.equal(call.places,1);
  assert.equal(call.group,'C1');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-medio']);
  assert.equal(call.language?.level,'C1');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,3);
});

test('Leaburu parser rejects changed or unrelated evidence',()=>{
  assert.throws(()=>parse(bases,correction,boe,['0'.repeat(64),...hashes.slice(1)]));
  assert.throws(()=>parse(bases.replace('Grupo: C1.','Grupo: C2.')));
  assert.throws(()=>parse(bases,correction.replace('encomienda de gestión','otro asunto')));
  assert.throws(()=>parse(bases,correction,boe.replace('veinte días hábiles','otro plazo')));
});
