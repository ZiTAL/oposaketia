import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GARES_ARCHITECT_BON,parseGaresArchitect2026} from '../scripts/scrapers/gares-architect-2026';

const bon=`<h2>BOLETÍN Nº 113 - 11 de junio de 2026</h2><p class="a-denominacion">PUENTE LA REINA</p>
<p>1.1. Es objeto de la presente convocatoria la cobertura mediante oposición y con carácter laboral de la plaza de arquitecto/a técnico/a-aparejador/a al servicio del Ayuntamiento de Puente la Reina / Gares.</p>`;
const municipal='<p>una plaza de Arquitecto/a Técnico/a – Aparejador/a Municipal</p><p>desde el 12 de junio hasta el 11 de julio de 2026</p><p>PLAZO FINALIZADO</p>';

test('imports only the verified closed Gares architect call',()=>{
  const call=parseGaresArchitect2026(bon,municipal,'2026-12-03T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2026-07-11');
  assert.equal(call.places,1);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,GARES_ARCHITECT_BON);
  assert.throws(()=>parseGaresArchitect2026(bon.replace('PUENTE LA REINA','TUDELA'),municipal,'2026-12-03T00:00:00Z'));
  assert.throws(()=>parseGaresArchitect2026(bon,municipal.replace('11 de julio','12 de julio'),'2026-12-03T00:00:00Z'));
});
