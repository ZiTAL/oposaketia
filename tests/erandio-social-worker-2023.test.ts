import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GENERAL,SPECIFIC,parseErandioSocialWorker2023} from '../scripts/scrapers/erandio-social-worker-2023';

const html=`<body>Ayuntamiento de Erandio Trabajador/a social 11/10/2023 - 09/11/2023 Nº Plazas: 2 <a href="${GENERAL}">BASES GENERALES</a><a href="${SPECIFIC}">BASES ESPECIFICAS</a></body>`;
const general='BOB-2022a237-(II-5513) Ayuntamiento de Erandio';
const specific='BOB-2022a241-(II-5627) Ayuntamiento de Erandio 2 plazas de Trabajador/a Social acceso libre por concurso DIPLOMATURA O GRADO TRABAJO SOCIAL 26/04/2018 perfil lingüístico de euskera 3 carácter no preceptivo';
const generalHash='414144b1d3048a297f0b7604560325280030d9ebc97353cff314ace5aa1de898';
const specificHash='9269b0e83410040b4322a159145a01245325a36bad138bd6b4ee182f79fd866c';
const now='2026-12-14T00:00:00Z';

test('Erandio includes only the verified historical social worker process',()=>{
  const call=parseErandioSocialWorker2023(html,general,generalHash,specific,specificHash,now);
  assert.equal(call.organization,'Ayuntamiento de Erandio');assert.equal(call.places,2);
  assert.equal(call.deadline,'2023-11-09');assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['trabajo-social']);
  assert.equal(call.language,null);assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,generalHash);assert.equal(call.documents[1].sha256,specificHash);
});

test('Erandio rejects changed listing and bases',()=>{
  assert.throws(()=>parseErandioSocialWorker2023(html.replace('09/11/2023','10/11/2023'),general,generalHash,specific,specificHash,now));
  assert.throws(()=>parseErandioSocialWorker2023(html.replace(SPECIFIC,'/other.pdf'),general,generalHash,specific,specificHash,now));
  assert.throws(()=>parseErandioSocialWorker2023(html,general,'0'.repeat(64),specific,specificHash,now));
  assert.throws(()=>parseErandioSocialWorker2023(html,general,generalHash,specific,'0'.repeat(64),now));
});
