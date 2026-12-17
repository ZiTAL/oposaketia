import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDebaSecretary2025,INDEX,PAGE,BASES} from '../scripts/scrapers/deba-secretary-2025';

const now='2026-12-17T12:00:00.000Z';
const sha='a78acad7d6f4108355e553702b8814b366674be75bf80ff37dc1e4a0374239ea';
const index=`<a href="${PAGE}">Secretario/a (clase segunda) - Concurso-oposición - Interinidad</a>`;
const page='<a href="http://backend:8080/Plone/es/tramites/empleo-municipal/secretario-a-clase-segunda-concurso-oposicion-interinidad/c2506590.pdf/@@download/file">04/12/2025 Bases generales</a>';
const bases='Decreto de Alcaldía 603/2025 puesto de Secretaría (clase segunda) sistema de concurso-oposición Grupo: A1 Perfil lingüístico: C2C2, preceptivo licenciatura o grado dentro del plazo de 10 días ANEXO I TEMARIO';

test('Deba imports only the documented historical secretary call',()=>{
  const call=parseDebaSecretary2025(index,page,bases,sha,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.documents[0].sha256,sha);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.language?.level,'C2');
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseDebaSecretary2025(index.replace(PAGE,INDEX),page,bases,sha,now));
  assert.throws(()=>parseDebaSecretary2025(index,page.replace('c2506590.pdf','other.pdf'),bases,sha,now));
  assert.throws(()=>parseDebaSecretary2025(index,page,bases,'0'.repeat(64),now));
  assert.throws(()=>parseDebaSecretary2025(index,page,bases.replace('C2C2, preceptivo','C1, no preceptivo'),sha,now));
});
