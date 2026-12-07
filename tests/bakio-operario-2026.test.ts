import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BAKIO_BASES,BAKIO_CALL,BAKIO_RESULTS,parseBakioOperario2026} from '../scripts/scrapers/bakio-operario-2026';

const list=`<a href="${BAKIO_CALL}">Bolsa de trabajo de personal temporal para la categoría de operario de cometidos múltiples</a>`;
const page=`<a href="${BAKIO_BASES}">Bases (PDF 293KB)</a><a href="${BAKIO_RESULTS}">Resultados provisionales de la bolsa de trabajo de operarios (PDF 304KB)</a>`;
const bases='BASES REFUNDIDAS REGULADORAS DEL PROCEDIMIENTO SELECTIVO OPERARIO/A DE COMETIDOS MÚLTIPLES DEL AYUNTAMIENTO DE BAKIO Certificado de Escolaridad o equivalente permiso de conducir tipo B o B1 Carácter del Perfil Lingüístico: No Preceptivo DIEZ (10) días hábiles';
const results='RESULTADOS PROVISIONALES DEL PRIMER EJERCICIO OPERARIO/A DE COMETIDOS MÚLTIPLES';
const basesHash='c945da9e05bb9a2d19c5ddecfa782a40a399fd71d051124c3f3b306e1991f6c3';
const resultsHash='a9d7cd7a891be9b44fe3dcab1423af23070a7504e722aa5c1c52992784d8881a';
const now='2026-12-07T22:08:01Z';

test('Bakio keeps the historical work pool distinct from a fixed vacancy',()=>{
  const call=parseBakioOperario2026(list,page,bases,basesHash,results,resultsHash,now);
  assert.equal(call.organization,'Ayuntamiento de Bakio');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language,null);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents.length,2);
});

test('Bakio requires the municipal links and both reviewed PDF versions',()=>{
  assert.throws(()=>parseBakioOperario2026(list,page,bases,'0'.repeat(64),results,resultsHash,now));
  assert.throws(()=>parseBakioOperario2026(list,page,bases,basesHash,results,'0'.repeat(64),now));
  assert.throws(()=>parseBakioOperario2026(list,page.replace(BAKIO_BASES,'https://example.com/bases.pdf'),bases,basesHash,results,resultsHash,now));
});
