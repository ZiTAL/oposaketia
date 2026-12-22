import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {parseAeatListing,parseAeatDetail,parseAeatBoe,AEAT_LABOUR} from '../scripts/scrapers/aeat';

test('discovers free entry calls from the reusable AEAT labour listing',()=>{
  const html='<h1>Personal laboral. Convenio colectivo AEAT</h1><a href="/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/turno-libre-future.html">Turno libre. Grupos nuevos. OEP futura</a><a href="/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/promocion-interna.html">Promoción interna</a>';
  assert.deepEqual(parseAeatListing(html),[new URL('/Sede/trabajar-agencia-tributaria/personal-laboral-convenio-colectivo-aeat/turno-libre-future.html',AEAT_LABOUR).href]);
});

test('retains a call only when the BOE annex identifies Basque locations',()=>{
  const detail=parseAeatDetail('<h1>Turno libre. Grupos T3 y T5</h1><a href="https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27151">Reseña Convocatoria</a><a href="https://sede.agenciatributaria.gob.es/bases.pdf">Convocatoria. Bases</a>',AEAT_LABOUR);
  assert.equal(detail?.boeUrl,'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-27151');
  assert.deepEqual(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica de las plazas convocadas. Delegación Especial de País Vasco. | Bizkaia. | 1 Delegación Especial de País Vasco. | Gipuzkoa. | 1</div>')?.provinces,['Bizkaia','Gipuzkoa']);
  assert.equal(parseAeatBoe('<div id="texto">Agencia Estatal de Administración Tributaria. Distribución geográfica. Madrid. | 3</div>'),null);
});
