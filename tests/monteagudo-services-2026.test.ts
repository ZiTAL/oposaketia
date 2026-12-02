import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BASES,parseMonteagudoServices2026} from '../scripts/scrapers/monteagudo-services-2026';

const html=`<div class="e-con"><p>BASES DE LA CONVOCATORIA PARA LA CONTRATACIÓN DE FORMA TEMPORAL DE DOS PERSONAS CON FUNCIONES DE AUXILIAR-PEÓN DE SERVICIOS MÚLTIPLES PARA LA MEJORA DE LAS DOTACIONES PÚBLICAS DE MONTEAGUDO</p><div><a href="${BASES}">Consulta aquí las bases</a></div></div>`;
const bases='CONTRATACIÓN DE FORMA TEMPORAL DE DOS personas; serán contratados temporalmente por el Ayuntamiento de Monteagudo. Disponer del permiso de circulación B en vigor. Solicitudes hasta el 1 de junio de 2026 a las 13.45 h.';
const digest='5ca7dab17ae22e22308f861346a1011478829a7b17414115dcb7dd8fd7f96ea2';

test('Monteagudo: municipal employer, exact places and closed deadline come from the signed bases',()=>{
  const call=parseMonteagudoServices2026(html,bases,digest,'2026-12-02T00:00:00Z');
  assert.equal(call.organization,'Ayuntamiento de Monteagudo');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-06-01');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0]?.sha256,digest);
});

test('Monteagudo: a changed basis or missing official link stops extraction',()=>{
  assert.throws(()=>parseMonteagudoServices2026(html,bases,'0'.repeat(64),'2026-12-02T00:00:00Z'));
  assert.throws(()=>parseMonteagudoServices2026(html.replace(BASES,'https://example.com/other.pdf'),bases,digest,'2026-12-02T00:00:00Z'));
});
