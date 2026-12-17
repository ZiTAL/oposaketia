import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseMutiloaServices2025} from '../scripts/scrapers/mutiloa-services-2025';

const html=`<main>Mutiloako udala 2025/02/18 - 2025/03/17 <a href="${BASES}">OINARRIAK</a></main>`;
const bases='AYUNTAMIENTO DE MUTILOA GAO-I-2025-00365 una plaza de Operario de Servicios Múltiples Concurso-Oposición libre Carácter: Laboral Perfil lingüístico: 1, preceptivo Certificado de escolaridad y permiso de conducir clase B1 ANEXO I TEMARIO Tema 15. Averías y reparaciones elementales';
const digest='5d9d390e3f5af8f0278185fa293a8d6ded5226958e678a421a8fce61287d2486';
const now='2026-12-17T00:00:00Z';

test('Mutiloa records the verified historical labour call',()=>{
  const call=parseMutiloaServices2025(html,bases,digest,now);
  assert.equal(call.organization,'Ayuntamiento de Mutiloa');
  assert.equal(call.places,1);assert.equal(call.deadline,'2025-03-17');
  assert.equal(call.status,'Cerrada');assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,digest);
});

test('Mutiloa refuses an unlinked, changed, or unrelated official document',()=>{
  assert.throws(()=>parseMutiloaServices2025(html.replace(BASES,'/other.pdf'),bases,digest,now));
  assert.throws(()=>parseMutiloaServices2025(html,bases.replace('Carácter: Laboral','Carácter: Funcionario'),digest,now));
  assert.throws(()=>parseMutiloaServices2025(html,bases,'0'.repeat(64),now));
});
