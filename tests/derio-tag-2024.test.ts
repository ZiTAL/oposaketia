import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseDerioTag2024} from '../scripts/scrapers/derio-tag-2024';

const html=`<body>Ayuntamiento de Derio Técnico/a de Administración General 23/01/2024 - 19/02/2024 Nº Plazas: 1 <a href="${BASES}">BASES</a></body>`;
const pdf='BOB-2024a005-(II-58) Ayuntamiento de Derio concurso-oposición libre Subgrupo: A1 N.º de vacantes: 1 Perﬁl Lingüístico: 3 ANEXO I TEMARIO';
const sha='cd9f0a30e9e46328235c1283ecf9bc24bcbcd69f58292039503c1e8f0a7db612';
const now='2026-12-14T00:00:00Z';

test('Derio publishes one closed historical TAG call with its official bases',()=>{
  const call=parseDerioTag2024(html,pdf,sha,now);
  assert.equal(call.organization,'Ayuntamiento de Derio');
  assert.equal(call.places,1);assert.equal(call.group,'A1');
  assert.equal(call.deadline,'2024-02-19');assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,sha);
});

test('Derio rejects an altered listing or bases',()=>{
  assert.throws(()=>parseDerioTag2024(html.replace('19/02/2024','20/02/2024'),pdf,sha,now));
  assert.throws(()=>parseDerioTag2024(html.replace(BASES,'/unrelated.pdf'),pdf,sha,now));
  assert.throws(()=>parseDerioTag2024(html,pdf,'0'.repeat(64),now));
});
