import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePetillaStabilization2022,PETILLA_BASES} from '../scripts/scrapers/petilla-stabilization-2022';

const page='<h1>PROCESO DE ESTABILIZACIÓN PETILLA DE ARAGÓN</h1><a href="https://www.petilladearagon.org/wp-content/uploads/2023/07/14-2022-convocatoria-OPE.pdf">Bases</a><p>VALORACIÓN DEFINITIVA</p>';
const news=`<p>RESOLUCIÓN Nº 14/2022</p><a href="${PETILLA_BASES}">Descarga el documento</a>`;
const bases=`RESOLUCIÓN Nº 14/2022 de Alcalde-Presidente del Ayuntamiento de Petilla de Aragón, mediante concurso de méritos.
ANEXO I. AY U N TA M I E N TO D E P E T I L L A D E ARAGÓN. 1 Oficial administrativo C Funcionario 20,5% título de Bachillerato, título de Formación Profesional de segundo grado o equivalente. Carnet de conducir B.`;
const hash='5f47194d7023a00f6bd30767c9161755e61b61a8388678f87b264b499a101c1b';

test('imports the documented historical Petilla call without an invented deadline or syllabus',()=>{
  const call=parsePetillaStabilization2022(page,news,bases,hash,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Petilla de Aragón');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,PETILLA_BASES);
  assert.throws(()=>parsePetillaStabilization2022(page,news,bases,'wrong','2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePetillaStabilization2022(page,news,bases.replace('conducir B','conducir C'),hash,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePetillaStabilization2022(page.replace('VALORACIÓN DEFINITIVA',''),news,bases,hash,'2026-12-02T00:00:00Z'));
  assert.throws(()=>parsePetillaStabilization2022(page,news.replace(PETILLA_BASES,'/other.pdf'),bases,hash,'2026-12-02T00:00:00Z'));
});
