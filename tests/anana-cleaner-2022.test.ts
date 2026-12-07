import {test} from 'node:test';
import assert from 'node:assert/strict';
import {APPOINTMENT,BASES,NOTICE,parseAnanaCleaner2022} from '../scripts/scrapers/anana-cleaner-2022';

const bases={text:'AYUNTAMIENTO DE AÑANA 2022-03531 1 plaza de limpiador/a Sin perfilar. Categoría: Limpiador/a. Titulación: certificado de escolaridad. Jornada: 20 por ciento. El sistema de selección será el de concurso',sha256:'62f69afd3b0de4d4c880d79d7f9abc90307263d0a7dbfb2b4bc8dc2e9049150f'};
const notice={text:'BOE-A-2023-10506 Una plaza de Limpiador/a veinte días hábiles',sha256:'baaee423c9b017fba5762b7eca35a3008e3c1ecf7384262dce21cbe98d1afa5b'};
const appointment={text:'AYUNTAMIENTO DE AÑANA 2024-03909 personal laboral fijo para el puesto de limpiadora',sha256:'36b1fc0ea61d01776284bd13e5f2de2165d716b146470644d822f1ddd483d6fc'};
const now='2026-12-07T00:00:00.000Z';

test('Añana preserves the single completed municipal cleaner call and official documents',()=>{
  const call=parseAnanaCleaner2022(bases,notice,appointment,now);
  assert.equal(call.organization,'Ayuntamiento de Añana');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,NOTICE,APPOINTMENT]);
});

test('Añana rejects a changed official document or a different employer',()=>{
  assert.throws(()=>parseAnanaCleaner2022({...bases,sha256:'0'.repeat(64)},notice,appointment,now));
  assert.throws(()=>parseAnanaCleaner2022({...bases,text:bases.text.replace('AYUNTAMIENTO DE AÑANA','CUADRILLA DE AÑANA')},notice,appointment,now));
});
