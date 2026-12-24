import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GARAIOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARAIOA_IVAP_SEARCH,
  GARAIOAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GARAIOA_IVAP_SEARCH,
  GARAIOA_GARAIOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARAIOA_GARAIOA_IVAP_SEARCH,
  GARAIOA_IVAP_SEARCHES,
  parseGaraioaSearch,
  parseGaraioaDetail,
  dedupeGaraioaCalls,
  scrapeGaraioa,
} from '../scripts/scrapers/garaioa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-garaioa/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/garaioa_aux_adm/es_def/adjuntos/Temario_Garaioa.pdf';
const municipalBasesHttp='http://www.garaioa.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GARAIOA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Garaioa - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa Ofertante: Ayuntamiento de Garaioa (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GARAIOA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Empleado/a de servicios múltiples')+
  field('Puesto','Empleado/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Garaioa'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Garaioa IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GARAIOA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GARAIOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARAIOA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARAIOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARAIOA,rrhhEndDate/);
  assert.match(GARAIOAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARAIOAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GARAIOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GARAIOA,rrhhEndDate/);
  assert.match(GARAIOA_GARAIOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARAIOA%20%2F%20GARAIOA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARAIOA_GARAIOA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARAIOA%20%2F%20GARAIOA,rrhhEndDate/);
  assert.equal(GARAIOA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('garaioa'));
  const source=sources.find(item=>item.id==='garaioa');
  assert.equal(source?.url,GARAIOA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Aezkoa/i);
  assert.match(source?.coverage??'',/Bidausi/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;guessedCouncilSeatUrl?:string;guessedCouncilSeatOutcome?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-112');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('garaioa'));
  assert.equal(entry?.officialEmploymentUrl,GARAIOA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GARAIOA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GARAIOA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['garaioa']);
  assert.match(review?.priorReview??'',/2026-12-20T23:15:42Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/http:\/\/garaioa\.animsa\.es\/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal\//);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Aezkoa/);
  assert.match(review?.note??'',/BON 2015\/192\/65/);
  assert.match(review?.note??'',/L1513051/);
  assert.match(review?.note??'',/empty article body/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GARAIOA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'d45544543a771fd258a644b060a39fa04e017db63ddc652b13a0d6017576f136');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GARAIOA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'76857bf9afc4e8c2fb8428d614d0cef2f2babec435354c40357bc07103736b2b');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GARAIOA','AYUNTAMIENTO DE GARAIOA','GARAIOAKO UDALA',
    'UDALA DE GARAIOA','GARAIOA / GARAIOA','AYUNTAMIENTO DE GARAIOA / GARAIOA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'93da9ba2997c6eee8ca0462218afcd03b6141f588c13e4942cf742847ea8a7c5');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'e225d1bd7f796f816e2ec35e2d79222cbb565fb6c20326fb1e7ca92203fea127');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'fe7a9079ba35fa28a68a745cd646de36475276404e56e23fbe987661c9646311');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'39c0e05b2de2ff3793836d24844f96bb4f08d3c03344a83143a1c35df262b3d3');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Provisión de los cargos de Juez de Paz titular y sustituto de Garaioa.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/provision-de-los-cargos-de-juez-de-paz-titular-y-sustituto-de-garaioa/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'78bdfe0c60381bf44f6f1fc336d3342673775893fb17e2ce9bd0e6cdb232d288');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/garaioa_juez/es_def/data/es_r01dtpd15012ab83251a3df0c876349e6f94ffe8a0');
  assert.equal(historical[0]?.dataSha256,'52cb49fafa614c77215a8eab06febef26bba387f7b5626662d4b1844eed9a484');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/192/65');
  assert.equal(historical[0]?.bulletinSha256,'17e18eac6c3874f6ce1364ca7fad2c08a07094ad9004e2af618fd4b7db4e8de1');
  assert.equal(historical[0]?.startDate,'2015-09-26');
  assert.equal(historical[0]?.endDate,'2015-10-14');
  assert.match(historical[0]?.note??'',/L1513051/);
  assert.match(historical[0]?.note??'',/Secretaría Municipal/);
  assert.equal(review?.municipalHomepageUrl,'http://garaioa.animsa.es/');
  assert.equal(review?.municipalHomepageSha256,'9781e32bc053bed8734651cf73e5d8743a907bd0af9ef239aca5621a677fa1a6');
  assert.equal(review?.municipalEmploymentPageUrl,'http://garaioa.animsa.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'5ee1f1d802dd8004cd6d9dcaa7460628f9dfbff81ce4757d84eff88619551d28');
  assert.equal(review?.municipalRobotsUrl,'http://garaioa.animsa.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'5f94883dba418a9a3358ac422c03f2d1c367b34a84a7561030097c250e2e7bad');
  assert.equal(review?.municipalSitemapUrl,'http://garaioa.animsa.es/wp-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'7bccd3ae6dcf7ee71e2eaed7ad5c1293c70ec28add4a824f426c988ce6980bb7');
  assert.equal(review?.municipalPostSitemapUrl,'http://garaioa.animsa.es/wp-sitemap-posts-post-1.xml');
  assert.equal(review?.municipalPostSitemapSha256,'85b88bf55af68709b45df8e3d0c83fc5481da86d84159879296ee2cd1f489bd0');
  assert.equal(review?.municipalPageSitemapUrl,'http://garaioa.animsa.es/wp-sitemap-posts-page-1.xml');
  assert.equal(review?.municipalPageSitemapSha256,'717efb20c8a1781a6c2def6489d4fdbba43118672e7beb6e92c4efd705d23882');
  assert.equal(review?.municipalPostsApiUrl,'http://garaioa.animsa.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'4f5a4b4041f930fa13c314a865f62b589ac5048acfa410fccf85f5611b08f05f');
  assert.equal(review?.municipalPagesApiUrl,'http://garaioa.animsa.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'6cd4d72599bbfc959bc1a5bf860314bc5485b27a709bc25e0c670c6ae5806664');
  assert.equal(review?.electronicOfficeUrl,'https://garaioa.tecsoluciones.es/sede-portal/home');
  assert.equal(review?.electronicOfficeOutcome,'cloudflare-403');
  assert.equal(review?.guessedCouncilSeatUrl,'https://garaioa.sedelectronica.es/');
  assert.equal(review?.guessedCouncilSeatOutcome,'generic-indeterminate-not-authenticated');
});

test('Garaioa accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGaraioaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGaraioaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGaraioaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGaraioaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GARAIOA',
    'AYUNTAMIENTO DE GARAIOA',
    'GARAIOAKO UDALA',
    'UDALA DE GARAIOA',
    'GARAIOA / GARAIOA',
    'AYUNTAMIENTO DE GARAIOA / GARAIOA',
    'Ayuntamiento de Garaioa',
    'Garaioa (Navarra)',
    'Ayuntamiento de Garaioa (Navarra)',
    'Garaioako Udala',
  ])
    assert.equal(parseGaraioaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Aribe',
    'Orbaizeta',
    'Junta General del Valle de Aezkoa',
    'Mancomunidad de Residuos Sólidos Urbanos Bidausi',
    'Mancomunidad de Servicios Sociales Auñamendi',
    'Agrupación de Ayuntamientos de Aezkoa',
    'Concejo de Garaioa',
    'Garaioa del Campo',
    'Ayuntamiento de Garaioa de Otro',
    'Garaioa / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGaraioaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Garaioa maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGaraioaSearch(cardAdmin())[0];
  const call=parseGaraioaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'garaioa');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Garaioa');
  assert.equal(call.location,'Garaioa');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/','bases'],
    ['https://www.garaioa.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGaraioaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGaraioaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Garaioa','Mancomunidad de Residuos Sólidos Urbanos Bidausi','Mancomunidad de Servicios Sociales Auñamendi','Junta General del Valle de Aezkoa','Ayuntamiento de Garaioa de Otro','Ayuntamiento de Otro','Aribe'])
    assert.throws(()=>parseGaraioaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Garaioa keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGaraioaSearch(cardLegacy())[0];
  const mismatched=parseGaraioaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Garaioa'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa');
  assert.equal(mismatched.organization,'Ayuntamiento de Garaioa');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGaraioaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGaraioaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGaraioaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GARAIOA (Garaioa - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGaraioaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGaraioaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garaioa',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGaraioaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGaraioaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Garaioa rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGaraioa(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Garaioa accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GARAIOA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGaraioa(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GARAIOA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_GARAIOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARAIOAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_GARAIOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARAIOA_GARAIOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_GARAIOA_GARAIOA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGaraioa(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
