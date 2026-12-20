import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseAberinBricklayer2020} from '../scripts/scrapers/aberin-bricklayer-2020';

const html=`<article><h1>Bando contratación Albañil</h1><a href="${BASES}">PINCHA AQUÍ PARA VER LAS BASES CONTRATACIÓN</a></article>`;
const bases='BASES DE CONTRATACIÓN DE OFICIAL ALBAÑIL DE PRIMERA EN ABERIN contratación temporal de un oficial albañil de primera Experiencia de más de 5 años en el sector de la construcción Figurar inscrito/a como demandante de empleo del 30 de marzo al 6 de abril Aberin, a 27 de marzo de 2.020';
const sha='3c2dc5801abf5fc5e11a627a16fd3b7bc8d9efeeb886f92488b9685d138700c4';

test('Aberin: only the linked 2020 bricklayer bases produce a closed call',()=>{
  const call=parseAberinBricklayer2020(html,bases,sha,'2026-12-20T00:00:00Z');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2020-04-06');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].sha256,sha);
});

test('Aberin: missing link, changed bases, or different call stops extraction',()=>{
  for(const [page,text,hash] of [
    [html.replace(BASES,'/other.pdf'),bases,sha],
    [html,bases,'0'.repeat(64)],
    [html,bases.replace('oficial albañil de primera','socorrista'),sha],
  ]) assert.throws(()=>parseAberinBricklayer2020(page,text,hash,'2026-12-20T00:00:00Z'));
});
