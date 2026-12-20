import test from 'node:test';
import assert from 'node:assert/strict';
import {BASES,BASES_SHA256,BON,parseArronizMusic2025} from '../scripts/scrapers/arroniz-music-2025';

const now='2026-12-20T12:00:00Z';
const bon=`<p class="a-denominacion">ARRÓNIZ</p><p>Convocatoria de pruebas selectivas para elaboración de listas de contratación temporal de Docentes de Música en las especialidades de Saxofón, Percusión, Guitarra y Canto</p><a href="${BASES}">Bases</a>`;
const board=`<a href="${BASES}">14 Febrero 2025 Convocatoria contratación temporal de docentes de música</a>`;
const bases='AYUNTAMIENTO DE ARRÓNIZ BASES REGULADORAS saxofón, percusión, guitarra y canto con destino a la escuela de música de Arróniz El plazo de presentación de solicitudes será de 15 días naturales contados a partir del día siguiente contrato laboral de duración temporal y a tiempo parcial';

test('Arróniz music call records only verified historical facts',()=>{
  const call=parseArronizMusic2025(bon,board,bases,BASES_SHA256,now);
  assert.equal(call.organization,'Ayuntamiento de Arróniz');
  assert.equal(call.sourceUrl,BON);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BON,BASES]);
});

test('Arróniz parser rejects changed identity, board link, bases, or PDF hash',()=>{
  assert.throws(()=>parseArronizMusic2025(bon.replace('ARRÓNIZ','OTRO'),board,bases,BASES_SHA256,now));
  assert.throws(()=>parseArronizMusic2025(bon,board.replace(BASES,'https://example.com/bases.pdf'),bases,BASES_SHA256,now));
  assert.throws(()=>parseArronizMusic2025(bon,board,bases.replace('BASES REGULADORAS',''),BASES_SHA256,now));
  assert.throws(()=>parseArronizMusic2025(bon,board,bases,'0'.repeat(64),now));
});
