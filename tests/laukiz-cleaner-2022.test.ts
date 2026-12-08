import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LAUKIZ_GENERAL,LAUKIZ_SPECIFIC,parseLaukizCleaner2022} from '../scripts/scrapers/laukiz-cleaner-2022';

const now='2026-12-08T10:17:36Z';
const page=`<body>Ayuntamiento de Laukiz Limpiador/a 21/04/2023 - 19/05/2023 <a href="${LAUKIZ_GENERAL}">Bases generales</a><a href="${LAUKIZ_SPECIFIC}">Bases específicas</a></body>`;
const general='BOB-2022a239-(II-5543) Ayuntamiento de Laukiz';
const specific='BOB-2022a239-(II-5852) Se convocan 1 plaza de limpiador/a Certificado escolaridad o equivalente PL1 de carácter no preceptivo El sistema de selección será el de concurso';
const generalHash='5a9297cc1600180f7b25c6b261cf5338522c360bbf8a88c9ccbd9fccd2dfd3ee';
const specificHash='a6d4b9af863a60e4897b67e6f33dd38ada82fdbbbda092618195d7c9088e3679';

test('Laukiz imports the documented closed cleaner call',()=>{
  const call=parseLaukizCleaner2022(page,general,generalHash,specific,specificHash,now);
  assert.equal(call.organization,'Ayuntamiento de Laukiz');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2023-05-19');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents.length,2);
});

test('Laukiz rejects missing official links or changed documents',()=>{
  assert.throws(()=>parseLaukizCleaner2022(page.replace(LAUKIZ_SPECIFIC,'https://example.com/other.pdf'),general,generalHash,specific,specificHash,now));
  assert.throws(()=>parseLaukizCleaner2022(page,general,generalHash,specific,'0'.repeat(64),now));
});
