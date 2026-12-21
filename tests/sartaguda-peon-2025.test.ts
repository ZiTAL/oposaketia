import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BANDO,NOTICE,parseSartagudaPeon2025} from '../scripts/scrapers/sartaguda-peon-2025';

const now='2026-12-21T12:00:00Z';
const hash='132299204d547c6910a0f357c3cc107677c5d50baa389cf440345ebfc469d55c';
const html=`<body><h1>BANDO MUNICIPAL – OFERTA PÚBLICA DE EMPLEO</h1>
<p>El Ayuntamiento de Sartaguda informa de la apertura de un proceso de contratación temporal para cubrir un puesto de Peón de Servicios Múltiples</p>
<p>Duración: 12 meses</p><p>hasta el 26 de febrero de 2025 a las 14:00 horas</p>
<img src="${BANDO}"></body>`;

test('Sartaguda imports only the signed, expired municipal peón notice',()=>{
  const call=parseSartagudaPeon2025(html,hash,now);
  assert.equal(call.sourceUrl,NOTICE);
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-02-26');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].sha256,hash);
  assert.throws(()=>parseSartagudaPeon2025(html,'wrong',now));
  assert.throws(()=>parseSartagudaPeon2025(html.replace('2025','2026'),hash,now));
  assert.throws(()=>parseSartagudaPeon2025(html.replace(BANDO,'/missing.jpg'),hash,now));
});
