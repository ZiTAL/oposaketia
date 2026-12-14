import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAreatzaOficios2022} from '../scripts/scrapers/areatza-oficios-2022';

const html=`<body>Areatza Personal de oficios varios 01/03/2024 - 02/04/2024 <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2022b248-(II-6239) Ayuntamiento de Areatza Se convoca 1 plaza de Personal de oficios varios Subgrupo: C2 Fecha precept: No titulación de Graduado Escolar, Formación Profesional de Primer Grado (FP1) o equivalente El sistema de selección será el de concurso-oposición ANEXO I. TEMARIO';
const sha='504a004c370ff1a41d2c4a938573ada6f2b2674be105646740657a9e59508138';

test('Areatza call uses the linked official bases and treats PL1 as optional',()=>{
  const call=parseAreatzaOficios2022(html,bases,sha,'2026-12-14T00:00:00Z');
  assert.equal(call.deadline,'2024-04-02');
  assert.equal(call.places,1);
  assert.equal(call.language,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,sha);
});

test('Areatza call refuses changed or unlinked bases',()=>{
  assert.throws(()=>parseAreatzaOficios2022(html,bases,'0'.repeat(64),'2026-12-14T00:00:00Z'));
  assert.throws(()=>parseAreatzaOficios2022(html.replace(BASES,'/other.pdf'),bases,sha,'2026-12-14T00:00:00Z'));
});
