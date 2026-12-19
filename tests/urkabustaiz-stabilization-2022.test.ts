import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUrkabustaizStabilization2022} from '../scripts/scrapers/urkabustaiz-stabilization-2022';

const bases=`2022-03517 AYUNTAMIENTO DE URKABUSTAIZ
Se convocan 1 plaza de la subescala auxiliar (C2)
Fecha de preceptividad: 20 de julio de 1996
Graduado Escolar, Formación Profesional de primer grado o equivalente
Se convocan 1 plaza de la subescala de Administrativo
1 BIBLIOTECARIA C1
Fecha preceptividad: 27 de febrero de 1993
se exige la titulación de Bachiller, Técnico o equivalente
Del presente proceso selectivo no se creará bolsa de empleo`;
const boe='<html>BOE-A-2023-13252 Una plaza de Auxiliar Administrativo/a Una plaza de Bibliotecario/a veinte días hábiles</html>';
const sha='9cb1295abd96029bec46c875753312019726f3c280bdeae209ae3c1b49cb6e5d';
const now='2026-12-19T00:00:00Z';

test('Urkabustaiz stabilization imports only the two documented closed posts',()=>{
  const calls=parseUrkabustaizStabilization2022(bases,sha,boe,now);
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>[call.group,call.places,call.language?.level]),[['C2',1,'B2'],['C1',1,'B2']]);
  assert.ok(calls.every(call=>call.organization==='Ayuntamiento de Urkabustaiz' && call.status==='Cerrada' && call.deadline===null));
  assert.ok(calls.every(call=>call.topics.length===0 && call.documents.length===2));
  assert.notEqual(calls[0].id,calls[1].id);
});

test('Urkabustaiz parser rejects changed or unrelated evidence',()=>{
  assert.throws(()=>parseUrkabustaizStabilization2022(bases,'0'.repeat(64),boe,now));
  assert.throws(()=>parseUrkabustaizStabilization2022(bases.replace('AYUNTAMIENTO DE URKABUSTAIZ','OTRO'),sha,boe,now));
  assert.throws(()=>parseUrkabustaizStabilization2022(bases,sha,boe.replace('BOE-A-2023-13252','OTRO'),now));
});
