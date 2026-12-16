import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARTICLE,BASES,DECREE,parseAnoetaAot2026} from '../scripts/scrapers/anoeta-aot-2026';

const now='2026-12-16T20:56:01Z';
const index=`<a href="${ARTICLE}">Administrazio Orokorreko Teknikari</a>`;
const article=`<h1>Anoetako Udalak Administrazio Orokorreko Teknikari lanpostua behin-behinekoz betetzeko deialdia ireki du</h1><a href="${BASES}">Deialdiaren oinarriak</a>`;
const bases='Anoetako Udalean hutsik dagoen Administrazio Orokorreko Teknikari-lanpostua A1 azpitaldekoa da eta 4. hizkuntza eskakizuna Zuzenbideko, Politika Zientzietako, Ekonomiako edo Enpresen LANBIDEKO lan eskaintzan izena emateko epea 15 egun naturalekoa';
const decree='2026ko abuztuaren 24ko 260. Ebazpenaren bitartez zuzenketak onartu ziren oinarrietan. Lanbide 162026009060. Eskaerak aurkezteko epea amaituta';
const basesHash='4882d33fbf6743e7f40a7957d70f0b01d9ead250637fc9f8a3c0b5ff306672c0';
const decreeHash='acbb3fea4bf3ac74af09d7fed4c8c08d927d9ea3c9651390a5810719d59cc576';
const parse=(i=index,a=article,b=bases,bh=basesHash,d=decree,dh=decreeHash)=>parseAnoetaAot2026(i,a,b,bh,d,dh,now);

test('Anoeta imports only the closed interim technician call with verified municipal documents',()=>{
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.places,1);assert.equal(call.group,'A1');
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,DECREE]);
  assert.deepEqual(call.acceptedQualifications,['derecho','ciencias-politicas','economia','ade']);
});

test('Anoeta rejects missing links or changed official PDFs',()=>{
  assert.throws(()=>parse('<a href="/other">Other</a>'));
  assert.throws(()=>parse(index,article.replace(BASES,'/other.pdf')));
  assert.throws(()=>parse(index,article,bases,'changed'));
  assert.throws(()=>parse(index,article,bases,basesHash,decree,'changed'));
  assert.throws(()=>parse(index,article,bases,basesHash,decree.replace('epea amaituta','epea zabalik')));
});
