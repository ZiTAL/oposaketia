import assert from 'node:assert/strict';
import test from 'node:test';
import {BASES,PAGE,parseElortzibarPolice2026} from '../scripts/scrapers/elortzibar-police-2026';

const html=`<div class="caja-contenido"><h1>Convocatoria de auxiliares de policía local</h1><p>Ayuntamiento del Valle de Elorz / Elortzibar, resolución 2026-1454</p><a href="${BASES}">Bases</a></div>`;
const bases='AYUNTAMIENTO DEL VALLE DE ELORZ. Contratación temporal, de auxiliares de policía local. Contar con la habilitación como Auxiliar de Policía Local expedida por la Escuela de Seguridad y Emergencias de Navarra. Presentación antes de las 24 horas del día 10 de diciembre de 2026. ANEXO I Temario Prueba teórica';
const digest='985ef6b35465fbe22bcc16d349097faafeb7582a2c6daeb3d218b5be6b1c99ad';
const now='2026-12-01T00:00:00Z';

test('Elortzibar retains only the documented temporary hiring list',()=>{
  const call=parseElortzibarPolice2026(html,bases,digest,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.deadline,'2026-12-10');
  assert.equal(call.places,null);
  assert.equal(call.documents[0].url,BASES);
  assert.equal(call.topics.length,4);
});

test('Elortzibar rejects changed identity, official document or qualification',()=>{
  assert.throws(()=>parseElortzibarPolice2026(html.replace('Valle de Elorz','Otro municipio'),bases,digest,now));
  assert.throws(()=>parseElortzibarPolice2026(html,bases,'0'.repeat(64),now));
  assert.throws(()=>parseElortzibarPolice2026(html,bases.replace('habilitación como Auxiliar de Policía Local','otra acreditación'),digest,now));
});
