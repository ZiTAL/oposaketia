import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASES,NOTICE,parseArraiaMaeztuPools2026} from '../scripts/scrapers/arraia-maeztu-pools-2026';

const page=`<article><h1>Convocatoria Bolsa de Trabajo de socorristas/taquilleros</h1><p>13 hasta el 24 de mayo</p><a href="${BASES}">BASES</a><a href="${NOTICE}">BANDO</a></article>`;
const bases='BASES SELECCIÓN TAQUILLEROS/SOCORRISTAS creación de una bolsa de trabajo periodo del 12 de junio al 6 de septiembre título oficial de socorrismo Perfil lingüístico 1, 2 o 3 del IVAP desde el día 13 hasta el día 24 de abril una única fase de concurso';
const basesHash='c1d317e7811ef0474098a534bbe7961521d44a2ebcde5250641a5e2dacf963a8';
const noticeHash='473d0c4519d53b57ebe6a040796abf61fde918bf999c9fd503a0c7565d13572e';
const now='2026-12-04T00:00:00.000Z';

test('Arraia-Maeztu records the historical pool without inventing a deadline or fixed positions',()=>{
  const call=parseArraiaMaeztuPools2026(page,bases,basesHash,noticeHash,now);
  assert.equal(call.status,'Cerrada');
  assert.equal(call.deadline,null);
  assert.equal(call.places,null);
  assert.deepEqual(call.topics,[]);
  assert.deepEqual(call.documents.map(document=>document.url),[BASES,NOTICE]);
  assert.match(call.description,/13 al 24 de mayo.*13 al 24 de abril/);
});

test('Arraia-Maeztu rejects changed official files or missing municipal links',()=>{
  assert.throws(()=>parseArraiaMaeztuPools2026(page,bases,'0'.repeat(64),noticeHash,now));
  assert.throws(()=>parseArraiaMaeztuPools2026(page,bases,basesHash,'0'.repeat(64),now));
  assert.throws(()=>parseArraiaMaeztuPools2026(page.replace(NOTICE,'https://example.com/notice.pdf'),bases,basesHash,noticeHash,now));
});
