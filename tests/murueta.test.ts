import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MURUETA_IVAP_SEARCH,parseMuruetaSearch,parseMuruetaDetail,dedupeMuruetaCalls} from '../scripts/scrapers/murueta';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-polivalente/webivap00-a3lanesk/es/';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1573464382154/es_def/index.shtml';
const basesUrl='https://www.ivap.euskadi.eus/contenidos/empleo_publico/murueta_peon/es_def/adjuntos/Bases_Murueta_peon_polivalente.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Peón polivalente',
  `Peón polivalente Ofertante: Ayuntamiento de Murueta (Murueta - Bizkaia) Nº Plazas: 1 Tipo de contrato: Laboral temporal ${state==='cerrado'?'Plazo de inscripción cerrado (12/11/2019 - 21/11/2019)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES (PDF, 437 KB)</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Murueta')=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">Peón polivalente</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Se exige la posesión del certificado de escolaridad o equivalente.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Otros requisitos:</span><span class="r01gContentSeccionTexto">Estar en posesión del permiso de conducción (B).</span></div>`+
  `<a href="${basesUrl}">BASES (PDF, 437 KB)</a>`+
  `<a href="#body_convocatoria">Convocatoria</a>`;

test('Murueta discovery reads only Murueta calls from the official IVAP search',()=>{
  assert.equal(new URL(MURUETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(MURUETA_IVAP_SEARCH,/Ayuntamiento%20de%20Murueta/);
  const listings=parseMuruetaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2019-11-21');
  assert.equal(listings[0].startDate,'2019-11-12');
  assert.equal(listings[0].places,1);
  assert.equal(listings[0].documents[0].url,basesUrl);

  const other=card(detailUrl.replace('peon-polivalente','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseMuruetaSearch(other));
});

test('Murueta accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseMuruetaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMuruetaSearch('<body>Menú de empleo</body>'));
});

test('Murueta maps IVAP records to the municipality, keeps historical calls closed and links official bases',()=>{
  const listing=parseMuruetaSearch(listingHtml())[0];
  const call=parseMuruetaDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'murueta');
  assert.equal(call.organization,'Ayuntamiento de Murueta');
  assert.equal(call.location,'Murueta');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2019-11-21');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.match(call.requirements.join(' '),/certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/permiso de conducción \(B\)/i);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseMuruetaDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Murueta marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseMuruetaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseMuruetaDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseMuruetaDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMuruetaDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Murueta keeps the structured call when a generic IVAP announcement links the same official bases',()=>{
  const primaryListing=parseMuruetaSearch(listingHtml())[0];
  const genericListing={...primaryListing,url:genericUrl,title:'Peón/peona polivalente en el Ayuntamiento de Murueta',places:null};
  const generic=parseMuruetaDetail(detailHtml(),genericListing,now);
  generic.places=null;
  const primary=parseMuruetaDetail(detailHtml(),primaryListing,now);
  assert.deepEqual(dedupeMuruetaCalls([generic,primary]).map(call=>call.id),[primary.id]);
  assert.deepEqual(dedupeMuruetaCalls([primary,generic]).map(call=>call.id),[primary.id]);
});

test('Murueta scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('murueta'));
  assert.equal(sources.find(source=>source.id==='murueta')?.url,MURUETA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[]}}>;
  const entry=entries.find(item=>item.id==='municipality-murueta');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('murueta'));
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['murueta']);
});
