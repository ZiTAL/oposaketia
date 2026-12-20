import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLegutioCulture2025,BASES,BOE} from '../scripts/scrapers/legutio-culture-2025';

const bases=`AYUNTAMIENTO DE LEGUTIO 2025-02361
número de vacantes: una, subgrupo : A1, título: grado, perfil lingüístico: 4 (TP)
Estar en posesión de titulación de grado universitario
Estar en posesión del perfil lingüístico 4 de euskera
TEMARIO GENERAL
Tema 92. El Museo de Alfarería de Ollerías/Ollerieta`;
const boe='<html><body>BOE-A-2025-24884 Una plaza de Técnico de euskera y cultura. El plazo será de veinte días hábiles.</body></html>';
const sha='7960097e7cb5fabd94d990bd964d885426f8008c3625d5e14339813ee0c691c5';

test('Legutio imports only the documented closed A1 call and rejects changed evidence',()=>{
  const call=parseLegutioCulture2025(bases,sha,boe,'2026-12-20T00:30:00.000Z');
  assert.equal(call.places,1);
  assert.equal(call.group,'A1');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['grado']);
  assert.deepEqual(call.language,{name:'euskera',level:'C2'});
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
  assert.throws(()=>parseLegutioCulture2025(bases,'0'.repeat(64),boe,'2026-12-20T00:30:00.000Z'));
  assert.throws(()=>parseLegutioCulture2025(bases.replace('perfil lingüístico 4','perfil lingüístico 3'),sha,boe,'2026-12-20T00:30:00.000Z'));
  assert.throws(()=>parseLegutioCulture2025(bases,sha,boe.replace('veinte días hábiles','diez días'),'2026-12-20T00:30:00.000Z'));
});
