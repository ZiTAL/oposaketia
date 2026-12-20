import test from 'node:test';
import assert from 'node:assert/strict';
import {BANDO,parseBargotaPeon2023} from '../scripts/scrapers/bargota-peon-2023';

const now='2026-12-20T16:30:00Z';
const sha256='46aee18d2442cbb92c3617b1caefcf4b8fe1d3a775a28b3c41c057d4f1c929c0';
const html=`<article><h1>Bando Contratación de Peon</h1><a href="${BANDO}">CONTRATACIÓN PEÓN</a></article>`;
const pdf='COMISIÓN GESTORA DEL AYUNTAMIENTO DE BARGOTA CONTRATACIÓN DE UN PEÓN DE SERVICIOS MÚLTIPLES, DURANTE 6 MESES . 20 HORAS SEMANALES. PARA EL 31 MARZO VIERNES 14 de abril a las 14,00 horas Bargota a 10 de marzo de 2023';

test('Bargota: verified municipal PDF yields one closed 2023 peón call',()=>{
  const call=parseBargotaPeon2023(html,pdf,sha256,now);
  assert.equal(call.organization,'Ayuntamiento de Bargota');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2023-04-14');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BANDO]);
  assert.throws(()=>parseBargotaPeon2023(html,pdf,'0'.repeat(64),now));
  assert.throws(()=>parseBargotaPeon2023(html.replace(BANDO,'https://example.com/notice.pdf'),pdf,sha256,now));
  assert.throws(()=>parseBargotaPeon2023(html,pdf.replace('BARGOTA','OTHER'),sha256,now));
});
