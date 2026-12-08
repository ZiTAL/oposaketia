import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MUSKIZ_AMENDMENT,MUSKIZ_BASES,MUSKIZ_BOE,MUSKIZ_CALL,parseMuskizArchitect2026} from '../scripts/scrapers/muskiz-architect-2026';

const now='2026-12-08T16:46:33Z';
const list=`<a href="${MUSKIZ_CALL}">Arquitecto/a</a>`;
const page=`<title>Ayuntamiento de Muskiz - Arquitecto/a</title>${[MUSKIZ_BASES,MUSKIZ_AMENDMENT,MUSKIZ_BOE].map(url=>`<a href="${url}">Documento</a>`).join('')}`;
const documents={
  bases:{text:'una plaza de Arquitecto/a vacante en el Ayuntamiento de Muskiz',sha256:'c76372142095742bd41bf14f98af14242c0624bcf14c478ac22cddd01810eb37'},
  amendment:{text:'Suprimir las certificaciones de competencias digitales IT Txartelak como requisito',sha256:'7f8d29dc8555cbf8df015463144b6c0f9f3bb1f6c7158543d575b4d8b37f4655'},
  boe:{text:'cve: BOE-A-2026-17096',sha256:'2d1447a334ee738448a2e14c7d0e4e7de2d151dc841182fd9986a18debc9e26f'},
};

test('Muskiz imports only the verified historical architect call',()=>{
  const call=parseMuskizArchitect2026(list,page,documents,now);
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,null);
  assert.equal(call.organization,'Ayuntamiento de Muskiz');assert.equal(call.places,1);
  assert.deepEqual(call.documents.map(document=>document.sha256),Object.values(documents).map(document=>document.sha256));
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseMuskizArchitect2026('',page,documents,now));
  assert.throws(()=>parseMuskizArchitect2026(list,page.replace(MUSKIZ_AMENDMENT,''),documents,now));
  assert.throws(()=>parseMuskizArchitect2026(list,page,{...documents,amendment:{...documents.amendment,sha256:'0'.repeat(64)}},now));
});
