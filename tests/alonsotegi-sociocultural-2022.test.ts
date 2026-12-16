import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAlonsotegiSociocultural2022} from '../scripts/scrapers/alonsotegi-sociocultural-2022';

const text='BOB-2022a237-(II-5105) Ayuntamiento de Alonsotegi Se convoca 1 plaza de la subescala Técnica de la Escala de Administración Especial Técnico/a socio- cul tural Titulazioa/titulación: Grado o equivalente perfil lingüístico 3 de carácter no preceptivo';
const sha='1087b1ed291dd50211470baaf7a7844a4b240bf31695f243ab890bbd8e4742eb';

test('Alonsotegi historical sociocultural call uses the verified official bases',()=>{
  const call=parseAlonsotegiSociocultural2022(text,sha,'2026-12-16T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.language,null);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.sourceUrl,BASES);
  assert.equal(call.documents[0].sha256,sha);
});

test('Alonsotegi scraper rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseAlonsotegiSociocultural2022(text,'0'.repeat(64),'2026-12-16T00:00:00Z'));
  assert.throws(()=>parseAlonsotegiSociocultural2022(text.replace('Ayuntamiento de Alonsotegi','Ayuntamiento de Zierbena'),sha,'2026-12-16T00:00:00Z'));
});
