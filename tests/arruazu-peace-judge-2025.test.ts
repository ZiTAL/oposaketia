import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseArruazuPeaceJudge2025} from '../scripts/scrapers/arruazu-peace-judge-2025';

const now='2026-12-20T00:00:00.000Z';
const html=`<h2>BOLETÍN Nº 74 - 14 de abril de 2025</h2><p class="a-denominacion">ARRUAZU</p>
<p>Vacante de juez de paz sustituto</p><p>El Ayuntamiento de Arruazu anuncia vacante para la provisión del cargo de Juez de Paz sustituto de este municipio, estableciéndose un plazo de quince días hábiles durante el cual las personas que reuniendo las condiciones legales estén interesadas en su elección pueden presentar instancias.</p><p>Código del anuncio: L2504832</p>`;

test('Arruazu records the historical judicial appointment without inferred qualifications or deadline',()=>{
  const call=parseArruazuPeaceJudge2025(html,now);
  assert.equal(call.organization,'Ayuntamiento de Arruazu');
  assert.equal(call.places,1);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,NOTICE);
});

test('Arruazu rejects another municipality, issue, or changed announcement',()=>{
  assert.throws(()=>parseArruazuPeaceJudge2025(html.replace('a-denominacion">ARRUAZU','a-denominacion">ARAKIL'),now));
  assert.throws(()=>parseArruazuPeaceJudge2025(html.replace('BOLETÍN Nº 74','BOLETÍN Nº 75'),now));
  assert.throws(()=>parseArruazuPeaceJudge2025(html.replace('L2504832','L2504833'),now));
});
