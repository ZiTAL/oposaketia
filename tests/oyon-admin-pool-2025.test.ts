import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,parseOyonAdminPool2025} from '../scripts/scrapers/oyon-admin-pool-2025';

const page=`<html><body><h3>CREACIÓN DE UNA BOLSA DE TRABAJO PARA ADMINISTRATIVO/A EN EL AYUNTAMIENTO DE OYON/OION</h3><div>11 Julio 2025</div><a href="${BASES}">BASES</a><a href="${NOTICE}">ANUNCIO</a></body></html>`;
const basesHash='efe1bade52add058d9ff55aadfe7b66565e20c2eff3b74cfbff52ff740e286da';
const noticeHash='42646f8a3f3a5c06789315864c6e2eb9a24e9f855cc6af99da5daa7cefc74aa8';

test('Oyón-Oion keeps the historical pool limited to verified facts',()=>{
  const call=parseOyonAdminPool2025(page,basesHash,noticeHash,'2026-12-07T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,NOTICE]);
});

test('Oyón-Oion rejects changed documents or missing source links',()=>{
  assert.throws(()=>parseOyonAdminPool2025(page,'0'.repeat(64),noticeHash,'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseOyonAdminPool2025(page.replace(NOTICE,'https://example.com/notice.pdf'),basesHash,noticeHash,'2026-12-07T00:00:00Z'));
});
