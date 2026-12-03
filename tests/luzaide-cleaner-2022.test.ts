import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLuzaideCleaner2022,parseLuzaideProcess,LUZAIDE_BASES} from '../scripts/scrapers/luzaide-cleaner-2022';

const page=`<h1>Proceso de estabilización</h1><a href="${LUZAIDE_BASES}">CONVOCATORIA Y BASES CONCURSO DE MERITOS</a>`;
const bases=`ENTIDAD LOCAL CONVOCANTE AYUNTAMIENTO DE LUZAIDE/VALCARLOS
CERTIFICADO
Laboral               EDIFICIOS
LIMPIADOR/A    E                  50%                    ESCOLARIDAD O            NO           SI         NO
Fijo               MUNICIPALES
EQUIVALENTE                        euskera
El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente al de su publicación en el Boletín Oficial de Navarra.
https://luzaide-valcarlos.net/es/actualidad-noticias/proceso-estabilizacion/`;

test('Luzaide cleaner preserves the historical merit call and rejects changed identity or conditions',()=>{
  const pageHash=parseLuzaideProcess(page);
  const call=parseLuzaideCleaner2022(bases,'2026-12-03T00:00:00Z',pageHash,'pdf-hash');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,1);
  assert.equal(call.group,'E');
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.language,null);
  assert.deepEqual(call.topics,[]);
  assert.equal(call.documents[0].url,LUZAIDE_BASES);
  assert.throws(()=>parseLuzaideProcess(page.replace(LUZAIDE_BASES,'https://example.org/bases.pdf')));
  assert.throws(()=>parseLuzaideCleaner2022(bases.replace('50%','100%'),'2026-12-03T00:00:00Z',pageHash,'pdf-hash'));
  assert.throws(()=>parseLuzaideCleaner2022(bases.replace('NO           SI','SI           NO'),'2026-12-03T00:00:00Z',pageHash,'pdf-hash'));
});
