import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,CORRECTION,parseEskoriatzaEconomicTechnician2026} from '../scripts/scrapers/eskoriatza-economic-technician-2026';

const html=`<h1>Zerbitzu ekonomikoetako erdi mailako teknikaria (2026)</h1><p>Eskaerak aurkezteko epea: apirilaren 23tik maiatzaren 21era</p><a href="${BASES}">Oinarriak</a><a href="${CORRECTION}">Zuzenketa</a><a href="${BOE}">BOE</a>`;
const bases='AYUNTAMIENTO DE ESKORIATZA Titulación específica exigida: Diplomatura en económicas o grado equivalente perfil lingüístico C1C1 grupo A2';
const correction='Corrección de errores de las bases Técnico/a Medio de Servicios Económicos';
const boe='BOE-A-2026-8836 Ayuntamiento de Eskoriatza Una plaza de Técnico/a Medio de Servicios Económicos por el sistema de concurso-oposición, en turno libre. veinte días hábiles';
const hashes=['823e335106e497658ddb4418aa67ef71ad605b17450b44ee1d83b27771f541d2','4fa7a2b5695e92c14135b4bdd62a0c2014ade3c15628ca5a427429c898789cce','4aa17d7d08c8e159a9c80609e39ea0ad5618fd09a1012b81fb54878bf43e8603'] as const;
const now='2026-12-17T00:00:00.000Z';
const parse=(page=html,base=bases,baseHash:string=hashes[0],corr=correction,corrHash:string=hashes[1],notice=boe,noticeHash:string=hashes[2])=>parseEskoriatzaEconomicTechnician2026(page,base,baseHash,corr,corrHash,notice,noticeHash,now);

test('Eskoriatza records only the closed 2026 economic technician place and its corrected documents',()=>{
  const call=parse();
  assert.equal(call.organization,'Ayuntamiento de Eskoriatza');
  assert.equal(call.places,1);
  assert.equal(call.group,'A2');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,CORRECTION,BOE]);
});

test('Eskoriatza rejects missing links, changed documents, and a mismatched call',()=>{
  assert.throws(()=>parse(html.replace(`<a href="${CORRECTION}">Zuzenketa</a>`,'')));
  assert.throws(()=>parse(html,bases,'0'.repeat(64)));
  assert.throws(()=>parse(html,bases,hashes[0],correction,'0'.repeat(64)));
  assert.throws(()=>parse(html,bases,hashes[0],correction,hashes[1],boe,'0'.repeat(64)));
  assert.throws(()=>parse(html,bases.replace('Diplomatura en económicas','Ingeniería')));
});
