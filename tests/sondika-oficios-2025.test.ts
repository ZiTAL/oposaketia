import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,parseSondikaOficios2025} from '../scripts/scrapers/sondika-oficios-2025';

const html=`<div id="main-content">Personal de oficios Fecha inicio: 16/05/2025 Fecha fin: 16/06/2025 <a href="${BASES}">Anuncio BOB</a><a href="${BOE}">Anuncio BOE</a></div>`;
const bases='BOB-2025a003-(II-27) BASES ESPECÍFICAS PARA LA SELECCIÓN DE PERSONAL, PARA CUBRIR DOS PLAZAS DE PERSONAL DE OFICIOS Perfil Lingüístico de Euskera 1 ANEXO I TEMARIO';
const boe='BOE-A-2025-9553 Dos plazas de Personal de oficios veinte días hábiles';
const basesHash='69979d3a32585d164ef3b00e342ad98863c3b15a5c80f87ffa5e08cc78264307';
const boeHash='60b1e48d355363bb7510b490f8ecb8d058b0995b606ce79b1e2632a359f4c63c';
const now='2026-12-14T00:00:00Z';

test('Sondika records only the verified historical process and leaves conflicting deadline unset',()=>{
  const call=parseSondikaOficios2025(html,bases,basesHash,boe,boeHash,now);
  assert.equal(call.organization,'Ayuntamiento de Sondika');
  assert.equal(call.places,2);assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.languageStatus,'unknown');assert.match(call.requirements[0],/Perfil lingüístico 1/);
  assert.equal(call.documents.length,2);
});

test('Sondika rejects a changed municipal link or official document',()=>{
  assert.throws(()=>parseSondikaOficios2025(html.replace(BASES,'/other.pdf'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseSondikaOficios2025(html,bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseSondikaOficios2025(html,bases,basesHash,boe,'0'.repeat(64),now));
});
