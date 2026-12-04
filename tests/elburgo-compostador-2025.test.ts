import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseElburgoCompostador2025} from '../scripts/scrapers/elburgo-compostador-2025';

const text=`AYUNTAMIENTO DE ELBURGO 2025-02974 Decreto de Alcaldía 138/2025
BOLSA DE TRABAJO DE PEÓN-COMPOSTADOR
Perfil Lingüístico: P. L 1 no preceptivo
El sistema de selección será mediante concurso
Titulación de compostaje nivel 2
Estar en posesión del certificado de escolaridad
Tener en vigor el permiso de conducción B
El plazo de presentación será de diez días hábiles`;
const sha='9b390c45ff9a101f4da61dd3f42fe3aca515bdd95837278ef4773e0590382cc8';

test('Elburgo preserves the verified work pool without invented places, syllabus or deadline',()=>{
  const call=parseElburgoCompostador2025(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.doesNotMatch(call.requirements.join(' '),/PL1|B1/);
});

test('Elburgo rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseElburgoCompostador2025(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseElburgoCompostador2025(text.replace('AYUNTAMIENTO DE ELBURGO','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
