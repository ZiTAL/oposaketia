import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseLapueblaOperario2021} from '../scripts/scrapers/lapuebla-operario-2021';

const bases=`AYUNTAMIENTO DE LAPUEBLA DE LABARCA 2021-00483
Número de plazas: 1 plaza de acceso libre
Certificado de escolaridad o equivalente
Perfil lingüístico: 2
Fecha de preceptividad: Sin fecha de preceptividad
Por estar en posesión del permiso de conducción B: 5 puntos
Tema 10. El cementerio`;
const boe='<body>BOE-A-2021-3663 Una plaza de Operario/a de Servicios Múltiples de la plantilla de personal laboral fijo veinte días hábiles</body>';
const sha='6a1aa17c6fcf35b891df4f60b96a9ab2e4b8d3f8677d49e7a769385122db62cb';
const now='2026-12-04T00:00:00Z';

test('Lapuebla imports the closed verified post and ten published topics',()=>{
  const call=parseLapueblaOperario2021(bases,sha,boe,now);
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.topics.length,10);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
  assert.equal(call.requirements.some(requirement=>/permiso B|PL2/.test(requirement)),false);
});

test('Lapuebla refuses altered bases or an unrelated BOE notice',()=>{
  assert.throws(()=>parseLapueblaOperario2021(bases,'0'.repeat(64),boe,now));
  assert.throws(()=>parseLapueblaOperario2021(bases,sha,boe.replace('BOE-A-2021-3663','otro'),now));
});
