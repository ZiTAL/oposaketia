import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAjangizOperario2023} from '../scripts/scrapers/ajangiz-operario-2023';

const text='BOB-2023a052-(II-1080) Ayuntamiento de Ajangiz CONCURSO - OPOSICIÓN LIBRE, DE LA PLAZA DE OPERARIO vacantes: 1 Certificado de escolaridad Permiso de conducción tipo B TEMARIO GENERAL Y ESPECÍFICO';
const sha='edc1d7a032a79b881c8fc22c266050346c79817e46956baaff95a3f0fec2cf9a';

test('Ajangiz historical call records the verified bases and closed status',()=>{
  const call=parseAjangizOperario2023(text,sha,'2026-12-16T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,sha);
});

test('Ajangiz scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseAjangizOperario2023(text,'0'.repeat(64),'2026-12-16T00:00:00Z'));
  assert.throws(()=>parseAjangizOperario2023(text.replace('Ayuntamiento de Ajangiz','Ayuntamiento de Errigoiti'),sha,'2026-12-16T00:00:00Z'));
});
