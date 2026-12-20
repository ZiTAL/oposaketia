import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,CORRECTION,BOE,parseLabastidaAuxiliar2019} from '../scripts/scrapers/labastida-auxiliar-2019';

const bases=`AYUNTAMIENTO DE LABASTIDA 2019-01472
Puesto de trabajo: auxiliar administrativo Grupo de clasificación: C2
Titulación: graduado en educación secundaria obligatoria
Perfil lingüístico 2, preceptivo TEMARIO (20)`;
const correction=`AYUNTAMIENTO DE LABASTIDA 2019-02776
Debió poner: 8.1… plazo 20 días hábiles
Debió poner: Tema 19. Reglamento 2016/679`;
const boe='BOE-A-2019-12938 Una plaza de Auxiliar Administrativo, mediante oposición. veinte días hábiles';
const basesSha='75400b6d5f457f3b26537b8bf29635b883c2392b229fdc0755eb1cf061b51d1a';
const correctionSha='da9f0d638f62536e1725d46530725c45e8d13bfaf2f4c102c1120e17b82b457b';
const boeSha='916916118471de36e27fd48aa97eee1be2dc67882e9673a4ec41825b05deafd2';

test('Labastida emits the historical call with the corrected topic 19',()=>{
  const call=parseLabastidaAuxiliar2019(bases,basesSha,correction,correctionSha,boe,boeSha,'2026-12-20T00:00:00Z');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.topics.length,20);
  assert.match(call.topics[18],/Reglamento 2016\/679/);
  assert.doesNotMatch(call.topics[18],/15\/1999/);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION,BOE]);
});

test('Labastida rejects changed official documents',()=>{
  assert.throws(()=>parseLabastidaAuxiliar2019(bases,'0'.repeat(64),correction,correctionSha,boe,boeSha,'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseLabastidaAuxiliar2019(bases,basesSha,correction.replace('Reglamento 2016/679','Ley Orgánica 15/1999'),correctionSha,boe,boeSha,'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseLabastidaAuxiliar2019(bases,basesSha,correction,correctionSha,boe,'0'.repeat(64),'2026-12-20T00:00:00Z'));
});
