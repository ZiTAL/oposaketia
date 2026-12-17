import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseErrezilServices2022} from '../scripts/scrapers/errezil-services-2022';

const bases='AYUNTAMIENTO DE ERREZIL Se convoca 1 plaza de la categoría laboral operario de servicios Certificado de Escolaridad o equivalente. perfil lingüístico 2 Permiso de conducir B1 El sistema de selección será el de concurso';
const boe='BOE-A-2023-12557 Una plaza de Operario de Servicios veinte días hábiles';
const basesHash='b9b85122f2c39b6ab8c4c727729166f6530ed84d9d4cd94861181d98046c996d';
const boeHash='f68cfd5c02cfd5cf9c2a376122a3c9b05e9a2df4c50fd742796433f58b7401f4';
const now='2026-12-17T00:00:00.000Z';

test('Errezil historical call records only verified terms and official documents',()=>{
  const call=parseErrezilServices2022(bases,basesHash,boe,boeHash,now);
  assert.equal(call.organization,'Ayuntamiento de Errezil');
  assert.equal(call.places,1);
  assert.equal(call.group,'E');
  assert.equal(call.language?.level,'B2');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
});

test('Errezil rejects altered official documents or missing source facts',()=>{
  assert.throws(()=>parseErrezilServices2022(bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseErrezilServices2022(bases,basesHash,boe,'0'.repeat(64),now));
  assert.throws(()=>parseErrezilServices2022(bases.replace('Permiso de conducir B1',''),basesHash,boe,boeHash,now));
  assert.throws(()=>parseErrezilServices2022(bases,basesHash,boe.replace('veinte días hábiles',''),boeHash,now));
});
