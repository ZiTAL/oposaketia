import test from 'node:test';
import assert from 'node:assert/strict';
import {NOTICES,parseAbarzuzaNotice} from '../scripts/scrapers/abarzuza-pools-2026';

const now='2026-12-20T00:00:00.000Z';
for(const notice of NOTICES){
  const html=`<article><h2>${notice.heading}</h2><a href="${notice.pdf.replace('https:','http:')}">BANDO</a></article>`;
  const pdf=notice.evidence.join(' · ');
  test(`Abárzuza ${notice.key}: only the signed municipal notice creates a closed call`,()=>{
    const call=parseAbarzuzaNotice(notice.key,html,pdf,notice.sha256,now);
    assert.equal(call.organization,'Ayuntamiento de Abárzuza');
    assert.equal(call.places,2);
    assert.equal(call.status,'Cerrada');
    assert.deepEqual(call.documents.map(document=>document.url),[notice.pdf]);
    assert.deepEqual(call.topics,[]);
    assert.throws(()=>parseAbarzuzaNotice(notice.key,html,pdf,'0'.repeat(64),now));
    assert.throws(()=>parseAbarzuzaNotice(notice.key,html.replace(notice.pdf.replace('https:','http:'),'https://other.example/bando.pdf'),pdf,notice.sha256,now));
    assert.throws(()=>parseAbarzuzaNotice(notice.key,html,pdf.replace(notice.evidence[0],''),notice.sha256,now));
  });
}
