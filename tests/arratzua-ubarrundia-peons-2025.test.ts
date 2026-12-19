import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseArratzuaUbarrundiaPeons2025} from '../scripts/scrapers/arratzua-ubarrundia-peons-2025';

const html=`<body><h1>Empleo público</h1><h2>Contratación peones</h2><a href="${NOTICE}">Bando 2025</a></body>`;
const notice=`AYUNTAMIENTO DE ARRATZUA UBARRUNDIA
BANDO CONTRATACIÓN DE DOS PERSONAS PARA TRABAJOS DE JARDINERÍA - ALBAÑILERÍA DURANTE TRES MESES
Oferta nº 162025009845. Documento firmado 24/09/2025`;
const sha='79d66e1325c2efd659f155fe6154566eed5d6307d5619b8f663e4996960a9449';

test('Arratzua-Ubarrundia records only the historical two-person notice',()=>{
  const call=parseArratzuaUbarrundiaPeons2025(html,notice,sha,'2026-12-20T00:00:00Z');
  assert.equal(call.places,2);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,NOTICE);
  assert.doesNotMatch(call.requirements.join(' '),/euskera|B1/i);
});

test('Arratzua-Ubarrundia rejects an unrelated or changed notice',()=>{
  assert.throws(()=>parseArratzuaUbarrundiaPeons2025(html,notice,'0'.repeat(64),'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseArratzuaUbarrundiaPeons2025(html.replace(NOTICE,'https://example.org/other'),notice,sha,'2026-12-20T00:00:00Z'));
  assert.throws(()=>parseArratzuaUbarrundiaPeons2025(html,notice.replace('162025009845','other'),sha,'2026-12-20T00:00:00Z'));
});
