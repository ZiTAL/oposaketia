import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseMutrikuPeonPool2025} from '../scripts/scrapers/mutriku-peon-pool-2025';

const text='TRABAJO DE PEÓN DE LA BRIGADA MUNICIPAL DE MUTRIKU N.º de plazas: 0 (bolsa de trabajo) conducir de clase B euskera PL 1 certificado de escolaridad o equivalente en el plazo de 10 días hábiles ANEXO I. TEMARIO Tema 11: El municipio de Mutriku';
const hash='2a0de07b4181d1129464c116db141198326daa112d95c230eba99d2171d4259c';
const now='2026-12-07T00:00:00.000Z';

test('Mutriku records a historical pool without fixed places or an invented deadline',()=>{
  const call=parseMutrikuPeonPool2025(text,hash,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.equal(call.topics.length,11);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.language?.level,'B1');
});

test('Mutriku rejects changed or incomplete official bases',()=>{
  assert.throws(()=>parseMutrikuPeonPool2025(text,'0'.repeat(64),now));
  assert.throws(()=>parseMutrikuPeonPool2025(text.replace('Tema 11: El municipio de Mutriku','Tema 11: omitido'),hash,now));
});
