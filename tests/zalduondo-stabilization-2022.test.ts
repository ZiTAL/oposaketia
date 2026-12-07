import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZalduondoStabilization2022} from '../scripts/scrapers/zalduondo-stabilization-2022';

const text=`2022-03449 AYUNTAMIENTO DE ZALDUONDO
Se convocan 1 plaza de la subescala auxiliar de la Escala de Administración General
se exige la titulación de Graduado en ESO o equivalente
El sistema de selección será el de concurso
perfil lingüístico PL-2, de carácter preceptivo
Del presente proceso selectivo no se creará bolsa de empleo.`;
const sha='98bcf86e7aed490b94bc635bab5b8e959665d49133da6a7cbc95fa5463732623';

test('Zalduondo historical call preserves verified scope and unknown absolute deadline',()=>{
  const call=parseZalduondoStabilization2022(text,sha,'2026-12-07T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Zalduondo');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.documents[0].url,BASES);
});

test('Zalduondo scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseZalduondoStabilization2022(text,'0'.repeat(64),'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseZalduondoStabilization2022(text.replace('AYUNTAMIENTO DE ZALDUONDO','OTRO'),sha,'2026-12-07T00:00:00Z'));
});
