import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLeacheSecretary2022,LEACHE_BASES} from '../scripts/scrapers/leache-secretary-2022';

const title='RESOLUCIÓN 679/2022, de 1 de diciembre del director general de Administración Local y Despoblación, por la que se aprueba la convocatoria para la obtención de la habilitación y el acceso a los puestos de Secretaría e Intervención mediante el sistema excepcional de concurso de méritos';
function article(post='Agrupación de Ayuntamientos de Aibar / Oibar y Leache'){
  return `<h2>BOLETÍN Nº 262 - 30 de diciembre de 2022</h2><p class="a-ambito">1. Comunidad Foral de Navarra</p><p class="a-subseccion">1.2.2. Oposiciones y concursos. Oferta Pública de Empleo</p><p class="a-titulo">${title}</p><p class="foral-f-titulo2-t2-c">ANEXO III</p><p class="foral-f-titulo4-t8-c">Plazas vacantes de Secretaría convocadas</p><p class="tablas-c8-izquierda-c">${post}</p><p class="tablas-c8-izquierda-c">DISPOSICIÓN A. 6.ª</p><p class="tablas-c8-centro-c">100%</p><p class="foral-f-parrafo-c">La presentación de solicitudes de participación en la presente convocatoria deberá realizarse en el plazo de quince días naturales contados a partir del día siguiente al de su publicación.</p><p class="foral-f-parrafo-c">–Grado o licenciatura en Derecho.</p><p class="foral-f-parrafo-c">–Grado o licenciatura en Ciencias Políticas y de la Administración o licenciatura en Sociología o licenciatura en Ciencias Políticas y Sociología.</p>`;
}

test('Leache historical source requires the official BON identity and the precise shared post',()=>{
  const now='2026-12-21T00:00:00Z';
  const call=parseLeacheSecretary2022(article(),now);
  assert.equal(call.sourceId,'leache-secretary-2022');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,['derecho','ciencias-politicas','sociologia']);
  assert.equal(call.documents[0].url,LEACHE_BASES);
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseLeacheSecretary2022(article('Agrupación de Ayuntamientos de Aibar / Oibar'),now));
  assert.throws(()=>parseLeacheSecretary2022(article().replace('100%','50%'),now));
  assert.throws(()=>parseLeacheSecretary2022(article().replace('quince días naturales','treinta días naturales'),now));
});
