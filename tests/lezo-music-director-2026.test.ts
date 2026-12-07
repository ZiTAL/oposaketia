import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseLezoMusicDirector2026} from '../scripts/scrapers/lezo-music-director-2026';

const text=`AYUNTAMIENTO DE LEZO EK\\CV GAO-I-2026-05728
una (1) plaza de director/a de la Escuela A2 y trae causa de un puesto denominado director/a
Grado en Enseñanzas Artísticas Supe- 3 preceptivo, con fecha de preceptividad vencida
plazo de 20 días hábiles TEMARIO GENERAL TEMARIO ESPECÍFICO 90. Real Decreto Legislativo 1/1996`;
const sha='5050c2ddc970b4a22f42f59b4f71ba5003903af3cf1ec6f1bf688d6696a6bf6b';
const now='2026-12-07T00:00:00Z';

test('Lezo imports only the closed verified Music School post and links the full syllabus',()=>{
  const call=parseLezoMusicDirector2026(text,sha,now);
  assert.equal(call.places,1);
  assert.equal(call.group,'A2');
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES]);
});

test('Lezo rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseLezoMusicDirector2026(text,'0'.repeat(64),now));
  assert.throws(()=>parseLezoMusicDirector2026(text.replace('AYUNTAMIENTO DE LEZO','AYUNTAMIENTO DE OTRO'),sha,now));
});
