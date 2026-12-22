import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ONDARROA_IVAP_SEARCH,parseOndarroaSearch,parseOndarroaDetail} from '../scripts/scrapers/ondarroa';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1793086249184/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/10/22/II-5408_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  '1 plaza de Técnico/a de Deportes, en el Ayuntamiento de Ondarroa',
  `1 plaza de Técnico/a de Deportes, en el Ayuntamiento de Ondarroa Ofertante: Ayuntamiento de Ondarroa (Ondarroa - Bizkaia) Nº Plazas: 0 ${state==='cerrado'?'Plazo de inscripción cerrado (03/10/2026 - 30/10/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'}`,
);

const detailHtml=(offerer='Ayuntamiento de Ondarroa')=>
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${offerer}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Titulación: Grado en Ciencias de la Actividad Física y del Deporte o equivalente</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">30/10/2026</div></div>`+
  `<a href="${basesUrl}">Convocatoria/Bases</a>`;

test('Ondarroa discovery reads only Ondarroa calls from the official IVAP search',()=>{
  assert.equal(new URL(ONDARROA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const listings=parseOndarroaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-10-30');
  assert.equal(listings[0].startDate,'2026-10-03');
  assert.equal(listings[0].places,null);

  const other=card(detailUrl.replace('1793086249184','other'),'Otro','Ofertante: Ayuntamiento de Otro (Ondarroa - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseOndarroaSearch(other));
});

test('Ondarroa accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseOndarroaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOndarroaSearch('<body>Menú de empleo</body>'));
});

test('Ondarroa maps IVAP records to the municipality, keeps historical calls closed and links official bases',()=>{
  const listing=parseOndarroaSearch(listingHtml())[0];
  const call=parseOndarroaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'ondarroa');
  assert.equal(call.organization,'Ayuntamiento de Ondarroa');
  assert.equal(call.location,'Ondarroa');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2026-10-30');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.throws(()=>parseOndarroaDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Ondarroa marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseOndarroaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseOndarroaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseOndarroaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOndarroaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Ondarroa scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('ondarroa'));
  assert.equal(sources.find(source=>source.id==='ondarroa')?.url,ONDARROA_IVAP_SEARCH);
});
