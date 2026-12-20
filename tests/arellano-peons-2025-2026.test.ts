import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTICES,parseArellanoNotice} from '../scripts/scrapers/arellano-peons-2025-2026';

const now='2026-12-20T11:46:11Z';
for(const notice of NOTICES){
  const html=`<article><h1>${notice.title}</h1><a href="${notice.document}">Bando</a></article>`;
  test(`Arellano ${notice.year}: only the matching signed council notice creates a historical call`,()=>{
    const call=parseArellanoNotice(notice.year,html,notice.sha256,now);
    assert.equal(call.organization,'Ayuntamiento de Arellano');
    assert.equal(call.places,notice.year===2025?3:1);
    assert.equal(call.status,'Cerrada');
    assert.equal(call.deadline,null);
    assert.deepEqual(call.topics,[]);
    assert.deepEqual(call.documents.map(document=>document.url),[notice.document]);
    assert.throws(()=>parseArellanoNotice(notice.year,html,'0'.repeat(64),now));
    assert.throws(()=>parseArellanoNotice(notice.year,html.replace(notice.document,'https://example.com/notice.jpg'),notice.sha256,now));
    assert.throws(()=>parseArellanoNotice(notice.year,html.replace(notice.title,'Different call'),notice.sha256,now));
  });
}
