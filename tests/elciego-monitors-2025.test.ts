import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,parseElciegoMonitors2025} from '../scripts/scrapers/elciego-monitors-2025';

const text=`BASES PARA LA CONVOCATORIA DE CONTRATACIÓN DE PERSONAL LABORAL TEMPORAL EN EL AYUNTAMIENTO DE ELCIEGO
MONITORES/AS DE LOS UDALEKUS O RINCONES DE JUEGO
Las plazas ofertadas se estiman sean 2 ó 3 dependiendo del número participantes
Monitor de ocio y tiempo libre. Dos primeros cursos de Magisterio
VALORACIÓN DE PROYECTOS
El plazo para la presentación de solicitudes finaliza el día 13 de junio de 2025 a las 14.00 h.
Se formará una Bolsa de empleo`;
const sha='ff4e195485bed3f70039d0e9e9946b55b2551137ac474982cd70ceee9d319539';

test('Elciego preserves the variable number of hires and verified historical deadline',()=>{
  const call=parseElciegoMonitors2025(text,sha,'2026-12-04T00:00:00Z');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2025-06-13');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.topics,[]);
  assert.equal(call.syllabusUrl,null);
  assert.equal(call.documents[0].url,BASES);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.doesNotMatch(call.requirements.join(' '),/euskera|B1|B2|C1/i);
});

test('Elciego rejects changed or unrelated bases',()=>{
  assert.throws(()=>parseElciegoMonitors2025(text,'0'.repeat(64),'2026-12-04T00:00:00Z'));
  assert.throws(()=>parseElciegoMonitors2025(text.replace('MONITORES/AS DE LOS UDALEKUS O RINCONES DE JUEGO','OTRO'),sha,'2026-12-04T00:00:00Z'));
});
