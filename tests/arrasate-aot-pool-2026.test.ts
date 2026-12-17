import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,PAGE,parseArrasateAotPool2026} from '../scripts/scrapers/arrasate-aot-pool-2026';

const now='2026-12-17T00:00:00Z';
const index=`<a href="${PAGE}">AOT kirola lan poltsa</a>`;
const page=`<h1>AOT kirola lan poltsa</h1>2026PHPA0003 2026/12/10 <a href="${BASES}">Oinarriak</a><a href="${NOTICE}">GAO 225</a>`;
const bases='2026PHPA0003 constitución de una bolsa de trabajo de Técnico/a Grupo de clasificación: A1 Perfil lingüístico: 4, perceptivo universitario en Derecho, Ciencias Políticas, Empresas, grado en Intendente Mercantil y';
const notice='AYUNTAMIENTO DE MONDRAGÓN 2026PHPA0003 10 días hábiles';
const bh='290929acbbede7c5dc808f559b1250de7f2046eb12779fb1075a5b096f9ce91b';
const nh='653fdec27cb72952240f605fa475bb7d0aa5668422d638aa5ee0b1545b3d6085';
const parse=(i=index,p=page,b=bases,bHash=bh,n=notice,nHash=nh)=>parseArrasateAotPool2026(i,p,b,bHash,n,nHash,now);

test('Arrasate imports only the closed temporary AOT pool with its two official documents',()=>{
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2026-12-10');
  assert.equal(call.places,null);assert.equal(call.group,'A1');
  assert.deepEqual(call.acceptedQualifications,['derecho','ciencias-politicas','economia','ade']);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,NOTICE]);
  assert.equal(call.syllabusUrl,BASES);
});

test('Arrasate rejects a missing official link or changed document',()=>{
  assert.throws(()=>parse('<a href="/other">Other</a>'));
  assert.throws(()=>parse(index,page.replace(BASES,'/other.pdf')));
  assert.throws(()=>parse(index,page,bases,'0'.repeat(64)));
  assert.throws(()=>parse(index,page,bases,bh,notice,'0'.repeat(64)));
  assert.throws(()=>parse(index,page,bases.replace('Grupo de clasificación: A1','Grupo de clasificación: A2')));
});
