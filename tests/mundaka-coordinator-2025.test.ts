import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MUNDAKA_BASES,MUNDAKA_NOTICE,parseMundakaCoordinator2025} from '../scripts/scrapers/mundaka-coordinator-2025';

const notice='Ayuntamiento de Mundaka. una plaza de Coordinador/a Cultural Deportivo.';
const bases='Se convoca 1 plaza de COORDINADOR/A CULTURAL DEPORTIVO; titulación de Bachiller / FPII o equivalente.';
const noticeHash='ae15f649d41cc98a8edb5b144e4e14f9e7ac15b9e899316b0d2f70d29db75359';
const basesHash='ff143ece5000a27e85d6cbd36e3f81c7a03e1fce8f85a547d88ebe2bda21dfac';
const html=`<h4>Convocatoria actual</h4><div>[1 plaza] Coordinador/a cultural deportivo/a
  <table><tr><td><a href="${MUNDAKA_NOTICE}">Anuncio BOB</a><a href="${MUNDAKA_BASES}">Bases específicas</a></td>
  <td>Fecha inicio:02/12/2025 Fecha fin: 31/12/2025</td></tr></table></div>
  <h4>Convocatorias pasadas</h4><div>Otra convocatoria</div>`;

test('Mundaka imports only the verified closed 2025 coordinator call',()=>{
  const parse=(page=html,hash=basesHash)=>parseMundakaCoordinator2025(page,notice,noticeHash,bases,hash,'2026-12-08T00:00:00.000Z');
  const call=parse();
  assert.equal(call.status,'Cerrada');assert.equal(call.deadline,'2025-12-31');assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);assert.deepEqual(call.topics,[]);
  assert.equal(call.documents.length,2);
  assert.throws(()=>parse(html,'changed'));
  assert.throws(()=>parse(html.replace('31/12/2025','31/12/2026')));
  assert.throws(()=>parse(html.replace('Convocatoria actual','Convocatorias pasadas')));
});
