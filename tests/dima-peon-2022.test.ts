import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOE,GENERAL,LIST,PAGE,SPECIFIC,parseDimaPeon2022} from '../scripts/scrapers/dima-peon-2022';

const list=`<a href="${PAGE}">Plaza peón 2022</a>`;
const page=`<a href="${GENERAL}">Bases Generales (PDF)</a><a href="${SPECIFIC}">Bases Específicas (PDF)</a>`;
const general='BOB-2022a246-(II-5904)';
const specific='BOB-2022a246-(II-5905) correspondiente a dos plazas de peón';
const boe='BOE-A-2023-22911 Dos plazas de Peón, de la plantilla de personal laboral fijo a cubrir por el sistema de concurso-oposición, en turno libre. El plazo será de veinte días hábiles.';
const generalHash='2dfa325709159a1e06a05bec5ea90331b29b60a56c8d49081f74ffbd6338b65d';
const specificHash='a26e0377574c54cc3207c1662a93a6c1d693d5284dc7305c61d7c7d01fdd70e1';
const now='2026-12-08T00:00:00Z';
const parse=(l=list,p=page,g=generalHash,s=specificHash,b=boe)=>parseDimaPeon2022(l,p,general,g,specific,s,b,now);

test('Dima historical call links the official bases and keeps the relative deadline unset',()=>{
  const call=parse();
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,2);
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,SPECIFIC);
  assert.equal(call.documents[2].url,BOE);
  assert.equal(LIST.includes('convocatorias-en-vigor'),true);
});

test('Dima source refuses removed links, changed documents and changed BOE notice',()=>{
  assert.throws(()=>parse(list.replace(PAGE,'/other')));
  assert.throws(()=>parse(list,page.replace(SPECIFIC,'/other')));
  assert.throws(()=>parse(list,page,'0'.repeat(64)));
  assert.throws(()=>parse(list,page,generalHash,'0'.repeat(64)));
  assert.throws(()=>parse(list,page,generalHash,specificHash,'No BOE notice'));
});
