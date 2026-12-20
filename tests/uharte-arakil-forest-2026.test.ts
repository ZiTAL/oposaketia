import test from 'node:test';
import assert from 'node:assert/strict';
import {PAGE,BANDO,BASES,BANDO_SHA,BASES_SHA,parseUharteArakilForest2026} from '../scripts/scrapers/uharte-arakil-forest-2026';

const now='2026-12-21T00:00:00Z';
const html=`<main><h1>CONTRATACIÓN DE UNA PERSONA DESEMPLEADA PARA TRABAJOS FORESTALES</h1><a href="${BANDO}">Bando</a><a href="${decodeURI(BASES).replaceAll('ó','Ã³')}">Bases</a></main>`;
const bando='UHARTE ARAKILGO UDALA/AYUNTAMIENTO DE UHARTE ARAKIL. Inscripción antes del 24 de abril de 2026.';
const bases='CONVOCATORIA CONTRATACIÓN PEÓN TRABAJOS FORESTALES. Del 04/05/2026 al 15/10/2026. Graduado Escolar o equivalente. Documentación antes de las 12 horas del día 24 de abril de 2026.';

test('Uharte Arakil: only the signed historical forestry call is extracted',()=>{
  const call=parseUharteArakilForest2026(html,bando,BANDO_SHA,bases,BASES_SHA,now);
  assert.equal(call.sourceUrl,PAGE);
  assert.equal(call.organization,'Ayuntamiento de Uharte Arakil');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-04-24');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.sha256),[BASES_SHA,BANDO_SHA]);
  assert.throws(()=>parseUharteArakilForest2026(html,bando,BANDO_SHA,bases,'0'.repeat(64),now));
  assert.throws(()=>parseUharteArakilForest2026(html.replace(decodeURI(BASES).replaceAll('ó','Ã³'),'https://example.org/bases.pdf'),bando,BANDO_SHA,bases,BASES_SHA,now));
  assert.throws(()=>parseUharteArakilForest2026(html,bando,BANDO_SHA,bases.replace('24 de abril','25 de abril'),BASES_SHA,now));
});
