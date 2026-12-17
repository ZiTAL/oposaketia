import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,SEAT,parseGetariaPolice2025} from '../scripts/scrapers/getaria-police-2025';

const html=`<h1>Getariako Udaleko Udaltzaingoko Zerbitzuko Agente plaza bat</h1><p>2025ILAK0001</p><a href="${SEAT}">Prozesua</a>`;
const seat=`<h1>2025ILAK0001</h1><p>Getariako Udaleko Udaltzain kategoriako plaza bat</p><p>2025/05/23 - 2025/06/19</p><a href="${BASES}">GAO</a><a href="${BOE}">BOE</a>`;
const bases='GAO-I-2025-03274 c) Getaria: Número de plazas: 1. Categoría: Agente de Servicio. Perfil lingüístico: 2, con fecha de preceptividad vencida. Como mínimo, título de Bachiller o de Técnico/a Para todas las plazas convocadas: permiso de turismo de ANEXO I TEMARIO';
const boe='BOE-A-2025-10144 Una plaza de Agente del Servicio de la Policía Local del Ayuntamiento de Getaria veinte días hábiles';
const basesHash='6b2ef01347078e5a772b71ec197ab0573a3ef63234eb5fb22dd3957cafdc8efc';
const boeHash='c16805b4c352a031294ac7d7b6152cb3de77ecaf03e858316b75af4b4637dfb2';
const now='2026-12-17T00:00:00Z';
const parse=(page=html,record=seat,base=bases,bHash=basesHash,notice=boe,nHash=boeHash)=>parseGetariaPolice2025(page,record,base,bHash,notice,nHash,now);

test('Getaria imports only its closed police place with the official bases and notice',()=>{
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Getaria');
  assert.equal(call.places,1);
  assert.equal(call.group,'C1');
  assert.equal(call.deadline,'2025-06-19');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.language,{name:'euskera',level:'B2'});
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,BOE]);
  assert.deepEqual(call.topics,[]);
  assert.doesNotMatch(call.requirements.join(' '),/A2/);
});

test('Getaria rejects missing official links or changed evidence',()=>{
  assert.throws(()=>parse(html.replace(`<a href="${SEAT}">Prozesua</a>`,'')));
  assert.throws(()=>parse(html,seat.replace(`<a href="${BASES}">GAO</a>`,'')));
  assert.throws(()=>parse(html,seat,bases,'0'.repeat(64)));
  assert.throws(()=>parse(html,seat,bases,basesHash,boe,'0'.repeat(64)));
  assert.throws(()=>parse(html,seat,bases.replace('Número de plazas: 1.','Número de plazas: 3.')));
  assert.throws(()=>parse(html,seat,bases,basesHash,boe.replace('Getaria','Zumaia')));
});
