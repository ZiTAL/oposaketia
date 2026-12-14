import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZaratamoLibrary2022} from '../scripts/scrapers/zaratamo-library-2022';

const html=`<body>Ayuntamiento de Zaratamo Auxiliar de biblioteca: 1 plaza 01/03/2024 - 02/04/2024 <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2022k248-(II-6208) Se convocan 1 plaza de la subescala servicios especiales Auxiliar de Biblioteca PL: 2. Fecha precep.: 31/12/2017 la titulación de Graduado escolar, FP1 o equivalente El sistema de selección será el de concurso';
const sha='170ec82668104d5e405b18c0387532bf695ccef3788a0bd28eede4f6983d6165';
const now='2026-12-14T00:00:00Z';

test('Zaratamo includes the verified closed library assistant call',()=>{
  const call=parseZaratamoLibrary2022(html,bases,sha,now);
  assert.equal(call.places,1);assert.equal(call.deadline,'2024-04-02');
  assert.equal(call.status,'Cerrada');assert.equal(call.language?.level,'B2');
  assert.equal(call.group,'Sin clasificar');assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].sha256,sha);
});

test('Zaratamo rejects changed dates, unlinked or changed bases',()=>{
  assert.throws(()=>parseZaratamoLibrary2022(html.replace('02/04/2024','03/04/2024'),bases,sha,now));
  assert.throws(()=>parseZaratamoLibrary2022(html.replace(BASES,'/other.pdf'),bases,sha,now));
  assert.throws(()=>parseZaratamoLibrary2022(html,bases,'0'.repeat(64),now));
});
