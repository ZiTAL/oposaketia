import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseGaintzaPeaceJudge2026} from '../scripts/scrapers/gaintza-peace-judge-2026';

const html=`<div class="portlet-body"><a href="${NOTICE}">pdf</a>Lan eskaintza Bake Epailea eta Bake Epaile ordea</div>`;
const notice='2026ko ekainaren 8a AYUNTAMIENTO DE GAINTZA Juez de Paz y Juez de Paz sustituto se convoca la inscripción de los aspirantes quince días hábiles No se exige titulación específica alguna El cargo de Juez es por cuatro años';
const sha='fb5c4198e9730e2671872acefa12bbfc9d49fb876139a0a1cdee298e51f1d037';
const now='2026-12-17T00:00:00.000Z';

test('Gaintza records the two peace judge appointments as a closed historical call',()=>{
  const call=parseGaintzaPeaceJudge2026(html,notice,sha,now);
  assert.equal(call.organization,'Ayuntamiento de Gaintza');
  assert.equal(call.places,2);
  assert.equal(call.group,'Sin clasificar');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,sha);
});

test('Gaintza rejects an unlinked or changed official notice',()=>{
  assert.throws(()=>parseGaintzaPeaceJudge2026(html.replace(NOTICE,'https://www.gaintza.eus/other'),notice,sha,now));
  assert.throws(()=>parseGaintzaPeaceJudge2026(html,notice,'0'.repeat(64),now));
  assert.throws(()=>parseGaintzaPeaceJudge2026(html,notice.replace('quince días hábiles',''),sha,now));
});
