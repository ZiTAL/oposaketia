import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseUltzamaForest2026} from '../scripts/scrapers/ultzama-forest-2026';
const html=readFileSync('tests/fixtures/ultzama-forest-2026.html','utf8');
test('Ultzama guard scraper requires the official bases and all 22 topics',()=>{
 const call=parseUltzamaForest2026(html,'2026-12-21T11:00:00Z');
 assert.equal(call.status,'Cerrada');assert.equal(call.places,1);assert.equal(call.topics.length,22);
 assert.equal(call.documents[0].kind,'bases');
 assert.throws(()=>parseUltzamaForest2026(html.replaceAll('trabajador fijo encuadrado en el nivel o grado D','trabajador temporal'),'2026-12-21T11:00:00Z'));
 assert.throws(()=>parseUltzamaForest2026(html.replaceAll('Tema 22.–','Tema 23.–'),'2026-12-21T11:00:00Z'));
});
