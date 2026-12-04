import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEZA_BASES,LEZA_BASES_SHA256,parseLezaLifeguards2026} from '../scripts/scrapers/leza-lifeguards-2026';

const board=`<h1>Tablón de anuncios</h1><a href="${LEZA_BASES}">ANUNCIO DE PROCESO DE SELECCION DE 2 SOCORRISTAS PARA LA PISCINA MUNICIPAL DE LEZA, JUNTO CON LAS BASES Y DECLARACION JURADA-CAMPAÑA 2026</a>`;
// Store only the hash in the repository; the live check fetches the official PDF.
test('Leza rejects changed or unlinked official bases',()=>{
  const now='2026-12-04T00:00:00.000Z';
  const call=parseLezaLifeguards2026(board,LEZA_BASES_SHA256,now);
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2026-06-02');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents[0].sha256,LEZA_BASES_SHA256);
  assert.deepEqual(call.topics,[]);
  assert.throws(()=>parseLezaLifeguards2026(board,'0'.repeat(64),now));
  assert.throws(()=>parseLezaLifeguards2026(board.replace('CAMPAÑA 2026','CAMPAÑA 2025'),LEZA_BASES_SHA256,now));
  assert.throws(()=>parseLezaLifeguards2026(board.replace(LEZA_BASES,'https://example.com/bases.pdf'),LEZA_BASES_SHA256,now));
});
