import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,PAGE,parseMungiaModernization2023} from '../scripts/scrapers/mungia-modernization-2023';

const page=`<body>Ayuntamiento de Munguia. Técnico de Modernización y transformación Tecnológica.
15/11/2023 - 14/12/2023 <a href="${BASES}">Bases</a></body>`;
const bases=`BOB-2023a212-(II-5204) Ayuntamiento de Mungia. Una plaza por concurso-oposición libre.
Grado en Ingeniería Informática o Telecomunica- ciones. Perfil Lingüístico 4.
ANEXO I TEMARIO GENERAL TEMARIO ESPECÍFICO`;

test('Mungia modernization call remains a closed historical call tied to corrected bases',()=>{
  const call=parseMungiaModernization2023(page,bases,BASES_SHA256,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2023-12-14');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,BASES_SHA256);
});

test('Mungia scraper rejects unlinked or altered official bases',()=>{
  assert.throws(()=>parseMungiaModernization2023(page.replace(BASES,'/other'),bases,BASES_SHA256,'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseMungiaModernization2023(page,bases,'0'.repeat(64),'2026-12-08T00:00:00Z'));
});
