import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,PAGE,parseRiberaBajaAdminPool2025} from '../scripts/scrapers/ribera-baja-admin-pool-2025';

const page=`<html><body>Bolsa de Empleo de Auxiliar Administrativo <a href="${BASES}">Bases</a></body></html>`;
const bases=`Bases de convocatoria para la creación de una bolsa de trabajo
Estar en posesión del título de graduado en educación secundaria obligatoria o equivalente
Se establece como sistema de selección el concurso de méritos
Perfil lingüístico: 2 (B2 simétrico)`;
const notice='AYUNTAMIENTO DE RIBERA BAJA 2025-03269';
const hash='7024a9344544220c48925dc91c7ffaaa443a87e1954b0f1b72c588946a90cb51';
const noticeHash='c5883c5a6d727a94f50ac46fdc3da9b00ee10a682a38c0476494be37dda1c4c1';
const now='2026-12-07T00:00:00Z';

test('Ribera Baja work pool preserves the conditional language requirement and unknown appointment count',()=>{
  const call=parseRiberaBajaAdminPool2025(page,bases,hash,notice,noticeHash,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.places,null);
  assert.equal(call.language,null);
  assert.match(call.requirements.join(' '),/preceptividad vencida/);
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.acceptedQualifications,['eso']);
});

test('Ribera Baja rejects changed bases and unrelated municipal pages',()=>{
  assert.throws(()=>parseRiberaBajaAdminPool2025(page,bases,'0'.repeat(64),notice,noticeHash,now));
  assert.throws(()=>parseRiberaBajaAdminPool2025('<body>Other</body>',bases,hash,notice,noticeHash,now));
});
