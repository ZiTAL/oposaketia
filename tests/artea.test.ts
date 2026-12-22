import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARTEA_IVAP_SEARCH,parseArteaSearch,parseArteaDetail,dedupeArteaCalls} from '../scripts/scrapers/artea';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-22T00:00:00Z';
const detailUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1609832125237/es_def/index.shtml';
const structuredUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/artea_peon/es_def/index.shtml';
const basesUrl='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/01/05/II-4413_cas.pdf';
const rawBasesUrl='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/01/05/II-4413_cas.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const listingHtml=(state='cerrado')=>card(
  detailUrl,
  'Bolsa de empleo: peón/peona: Ayuntamiento de Artea',
  `Bolsa de empleo: peón/peona: Ayuntamiento de Artea Ofertante: Ayuntamiento de Artea (Artea - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (05/01/2021 - 03/02/2021)':'Plazo sin comenzar (07/01/2027 - 03/02/2027)'}`,
);

const legacyDetailHtml=(heading='Bolsa de empleo: peón/peona especialista: Ayuntamiento de Artea',offerer='Ayuntamiento de Artea',bases=rawBasesUrl)=>
  `<div id="divContenido"><h3>${heading}</h3>`+
  `<div class='bloqueInfo'><div class='cabecera'>Convoca:</div><div class='info'>${offerer}</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Requisitos:</div><div class='info'>Certificado de escolaridad. Euskera: PL1. Carnet de conducir tipo B.</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Contenido:</div><div class='info'>Creación de una bolsa de trabajo para peón/peona especialista en régimen laboral temporal, grupo AP.</div></div>`+
  `<div class='bloqueInfo'><div class='cabecera'>Plazo:</div><div class='info'>03/02/2021</div></div>`+
  `<div class='bloqueAttach'><div class='cabecera'>Enlaces de Interés:</div><div class='info'><a href='${bases}'>Convocatoria</a></div></div></div>`;

const structuredDetailHtml=(offerer='Ayuntamiento de Artea',title='Peón/peona especialista',bases=rawBasesUrl)=>
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">¿Quién oferta?:</div><div class="r01gContentSeccionTexto">${offerer}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Plaza:</div><div class="r01gContentSeccionTexto">${title}</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Nº Plazas:</div><div class="r01gContentSeccionTexto">1</div></div>`+
  `<div class="r01gContentTabSeccion"><div class="r01gContentSeccionTitulo">Bases:</div><div class="r01gContentSeccionTexto"><a href="${bases}">BASES</a></div></div>`;

test('Artea discovery reads only Artea calls from the official IVAP search',()=>{
  assert.equal(new URL(ARTEA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARTEA_IVAP_SEARCH,/Ayuntamiento%20de%20Artea/);
  const listings=parseArteaSearch(listingHtml());
  assert.equal(listings.length,1);
  assert.equal(listings[0].deadline,'2021-02-03');
  assert.equal(listings[0].startDate,'2021-01-05');
  assert.equal(listings[0].places,null);

  const arteaga=card(
    detailUrl.replace('empleo_publico_1609832125237','empleo_publico_1609832125238'),
    'Alguacil',
    'Alguacil Ofertante: Ayuntamiento de Arteaga (Arteaga - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  const other=card(detailUrl.replace('empleo_publico_1609832125237','empleo_publico_1609832125239'),'Otro','Ofertante: Ayuntamiento de Otro Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)');
  assert.throws(()=>parseArteaSearch(arteaga));
  assert.throws(()=>parseArteaSearch(other));
});

test('Artea accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseArteaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseArteaSearch('<body>Menú de empleo</body>'));
});

test('Artea maps legacy IVAP records with the detail heading, requirements, deadline and official bases link',()=>{
  const listing=parseArteaSearch(listingHtml())[0];
  const call=parseArteaDetail(legacyDetailHtml(),listing,now);
  assert.equal(call.sourceId,'artea');
  assert.equal(call.organization,'Ayuntamiento de Artea');
  assert.equal(call.location,'Artea');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Bolsa de empleo: peón/peona especialista: Ayuntamiento de Artea');
  assert.equal(call.deadline,'2021-02-03');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.match(call.requirements.join(' '),/Certificado de escolaridad/i);
  assert.match(call.requirements.join(' '),/PL1/i);
  assert.equal(call.documents.some(document=>document.url===basesUrl&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===detailUrl),false);
  assert.throws(()=>parseArteaDetail(legacyDetailHtml(undefined,'Ayuntamiento de Arteaga'),listing,now));
});

test('Artea keeps the structured record when it duplicates a legacy announcement for the same bases',()=>{
  const legacyListing=parseArteaSearch(listingHtml())[0];
  const legacy=parseArteaDetail(legacyDetailHtml(),legacyListing,now);
  const structuredListing=parseArteaSearch(card(
    structuredUrl,
    'Peón/peona especialista',
    'Peón/peona especialista Ofertante: Ayuntamiento de Artea (Artea - Bizkaia) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (05/01/2021 - 03/02/2021)',
  ))[0];
  const structured=parseArteaDetail(structuredDetailHtml(),structuredListing,now);
  assert.equal(structured.places,1);
  assert.deepEqual(dedupeArteaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeArteaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Artea marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseArteaSearch(listingHtml('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-02-03');
  assert.equal(listing.startDate,'2027-01-07');
  assert.equal(parseArteaDetail(legacyDetailHtml(),listing,now).status,'Próximamente');
  assert.equal(parseArteaDetail(legacyDetailHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseArteaDetail(legacyDetailHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Artea scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('artea'));
  assert.equal(sources.find(source=>source.id==='artea')?.url,ARTEA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-artea');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('artea'));
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['artea']);
});
