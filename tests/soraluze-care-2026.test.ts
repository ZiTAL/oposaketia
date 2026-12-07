import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseSoraluzeCare2026} from '../scripts/scrapers/soraluze-care-2026';

const page='2026LES001 Oinarriak.pdf Behin-betiko emaitzak sin.pdf';
const bases='DINAMIZADOR/A DEL ECOSISTEMA COMUNITARIO DE CUIDADOS Grupo de clasificación: A2 Trabajo Social, Educación Social o Pedagogía Perfil Lingüístico 3 de euskera 5 días hábiles contados a Fase de oposición: Entrevista';
const results='junio de 2026 resultados definitivos';
const basesHash='37476285466f598e8a2dc5df033a7cdb0ba3b4f79ca3aacbc210ef6c9531e73a';
const resultsHash='a648ff50b1e5f5ceb1d4e04641e6a3e8506acfe4fdb32b5477ebd1f51d3959ee';
const now='2026-12-07T00:00:00.000Z';

test('Soraluze records the closed interim call without inventing a deadline or syllabus',()=>{
  const call=parseSoraluzeCare2026(page,bases,basesHash,results,resultsHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.documents[0]?.url,BASES);
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.language?.level,'C1');
});

test('Soraluze rejects changed documents and missing qualification evidence',()=>{
  assert.throws(()=>parseSoraluzeCare2026(page,bases,'0'.repeat(64),results,resultsHash,now));
  assert.throws(()=>parseSoraluzeCare2026(page,bases,basesHash,results,'0'.repeat(64),now));
  assert.throws(()=>parseSoraluzeCare2026(page,bases.replace('Trabajo Social,',''),basesHash,results,resultsHash,now));
});
