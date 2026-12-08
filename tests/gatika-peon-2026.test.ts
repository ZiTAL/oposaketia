import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseGatikaPeon2026} from '../scripts/scrapers/gatika-peon-2026';

const sha='25d5f887d6436dbb93963c8486df7d934a2013c494ff9febb3852d29f3ed81c5';
const html=`<body>Ayuntamiento de Gatika 18/02/2026 una plaza de Peón Especialista <a href="${BASES}">Convocatoria</a></body>`;
const bases=`BOB-2026a031-(II-701) Ayuntamiento de Gatika una plaza de personal laboral fijo certificado de escolaridad, o equivalente permiso de conducción B o equivalente TEMARIO COMÚN`;

test('Gatika call is historical and retains only verified requirements and syllabus link',()=>{
  const call=parseGatikaPeon2026(html,bases,sha,'2026-12-08T00:00:00Z');
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.documents[0].sha256,sha);
});

test('Gatika scraper rejects changed bases and missing municipal link',()=>{
  assert.throws(()=>parseGatikaPeon2026(html,bases,'0'.repeat(64),'2026-12-08T00:00:00Z'));
  assert.throws(()=>parseGatikaPeon2026(html.replace(BASES,'https://example.com/other.pdf'),bases,sha,'2026-12-08T00:00:00Z'));
});
