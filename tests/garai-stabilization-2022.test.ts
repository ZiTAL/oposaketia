import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseGaraiStabilization2022} from '../scripts/scrapers/garai-stabilization-2022';

const sha='1fb084905a06c47803403e4986d251d9f4bc0cc15a51175419fe9ed974b39467';
const sample=`Núm. 244 Lunes, 26 de diciembre de 2022
Ayuntamiento de Garai
Aprobación de las Bases generales y específicas, y convocatoria de las
Se convoca una plaza de laboral fijo en la categoría
Operario/a de Limpieza, por el turno libre
de peón, por el turno libre
certificado de escolaridad o equivalente.`;

test('Garai historical calls remain distinct and closed without an inferred deadline or syllabus',()=>{
  const calls=parseGaraiStabilization2022(sample,sha,'2026-12-08T00:00:00Z');
  assert.deepEqual(calls.map(call=>call.title),['Operario/a de limpieza','Peón']);
  assert.equal(new Set(calls.map(call=>call.id)).size,2);
  assert.ok(calls.every(call=>call.places===1 && call.status==='Cerrada' && call.deadline===null));
  assert.ok(calls.every(call=>call.topics.length===0 && call.documents[0].url===BASES));
  assert.match(calls[0].description,/22,86 %/);
  assert.match(calls[1].description,/Jornada completa/);
});

test('Garai scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseGaraiStabilization2022(sample,'0'.repeat(64),'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseGaraiStabilization2022(sample.replace('Ayuntamiento de Garai','Otro Ayuntamiento'),sha,'2026-12-08T00:00:00Z'));
});
