import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ORDUNA_IVAP_SEARCH,parseOrdunaSearch,parseOrdunaDetail} from '../scripts/scrapers/orduna';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/orduna_aux_adminis/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/orduna_aux_adminis/es_def/adjuntos/Bases_Orduna_Aux_Adminis.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de Orduña (Urduña/Orduña - Bizkaia) Nº Plazas: 3 ${state==='cerrado'?'Plazo de inscripción cerrado (01/08/2023 - 29/08/2023)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES (PDF, 2 MB)</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Orduña')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Auxiliar administrativo/a</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">C2</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Graduado Educación 2ªObligatoria</span></div>`+
  `<a href="${basesUrl}">BASES (PDF, 2 MB)</a>`;

test('Orduña discovery reads only Orduña calls from the official IVAP search',()=>{
  assert.equal(new URL(ORDUNA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const listings=parseOrdunaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2023-08-29');
  assert.equal(listings[0].startDate,'2023-08-01');
  assert.equal(listings[0].places,3);
  assert.equal(listings[0].documents[0].url,basesUrl);

  const other=card(detailUrl.replace('orduna_aux_adminis','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseOrdunaSearch(other));
});

test('Orduña accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseOrdunaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOrdunaSearch('<body>Menú de empleo</body>'));
});

test('Orduña maps IVAP records to the municipality, keeps historical calls closed and links official bases',()=>{
  const listing=parseOrdunaSearch(listingHtml())[0];
  const call=parseOrdunaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'orduna');
  assert.equal(call.organization,'Ayuntamiento de Orduña');
  assert.equal(call.location,'Orduña');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2023-08-29');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.documents.some(document=>document.url===basesUrl),true);
  assert.throws(()=>parseOrdunaDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Orduña marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseOrdunaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseOrdunaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseOrdunaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOrdunaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Orduña scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('orduna'));
  assert.equal(sources.find(source=>source.id==='orduna')?.url,ORDUNA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-urduna-orduna');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('orduna'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['orduna']);
});
