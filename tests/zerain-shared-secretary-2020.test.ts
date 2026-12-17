import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseZerainSharedSecretary2020} from '../scripts/scrapers/zerain-shared-secretary-2020';

const html=`<main>Segura, Zerain eta Mutiloako Udal elkartea 2020/06/25 - 2020/07/22 <a href="${BASES}">OINARRIAK</a></main>`;
const bases='AGRUPACIÓN DE MUNICIPIOS DE SEGURA, de 5 de junio de 2020 en Zerain y Mutiloa puesto de trabajo de secretario/a inter- ventor/a de tercer grado de la Asociación Municipal Segura En cuanto a la jornada laboral, en Segura será el 60 %, en Zerain el 20 % y en Mutiloa el 20 % Grupo de Clasificación A1 título universitario de licenciatura o grado perfil lingüístico 4 20 días hábiles TEMARIO';
const digest='aa2c2dd2208cd8b3bd8ec3dec454d348b7a903ee991cce2aaff1c264ceddf4c2';
const now='2026-12-17T00:00:00Z';

test('Zerain records the verified historical shared secretary call',()=>{
  const call=parseZerainSharedSecretary2020(html,bases,digest,now);
  assert.equal(call.organization,'Agrupación de municipios de Segura, Zerain y Mutiloa');
  assert.equal(call.places,1);assert.equal(call.deadline,'2020-07-22');
  assert.equal(call.status,'Cerrada');assert.equal(call.syllabusUrl,BASES);
  assert.equal(call.documents[0].sha256,digest);
});

test('Zerain refuses an unlinked, changed, or unrelated official document',()=>{
  assert.throws(()=>parseZerainSharedSecretary2020(html.replace(BASES,'/other.pdf'),bases,digest,now));
  assert.throws(()=>parseZerainSharedSecretary2020(html,bases.replace('Zerain el 20 %','Zerain el 0 %'),digest,now));
  assert.throws(()=>parseZerainSharedSecretary2020(html,bases,'0'.repeat(64),now));
});
