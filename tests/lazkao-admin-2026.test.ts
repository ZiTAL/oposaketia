import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NOTICE,parseLazkaoAdmin2026} from '../scripts/scrapers/lazkao-admin-2026';

const text=`CONVOCATORIA PARA CUBRIR TEMPORALMENTE EL PUESTO DE
ADMINISTRATIVO/A DE ATENCIÓN CIUDADANA Y RECAUDACIÓN
contratación de una persona administrativa para sustituir a la persona trabajadora en situación de incapacidad temporal
Título de Bachiller, Técnico Superior o equivalente
Tener nivel C1 de Euskera
finalizando el plazo el 02 de diciembre de 2026`;
const sha='961985ef9ee64c815a17c1fa662d9926b20b7a89b1d508d7c3ffabe1227f5242';

test('Lazkao historical notice preserves the published terms',()=>{
  const call=parseLazkaoAdmin2026(text,sha,'2026-12-07T00:00:00Z');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,'2026-12-02');
  assert.equal(call.places,1);
  assert.deepEqual(call.language,{name:'euskera',level:'C1'});
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,NOTICE);
});

test('Lazkao scraper rejects a changed or unrelated notice',()=>{
  assert.throws(()=>parseLazkaoAdmin2026(text,'0'.repeat(64),'2026-12-07T00:00:00Z'));
  assert.throws(()=>parseLazkaoAdmin2026(text.replace('CIUDADANA Y RECAUDACIÓN','OTRO PUESTO'),sha,'2026-12-07T00:00:00Z'));
});
