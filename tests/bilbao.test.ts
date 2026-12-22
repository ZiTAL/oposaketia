import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BILBAO_IVAP_SEARCH,parseBilbaoSearch,parseBilbaoDetail,dedupeBilbaoCalls} from '../scripts/scrapers/bilbao';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnicao-mediao-de-sistemas-de-informacion-geografica/webivap00-a3lanesk/es/';
const genericUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1777441094213/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/03/20/II-1359_cas.pdf';
const rawBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/03/20/II-1359_cas.pdf#page=2';
const extraBasesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/08/01/II-4630_cas.pdf?hash=abc';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Técnica/o Media/o de Sistemas de Información Geográfica',
  `Técnica/o Media/o de Sistemas de Información Geográfica Ofertante: Ayuntamiento de Bilbao (Bilbao - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (30/04/2026 - 28/05/2026)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawBasesUrl}">BASES</a></div>`,
);

const detailHtml=(offerer='Ayuntamiento de Bilbao',title='Técnica/o Media/o de Sistemas de Información Geográfica',links=`<a href="${rawBasesUrl}">BASES</a>`)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">¿Quién oferta?:</span><span class="r01gContentSeccionTexto">${offerer}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Plaza:</span><span class="r01gContentSeccionTexto">${title}</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Nº Plazas:</span><span class="r01gContentSeccionTexto">1</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Titulación:</span><span class="r01gContentSeccionTexto">Grado en Geomática y Topografía.</span></div>`+
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">Bases:</span><span class="r01gContentSeccionTexto">${links}</span></div>`;

const legacyDetailHtml=(heading:string,documents=`<a href="${basesUrl}">Bases</a>`)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">Ayuntamiento de Bilbao</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ingeniería técnica de obras públicas.</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">07/01/2026</div></div>`+
  documents+'</div>';

test('Bilbao discovery reads only Bilbao calls from the official IVAP search',()=>{
  assert.equal(new URL(BILBAO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BILBAO_IVAP_SEARCH,/Ayuntamiento%20de%20Bilbao/);
  const listings=parseBilbaoSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2026-05-28');
  assert.equal(listings[0].startDate,'2026-04-30');
  assert.equal(listings[0].places,1);

  const other=card(detailUrl.replace('tecnicao-mediao-de-sistemas-de-informacion-geografica','otro'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseBilbaoSearch(other));
});

test('Bilbao accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseBilbaoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBilbaoSearch('<body>Menú de empleo</body>'));
});

test('Bilbao maps IVAP records to the municipality, upgrades official document links and closes historical calls',()=>{
  const listing=parseBilbaoSearch(listingHtml())[0];
  const call=parseBilbaoDetail(detailHtml(),listing,now);
  assert.equal(call.sourceId,'bilbao');
  assert.equal(call.organization,'Ayuntamiento de Bilbao');
  assert.equal(call.location,'Bilbao');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.deadline,'2026-05-28');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===listing.url),false);
  assert.throws(()=>parseBilbaoDetail(detailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Bilbao keeps every official PDF from a multi-call record',()=>{
  const listing=parseBilbaoSearch(card(
    'https://www.ivap.euskadi.eus/empleo_publico/ayuntamiento-de-bilbao-varias-plazas/webivap00-a3lanesk/es/',
    'Ayuntamiento de Bilbao(Varias plazas)',
    'Ayuntamiento de Bilbao(Varias plazas) Ofertante: Ayuntamiento de Bilbao Nº Plazas: 0 Plazo de inscripción cerrado (05/12/2025 - 06/01/2026)',
  ))[0];
  const call=parseBilbaoDetail(detailHtml(undefined,'Ayuntamiento de Bilbao(Varias plazas)',`<a href="${basesUrl}">Técnica/o en Droga</a><a href="${extraBasesUrl}">Técnica/o de Calidad</a>`),listing,now);
  assert.deepEqual(call.documents.map(document=>document.url),[basesUrl,extraBasesUrl]);
  assert.equal(call.documents.every(document=>document.kind==='bases'),true);
});

test('Bilbao marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseBilbaoSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseBilbaoDetail(detailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseBilbaoDetail(detailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBilbaoDetail(detailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Bilbao uses a matching legacy record and omits details and documents when the IVAP page shows another process',()=>{
  const genericListing=parseBilbaoSearch(card(
    genericUrl,
    '5 plazas de Técnica/o Media/o de Obras Públicas.',
    '5 plazas de Técnica/o Media/o de Obras Públicas. Ofertante: Ayuntamiento de Bilbao (Bilbao - Bizkaia) Nº Plazas: 0 Plazo de inscripción cerrado (04/12/2025 - 07/01/2026)',
  ))[0];
  const mismatched=parseBilbaoDetail(legacyDetailHtml('1 plaza de Técnica/o de Calidad'),genericListing,now);
  assert.equal(mismatched.title,'5 plazas de Técnica/o Media/o de Obras Públicas.');
  assert.equal(mismatched.deadline,'2026-01-07');
  assert.deepEqual(mismatched.documents,[]);
  assert.equal(mismatched.requirements.length,1);
  assert.equal(mismatched.topics.length,0);

  const structuredListing=parseBilbaoSearch(listingHtml())[0];
  const structured=parseBilbaoDetail(detailHtml(),structuredListing,now);
  const matchingListing=parseBilbaoSearch(card(
    genericUrl,
    'Técnica/o Media/o de Sistemas de Información Geográfica',
    'Técnica/o Media/o de Sistemas de Información Geográfica Ofertante: Ayuntamiento de Bilbao (Bilbao - Bizkaia) Nº Plazas: 0 Plazo de inscripción cerrado (30/04/2026 - 28/05/2026)',
  ))[0];
  const matching=parseBilbaoDetail(legacyDetailHtml('Técnica/o Media/o de Sistemas de Información Geográfica'),matchingListing,now);
  assert.match(matching.requirements.join(' '),/Ingeniería técnica de obras públicas/i);
  assert.equal(matching.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.deepEqual(dedupeBilbaoCalls([matching,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeBilbaoCalls([structured,matching]).map(call=>call.id),[structured.id]);
});

test('Bilbao scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('bilbao'));
  assert.equal(sources.find(source=>source.id==='bilbao')?.url,BILBAO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-bilbao');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('bilbao'));
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['bilbao']);
});
