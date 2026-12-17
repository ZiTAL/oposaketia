import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZaldibiaCare2024} from '../scripts/scrapers/zaldibia-care-2024';

const html=`<body><h1>Etxez etxeko langile bat kontratatzeko deialdia</h1><time>2024-09-24</time><span>Etxez Etxeko langilea OINARRIAK.pdf</span><a href="${BASES}">Deskargatu</a></body>`;
const bases='Etxez Etxeko Laguntza Programaren baitan langile bat kontratatzeko oinarriak. Zaldibiako udalerrian etxez etxeko zerbitzua emateko langile bat hautatzea. 12 hilabetekoa (luzagarria). 2. Hizkuntza Eskakizuneko euskara maila (B2)';
const hash='c848e6745a4255846d6d615ca70e49a1b9317ef0c39d6c7195187a696c4578cc';
const now='2026-12-17T00:00:00.000Z';

test('Zaldibia records only the historical care hire with its official bases',()=>{
  const call=parseZaldibiaCare2024(html,bases,hash,now);
  assert.equal(call.organization,'Ayuntamiento de Zaldibia');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,BASES);
});

test('Zaldibia rejects changed bases or a missing official document link',()=>{
  assert.throws(()=>parseZaldibiaCare2024(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseZaldibiaCare2024(html.replace(BASES,'/other.pdf'),bases,hash,now));
  assert.throws(()=>parseZaldibiaCare2024(html,bases.replace('langile bat hautatzea','bi langile hautatzea'),hash,now));
});
