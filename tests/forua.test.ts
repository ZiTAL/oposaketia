import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FORUA_IVAP_SEARCH,parseForuaSearch,parseForuaDetail,dedupeForuaCalls} from '../scripts/scrapers/forua';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/forua_op_serv/es_def/index.shtml';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1772866622307/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/02/25/II-872_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Operario de servicios múltiples',
  `Operario de servicios múltiples Ofertante: Ayuntamiento de Forua (Bizkaia) Nº Plazas: 1 Tipo de contrato: Laboral fijo ${state==='cerrado'?'Plazo de inscripción cerrado (08/03/2026 - 09/04/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Forua')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Operario de servicios múltiples</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Grupo:</span><span class="r01gContentSeccionTexto">C2</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Certificado de escolaridad.</span></div>`+
  `<a href="${basesUrl}">BASES</a>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

test('Forua discovery reads only Forua calls from the official IVAP search',()=>{
  assert.equal(new URL(FORUA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(FORUA_IVAP_SEARCH,/Ayuntamiento%20de%20Forua/);
  const listings=parseForuaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-04-09');
  assert.equal(listings[0].startDate,'2026-03-08');
  assert.equal(listings[0].places,1);
  assert.equal(listings[0].documents[0].url,basesUrl);

  const other=card(detailUrl.replace('forua_op_serv','other'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseForuaSearch(other));
});

test('Forua accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseForuaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseForuaSearch('<body>Menú de empleo</body>'));
});

test('Forua maps IVAP records to the municipality, keeps historical calls closed and links official bases',()=>{
  const listing=parseForuaSearch(listingHtml())[0];
  const call=parseForuaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'forua');
  assert.equal(call.organization,'Ayuntamiento de Forua');
  assert.equal(call.location,'Forua');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2026-04-09');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseForuaDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Forua marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseForuaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseForuaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseForuaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseForuaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Forua keeps the structured call when a generic IVAP announcement links the same official bases',()=>{
  const primaryListing=parseForuaSearch(listingHtml())[0];
  const genericListing={...primaryListing,url:genericUrl,title:'empleo_publico_1772866622307',summary:primaryListing.summary.replace('08/03/2026 - 09/04/2026','07/03/2026 - 03/04/2026'),deadline:'2026-04-03',places:null,documents:[]};
  const generic=parseForuaDetail(detailHtml(),genericListing,now);
  generic.title=genericListing.title;
  generic.places=null;
  const primary=parseForuaDetail(detailHtml(),primaryListing,now);
  assert.deepEqual(dedupeForuaCalls([generic,primary]).map(call=>call.id),[primary.id]);
  assert.deepEqual(dedupeForuaCalls([primary,generic]).map(call=>call.id),[primary.id]);
});

test('Forua scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('forua'));
  assert.equal(sources.find(source=>source.id==='forua')?.url,FORUA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-forua');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('forua'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['forua']);
});
