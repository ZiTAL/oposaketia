import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,CORRECTION,parseIruraizGaunaServices2025} from '../scripts/scrapers/iruraiz-gauna-services-2025';

const bases=`AYUNTAMIENTO DE IRURAIZ-GAUNA 2025-02040 miércoles, 9 de julio de 2025
certificado de escolaridad permiso de circulación B perfil lingüístico 2 concurso-oposición
30 de junio, a las 14:00 horas`;
const correction=`AYUNTAMIENTO DE IRURAIZ-GAUNA 2026-00450
operario/a de servicios múltiples toda referencia hecha en el anuncio`;
const basesSha='d1dcfb09434edd0588a50e7f3f0da153eab34688d3891f412f0d5ab9bb21ee98';
const correctionSha='026382b0a12861acdaadbdd91bafbee9955d3e59747c7ff7a6a1a2e6cbc9012a';

test('Iruraiz-Gauna preserves the corrected title and conflicting historical deadline',()=>{
  const call=parseIruraizGaunaServices2025(bases,basesSha,correction,correctionSha,'2026-12-04T00:00:00Z');
  assert.match(call.title,/Operario\/a/);
  assert.equal(call.places,1);
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION]);
});

test('Iruraiz-Gauna rejects changed bases or a missing correction',()=>{
  assert.throws(()=>parseIruraizGaunaServices2025(bases,'0'.repeat(64),correction,correctionSha,'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseIruraizGaunaServices2025(bases,basesSha,correction.replace('operario/a','otro'),correctionSha,'2026-12-04T00:00:00Z'));
});
