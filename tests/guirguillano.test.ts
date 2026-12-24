import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GUIRGUILLANO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUIRGUILLANO_IVAP_SEARCH,
  GUIRGUILLANOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GUIRGUILLANO_IVAP_SEARCH,
  GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,
  GUIRGUILLANO_IVAP_SEARCHES,
  parseGuirguillanoSearch,
  parseGuirguillanoDetail,
  dedupeGuirguillanoCalls,
  scrapeGuirguillano,
} from '../scripts/scrapers/guirguillano';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-guirguillano/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/guirguillano_aux_adm/es_def/adjuntos/Temario_Guirguillano.pdf';
const municipalBasesHttp='http://www.guirguillano.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GUIRGUILLANO')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Guirguillano - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano Ofertante: Ayuntamiento de Guirguillano (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GUIRGUILLANO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Guirguillano'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Guirguillano IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GUIRGUILLANO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GUIRGUILLANO_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUIRGUILLANO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUIRGUILLANO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUIRGUILLANO,rrhhEndDate/);
  assert.match(GUIRGUILLANOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUIRGUILLANOKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GUIRGUILLANO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GUIRGUILLANO,rrhhEndDate/);
  assert.match(GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUIRGUILLANO%20%2F%20GUIRGUILLANO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUIRGUILLANO%20%2F%20GUIRGUILLANO,rrhhEndDate/);
  assert.equal(GUIRGUILLANO_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('guirguillano'));
  const source=sources.find(item=>item.id==='guirguillano');
  assert.equal(source?.url,GUIRGUILLANO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos Valdemañeru/);
  assert.match(source?.coverage??'',/Mancomunidad de Valdizarbe/);
  assert.match(source?.coverage??'',/Echarren de Guirguillano/);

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
      directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalNewsUrl?:string;municipalNewsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalNoticiasSitemapUrl?:string;municipalNoticiasSitemapSha256?:string;municipalNoticiasCount?:number;
      municipalTypesApiUrl?:string;municipalTypesApiSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      municipalHttpsOutcome?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      municipalEmploymentSearchUrl?:string;municipalEmploymentSearchSha256?:string;municipalEmploymentSearchRecordCount?:number;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;valdemaineruHistoricalCalls:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-121');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('guirguillano'));
  assert.equal(entry?.officialEmploymentUrl,GUIRGUILLANO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GUIRGUILLANO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GUIRGUILLANO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['guirguillano']);
  assert.match(review?.priorReview??'',/2026-12-01T02:34:50Z/);
  assert.match(review?.priorReview??'',/empty-official-page-https-unavailable/);
  assert.match(review?.priorReview??'',/942f2f63125468f81574bfb3b7868b4991e4ef1f47f3fe87d78e38f24229dfba/);
  assert.match(review?.priorReview??'',/d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600/);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Servicios Administrativos Valdemañeru/);
  assert.match(review?.note??'',/BON 2022\/217\/20/);
  assert.match(review?.note??'',/L2214046/);
  assert.match(review?.note??'',/L2214303/);
  assert.match(review?.note??'',/zero rows mentioning Guirguillano/);
  assert.match(review?.note??'',/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GUIRGUILLANO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1d4f9a0a64fdef4b446e45117d11238e07f89d72cb91b07d4e7362b9af29468a');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GUIRGUILLANO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'8a87e3d8d8561202042811b29d94155794933ab365328c875cdfd01bcf080221');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GUIRGUILLANO','AYUNTAMIENTO DE GUIRGUILLANO','GUIRGUILLANOKO UDALA',
    'UDALA DE GUIRGUILLANO','GUIRGUILLANO / GUIRGUILLANO','AYUNTAMIENTO DE GUIRGUILLANO / GUIRGUILLANO',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'a7e8c09c4283b7ff11f98f1f3c14b63edaffc6d7cb919bd3510a0198eeab6823');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'6cd69c384c5caa8691193d28fc0c6ac752664fc10360ff93e0df0fcff5948c58');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'8207d9c2c690a3feee40b0f821f8a20fe9bec3c8d11829ef6fa4c626e7c8463f');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'fd87067b89ae2456b946968f1b3137c17f12d66263c4d4461461bf888fbcf661');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2186');
  assert.equal(review?.directorySha256,'fe536373c06052c4cfb88abacb8ad6cf49b0ca1ed03fd3003dcfeac2c5329554');
  assert.equal(review?.municipalHomepageUrl,'http://www.guirguillano.es/');
  assert.equal(review?.municipalHomepageSha256,'40a853cac68e4e3e0b340bc2ae55b2d219f4af86ff353edc23d43d752b52d8b3');
  assert.equal(review?.municipalRobotsUrl,'http://www.guirguillano.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'e773c483b6b6d23b9f3e01d7096c68eecc8d05b008bdaf2794c93d9ee057709e');
  assert.equal(review?.municipalSitemapUrl,'http://www.guirguillano.es/page-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'ffc205f7bd5cb955bb869b6ec17f91e64be178baa343811237e92e315d029ff6');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.guirguillano.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'c1dea96a062cd6d3212905cd07397d8a47908417591a563edddb6978525b60ca');
  assert.equal(review?.municipalTypesApiUrl,'http://www.guirguillano.es/wp-json/wp/v2/types');
  assert.equal(review?.municipalTypesApiSha256,'70a66fd2e9f7b43ff979abb9cfe77d4e513ea9478b8ce369cb1c319596f9a8f0');
  assert.equal(review?.municipalPostsApiUrl,'http://www.guirguillano.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'04383c58686e7fe9dd32d33d0676a328f2478e64d6bbdef325338402e02406bf');
  assert.equal(review?.municipalPostsCount,2);
  assert.equal(review?.municipalPagesApiUrl,'http://www.guirguillano.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'9cf9c21b2a38132d5b2abc91656017c5507024959fb9724325981739da379b4f');
  assert.equal(review?.municipalPagesCount,59);
  assert.equal(review?.municipalEmploymentSearchUrl,'http://www.guirguillano.es/wp-json/wp/v2/posts?search=empleo&per_page=100');
  assert.equal(review?.municipalEmploymentSearchSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(review?.municipalEmploymentSearchRecordCount,0);
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.guirguillano.es/');
  assert.equal(review?.electronicOfficeOutcome,'public-sede-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'346cf5a04b5eac79c9d9134d9296d207d8e39f0a1c34c5cf7f66f3815b1c860b');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.guirguillano.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,0);
  assert.equal(bonSearch?.municipalTitleResults,0);
  assert.equal(bonSearch?.valdemaineruHistoricalCalls?.length,2);
  assert.equal(bonSearch?.valdemaineruHistoricalCalls?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/217/20');
  assert.equal(bonSearch?.valdemaineruHistoricalCalls?.[0]?.noticeCode,'L2214046');
  assert.equal(bonSearch?.valdemaineruHistoricalCalls?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/219/39');
  assert.equal(bonSearch?.valdemaineruHistoricalCalls?.[1]?.noticeCode,'L2214303');
});

test('Guirguillano accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGuirguillanoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGuirguillanoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGuirguillanoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGuirguillanoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GUIRGUILLANO',
    'AYUNTAMIENTO DE GUIRGUILLANO',
    'GUIRGUILLANOKO UDALA',
    'UDALA DE GUIRGUILLANO',
    'GUIRGUILLANO / GUIRGUILLANO',
    'AYUNTAMIENTO DE GUIRGUILLANO / GUIRGUILLANO',
    'Ayuntamiento de Guirguillano',
    'Guirguillano (Navarra)',
    'Ayuntamiento de Guirguillano (Navarra)',
    'Guirguillanoko Udala',
  ])
    assert.equal(parseGuirguillanoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Artazu',
    'Cirauqui / Zirauki',
    'Mañeru',
    'Agrupación de Servicios Administrativos Valdemañeru',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Valdizarbe-Izarbeibarko Mankomunitatea',
    'Mancomunidad de Servicios Sociales de Base y Deportes Valdizarbe',
    'Concejo de Guirguillano',
    'Concejo de Echarren de Guirguillano',
    'Echarren de Guirguillano',
    'Arguiñáriz',
    'Guirguillano del Campo',
    'Ayuntamiento de Guirguillano de Otro',
    'Guirguillano / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGuirguillanoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Guirguillano maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGuirguillanoSearch(cardAdmin())[0];
  const call=parseGuirguillanoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'guirguillano');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Guirguillano');
  assert.equal(call.location,'Guirguillano');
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
    ['https://www.guirguillano.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGuirguillanoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGuirguillanoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Guirguillano','Concejo de Echarren de Guirguillano','Agrupación de Servicios Administrativos Valdemañeru','Mancomunidad de la Comarca de Pamplona','Ayuntamiento de Artazu','Ayuntamiento de Guirguillano de Otro','Ayuntamiento de Otro','Echarren de Guirguillano'])
    assert.throws(()=>parseGuirguillanoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Guirguillano keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGuirguillanoSearch(cardLegacy())[0];
  const mismatched=parseGuirguillanoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Guirguillano'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano');
  assert.equal(mismatched.organization,'Ayuntamiento de Guirguillano');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGuirguillanoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGuirguillanoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGuirguillanoSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GUIRGUILLANO (Guirguillano - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGuirguillanoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGuirguillanoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Guirguillano',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGuirguillanoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGuirguillanoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Guirguillano rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGuirguillano(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Guirguillano accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GUIRGUILLANO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGuirguillano(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GUIRGUILLANO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_GUIRGUILLANO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GUIRGUILLANOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_GUIRGUILLANO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_GUIRGUILLANO_GUIRGUILLANO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGuirguillano(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
