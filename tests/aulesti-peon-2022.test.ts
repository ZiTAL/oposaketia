import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AULESTI_BASES,AULESTI_PAGE,parseAulestiPeon2022} from '../scripts/scrapers/aulesti-peon-2022';

const now='2026-12-08T00:00:00Z';
const digest='b17de3d5be06fe3d1bb4385b44310aa2fea8c41e4db1ff59205327a5113256be';
const page=`<body>Ayuntamiento de Aulesti Peón 15/12/2023 - 15/01/2024 Certificado de escolaridad o equivalente <a href="${AULESTI_BASES}">BASES</a></body>`;
const bases='BOB-2022c248-(II-6173) Se convoca 1 plaza de Peón Especiales por el turno libre, por concurso- certificado de escolaridad o equivalente no es requisito de provisión el perfil lingüístico de euskera 1 ANEXO I. TEMARIO Tema 8: Mantenimiento y conservación';

test('Aulesti imports the closed peon call without treating PL1 as mandatory',()=>{
  const call=parseAulestiPeon2022(page,bases,digest,now);
  assert.equal(call.sourceUrl,AULESTI_PAGE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2024-01-15');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.language,null);
  assert.equal(call.syllabusUrl,AULESTI_BASES);
  assert.equal(call.documents[0].sha256,digest);
});

test('Aulesti requires the IVAP link and the reviewed BOB bases',()=>{
  assert.throws(()=>parseAulestiPeon2022(page.replace(AULESTI_BASES,'https://example.com/other.pdf'),bases,digest,now));
  assert.throws(()=>parseAulestiPeon2022(page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseAulestiPeon2022(page,bases.replace('no es requisito de','es requisito de'),digest,now));
});
