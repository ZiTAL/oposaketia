import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,parseIrunPolice2026} from '../scripts/scrapers/irun-police-2026';

const index=`<li class="cerrada"><a href="/eu/enplegua/13-police?ide=5889">CONVOCATORIA DE CUERPOS DE POLICIA DEL PAIS VASCO (7 AGENTES DE POLICIA LOCAL EN IRUN)</a></li>`;
const notice=`<body>N.º 207, jueves 29 de octubre de 2026 4557 Irun.
Estar en posesión del título de Bachiller o equivalente
El plazo de presentación de solicitudes será de 20 días hábiles
La determinación de los contenidos se realizará de acuerdo a lo recogido en programa que se adjunta como Anexo II</body>`;
const now='2026-12-17T00:00:00Z';

test('Irun imports the closed police allocation with official notice and program links',()=>{
  const call=parseIrunPolice2026(index,notice,now);
  assert.equal(call.places,7);
  assert.equal(call.group,'C1');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.syllabusUrl,BASES);
  assert.deepEqual(call.documents.map(document=>document.url),[NOTICE,BASES]);
  assert.match(call.description,/Cuatro plazas|cuatro plazas/);
});

test('Irun rejects changed or unrelated listing and notice',()=>{
  assert.throws(()=>parseIrunPolice2026(index.replace('7 AGENTES','6 AGENTES'),notice,now));
  assert.throws(()=>parseIrunPolice2026(index,notice.replace('4557','4558'),now));
});
