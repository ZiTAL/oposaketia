import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseZuiaAdmin2022} from '../scripts/scrapers/zuia-admin-2022';

const bases=`2022-03415 AYUNTAMIENTO DE ZUIA
Se convoca 1 plaza de la subescala Auxiliar
perfil lingüístico de euskera 2 con fecha de preceptividad: 14/04/2000
se exige la titulación de grado en Educación secundaria, F.P., 1er grado o equivalente
El sistema de selección será el de concurso`;
const boe='BOE-A-2023-11146 Una plaza de Auxiliar Administrativo o Administrativa veinte días hábiles';
const sha='c6b209b2b59c7ca44627cb88c123dea0d1eeb8980f1e0b58c31f21b67c080f00';

test('Zuia historical auxiliary call keeps the published requirements and open-ended deadline',()=>{
  const call=parseZuiaAdmin2022(bases,sha,boe,'2026-12-07T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Zuia');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.language?.level,'B2');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
});

test('Zuia parser rejects changed or unrelated official evidence',()=>{
  assert.throws(()=>parseZuiaAdmin2022(bases,'0'.repeat(64),boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseZuiaAdmin2022(bases.replace('AYUNTAMIENTO DE ZUIA','OTRO'),sha,boe,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseZuiaAdmin2022(bases,sha,boe.replace('BOE-A-2023-11146','OTRO'),'2026-12-07T00:00:00Z'));
});
