import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,POST,RESOLUTION,parseLuquinSecretary2022} from '../scripts/scrapers/luquin-secretary-2022';

const post=JSON.stringify({id:1054,title:{rendered:'CONVOCATORIA SECRETARÍA/INTERVENCIÓN'},content:{rendered:`<a href="${RESOLUTION}">Resolución</a><a href="${BASES}">Bases</a>`}});
const bases='AGRUPACIÓN DE AYUNTAMIENTOS DE IGÚZQUIZA, BARBARIN, LUQUIN provisión temporal mediante el sistema de concurso-oposición Grado en Derecho Grado en Ciencias Políticas y de la Administración Licenciatura en Sociología o Licenciatura en Ciencias Políticas y Sociología permiso de conducción B y de vehículo propio 29 de mayo de 2022';
const resolutionHash='3ca882682a5510a23653baed273f7193587b74ab66c2f2d841db0a6b2673c01a';
const basesHash='f614aa0e5614951116147c72dd837f0aef8ddfec645a5026aa044e85cf92b22d';
const now='2026-12-21T00:00:00Z';

test('imports the documented historical joint secretary call',()=>{
  const call=parseLuquinSecretary2022(post,resolutionHash,bases,basesHash,now);
  assert.equal(call.sourceUrl,POST);
  assert.equal(call.deadline,'2022-05-29');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['derecho','ciencias-politicas','sociologia']);
  assert.equal(call.syllabusUrl,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[RESOLUTION,BASES]);
});

test('rejects missing official links, changed documents and altered selection facts',()=>{
  assert.throws(()=>parseLuquinSecretary2022(post.replace(BASES,'https://example.com/bases.pdf'),resolutionHash,bases,basesHash,now));
  assert.throws(()=>parseLuquinSecretary2022(post,'wrong',bases,basesHash,now));
  assert.throws(()=>parseLuquinSecretary2022(post,resolutionHash,bases,'wrong',now));
  assert.throws(()=>parseLuquinSecretary2022(post,resolutionHash,bases.replace('29 de mayo de 2022','30 de mayo de 2022'),basesHash,now));
});
