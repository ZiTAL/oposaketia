import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseGernikaAuxAdmin2023} from '../scripts/scrapers/gernika-aux-admin-2023';

const sha='7b8321e3aae179de868fd358961946e4a257815b116d97c554970d3b140109ba';
const page=`<p>Ayuntamiento de Gernika-Lumo</p><p>Nº Plazas: 3</p><p>15/11/2023 - 14/12/2023</p><a href="${BASES}">Bases</a>`;
const boe='<p>Tres plazas de Auxiliar Administrativo/a, mediante el sistema de concurso-oposición, en turno libre.</p><p>12 de abril de 2023</p>';
const bases='BOB-2022e248-(II-6213) Se convocan 3 plazas de Auxiliar Administrativo de Tramitación de Expedientes Graduado en Educación Secundaria Obligatoria o equivalente perfil lingüístico de euskera 2';
const now='2026-12-16T00:00:00.000Z';

test('Gernika-Lumo historical call uses the official period and links its syllabus',()=>{
  const call=parseGernikaAuxAdmin2023(page,boe,bases,sha,now);
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2023-12-14');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.equal(call.documents[0].sha256,sha);
});

test('Gernika-Lumo call rejects missing or changed official evidence',()=>{
  assert.throws(()=>parseGernikaAuxAdmin2023(page.replace(BASES,'/other.pdf'),boe,bases,sha,now));
  assert.throws(()=>parseGernikaAuxAdmin2023(page,boe,bases,'0'.repeat(64),now));
  assert.throws(()=>parseGernikaAuxAdmin2023(page.replace('14/12/2023',''),boe,bases,sha,now));
  assert.throws(()=>parseGernikaAuxAdmin2023(page,boe.replace('12 de abril de 2023',''),bases,sha,now));
});
