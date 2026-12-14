import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BOE,PAGE,parseZaldibarAdmin2024} from '../scripts/scrapers/zaldibar-admin-2024';

const page=`<body>Administrativo Urbanismo e Igualdad Turno libre PL3P 1 07/02/2024 05/03/2024 <a href="https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/12/29/II-6086_cas.pdf">Bases BOB</a><a href="${BOE}">Anuncio BOE</a></body>`;
const listing=`<body>Ayuntamiento de Zaldibar Administrativo/a Urbanismo e Igualdad Bachiller, técnico o equivalente PL3 con carácter preceptivo <a href="${BASES}">BASES</a></body>`;
const bases='BOB-2022a247-(II-6086) Ayuntamiento de Zaldibar';
const boe='BOE-A-2024-2219 Una plaza de Administrativo, perteneciente a la escala de Administración General, subescala Administrativa, mediante el sistema de concurso-oposición, en turno libre.';
const basesHash='b312827b068efe9951707ed223526bc698535a3d30c4f2eb491208b28b312539';
const boeHash='23eff87fcaa5026819b9326b1896b15d0c07549f0f01f2f8d2da186fb9d78017';
const now='2026-12-14T00:00:00Z';

test('Zaldibar records the closed historical call with official documents',()=>{
  const call=parseZaldibarAdmin2024(page,listing,bases,basesHash,boe,boeHash,now);
  assert.equal(call.sourceUrl,PAGE);assert.equal(call.places,1);
  assert.equal(call.deadline,'2024-03-05');assert.equal(call.status,'Cerrada');
  assert.equal(call.language?.level,'C1');assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);assert.deepEqual(call.documents.map(d=>d.sha256),[basesHash,boeHash]);
});

test('Zaldibar rejects a detached listing, changed date or changed official PDF',()=>{
  assert.throws(()=>parseZaldibarAdmin2024(page,listing.replace(BASES,'/other.pdf'),bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseZaldibarAdmin2024(page.replace('05/03/2024','06/03/2024'),listing,bases,basesHash,boe,boeHash,now));
  assert.throws(()=>parseZaldibarAdmin2024(page,listing,bases,'0'.repeat(64),boe,boeHash,now));
  assert.throws(()=>parseZaldibarAdmin2024(page,listing,bases,basesHash,boe,'0'.repeat(64),now));
});
