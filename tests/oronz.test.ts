import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ORONZ_IVAP_SEARCH,
  ORONTZE_IVAP_SEARCH,
  ORONZ_ORONTZE_IVAP_SEARCH,
  ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORONZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORONTZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORONZ_ORONTZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,
  ORONTZEKO_UDALA_IVAP_SEARCH,
  ORONZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ORONZ_IVAP_SEARCH,
  UDALA_DE_ORONTZE_IVAP_SEARCH,
  ORONZ_IVAP_SEARCHES,
  parseOronzSearch,
  parseOronzDetail,
  dedupeOronzCalls,
  scrapeOronz,
} from '../scripts/scrapers/oronz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empleado-servicios-multiples-oronz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2016/14/86';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/14/Anuncio-86/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oronz_peon/es_def/adjuntos/Temario_Oronz.pdf';
const municipalBasesHttp='http://oronz.tecsoluciones.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ORONZ')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Oronz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz Ofertante: Ayuntamiento de Oronz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ORONZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="https://www.valledesalazar.com/oficial-administrativo-a/">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oronz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Oronz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ORONZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ORONZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONZ,rrhhEndDate/);
  assert.match(ORONTZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONTZE,rrhhEndDate/);
  assert.match(ORONZ_ORONTZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONZ%20%2F%20ORONTZE,rrhhEndDate/);
  assert.match(ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONZ%2FORONTZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORONZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ORONZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORONTZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ORONTZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORONZ_ORONTZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ORONZ%20%2F%20ORONTZE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ORONZ%2FORONTZE,rrhhEndDate/);
  assert.match(ORONTZEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONTZEKO%20UDALA,rrhhEndDate/);
  assert.match(ORONZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ORONZKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ORONZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ORONZ,rrhhEndDate/);
  assert.match(UDALA_DE_ORONTZE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ORONTZE,rrhhEndDate/);
  assert.equal(ORONZ_IVAP_SEARCHES.length,12);
  assert.deepEqual([...ORONZ_IVAP_SEARCHES],[
    ORONZ_IVAP_SEARCH,ORONTZE_IVAP_SEARCH,
    ORONZ_ORONTZE_IVAP_SEARCH,ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ORONZ_IVAP_SEARCH,AYUNTAMIENTO_DE_ORONTZE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ORONZ_ORONTZE_IVAP_SEARCH,AYUNTAMIENTO_DE_ORONZ_ORONTZE_UNSPACED_IVAP_SEARCH,
    ORONTZEKO_UDALA_IVAP_SEARCH,ORONZKO_UDALA_IVAP_SEARCH,
    UDALA_DE_ORONZ_IVAP_SEARCH,UDALA_DE_ORONTZE_IVAP_SEARCH,
  ]);
  assert.ok(recurringSourceIds.includes('oronz'));
  const source=sources.find(item=>item.id==='oronz');
  assert.equal(source?.url,ORONZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz/);
  assert.match(source?.coverage??'',/ORONTZEKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate:string;endDate:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];titleQueries?:{query:string;results:number;sha256:string;separateEntityResults?:number}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;
      municipalNoticiasSitemapUrl?:string;municipalNoticiasSitemapSha256?:string;municipalEmploymentListingNote?:string;
      sharedValleySiteUrl?:string;sharedValleySiteSha256?:string;sharedValleySiteOutcome?:string;sharedValleySiteNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-198');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oronz'));
  assert.equal(entry?.officialEmploymentUrl,ORONZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ORONZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ORONZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['oronz']);
  assert.match(review?.priorReview??'',/2026-12-02T06:39:26Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/electronic-office link/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz/);
  assert.match(review?.note??'',/Juez de Paz titular/);
  assert.match(review?.note??'',/L1600018/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ORONZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'79481b97e0f543ecb8c07691d42fc79eb237ea84c1d6b132838497ef2713db2e');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ORONZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a8b45d08d6d4a47159ee7bfd2b4fda561e1efeff3661a08e92136d89d587f856');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ORONZ','ORONTZE','ORONZ / ORONTZE','ORONZ/ORONTZE',
    'AYUNTAMIENTO DE ORONZ','AYUNTAMIENTO DE ORONTZE',
    'AYUNTAMIENTO DE ORONZ / ORONTZE','AYUNTAMIENTO DE ORONZ/ORONTZE',
    'ORONTZEKO UDALA','ORONZKO UDALA','UDALA DE ORONZ','UDALA DE ORONTZE',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'79481b97e0f543ecb8c07691d42fc79eb237ea84c1d6b132838497ef2713db2e');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'3bb2c4640ab442b263da9044b970075c1e39016fe5a1d2d8b7d534691373c87b');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'6fb8450455839aa0e7e27e0d5394d721a5af590d74564fff47860aa64e1e1404');
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchUrl,ORONTZEKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,ORONZKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchUrl,UDALA_DE_ORONZ_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,UDALA_DE_ORONTZE_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'5ee26980f95cd55e5e5f7e7e312020e725b1fb02506644fc7ca42c7fac68c981');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'4c4fa7170686f2057709cd755e4330020735270d6f73f53277d30d50299db3ab');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular en Oronz');
  assert.equal(historical[0]?.detailSha256,'7ef1c1f82bcf6484ae18b7db29d1c3098cbad41664b4f2b2bdfd385267b587a8');
  assert.equal(historical[0]?.dataSha256,'b6a2acf7244901788d82198471161e83464845f079178d444fc522721394960f');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/14/86');
  assert.equal(historical[0]?.bulletinSha256,'b57458756e37e2c11fb5cbe5c622d6615afc3fc6cdcf541c84d5539f690deb40');
  assert.equal(historical[0]?.noticeCode,'L1600018');
  assert.equal(historical[0]?.startDate,'2016-01-23');
  assert.equal(historical[0]?.endDate,'2016-02-09');
  assert.match(historical[0]?.note??'',/L1600018/);
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,9);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'bd2790eba8d101699c97a60ef08ffd1ae67648c99434a5a80018994ac8dfb376');
  assert.equal(bon?.titleSearchSha256,'d323f1b66bb2900bd18110a109e76ce0ab9438b1727a023bbb8e8d71ff7f6fda');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['ORONZ',11,5],['ORONTZE',4,undefined],
  ]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results,row.separateEntityResults]),[
    ['ORONZ',1,1],['ORONTZE',0,undefined],
  ]);
  assert.equal(bon?.municipalOrganoNotices.length,9);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0901779','L0819203','L0808096','L0805695','L0802202',
    'L0719992','L0705744','L0702088','L0600890',
  ]);
  for(const notice of bon?.municipalOrganoNotices??[])assert.match(notice.note,/not a selection call/);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1980000');
  assert.equal(review?.directorySha256,'0364e55e9a51c7d760f637b030aa3cab642d1815add16904f2c03346742e5ee2');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.oronz.com/');
  assert.equal(review?.municipalHomepageSha256,'eca26e7720e50c367bf3eec22492764712066cb8cb6552b9c50162f5ae239289');
  assert.equal(review?.municipalRobotsUrl,'https://www.oronz.com/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'bd3fd579f9a492c3eb60030674d37eadb744536c9f90394f323e1a7f5ef91c9b');
  assert.equal(review?.municipalSitemapUrl,'https://www.oronz.com/wp-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'ad5890f7813dd68f2b0ae2557ac99f1131751b7e470b3d1d0f88cdbe7f69354e');
  assert.equal(review?.municipalPagesApiUrl,'https://www.oronz.com/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'7cc0162af80fb6425d1d5c6737fda84bef6f6fd5705cb564b35997827d61d447');
  assert.equal(review?.municipalPostsApiUrl,'https://www.oronz.com/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'391ed79b688ad9a6c03bdb61b04abd6e80fa6bdeeb07bc668b88b9f01076c670');
  assert.equal(review?.municipalNoticiasSitemapUrl,'https://www.oronz.com/wp-sitemap-posts-noticias-1.xml');
  assert.equal(review?.municipalNoticiasSitemapSha256,'a8d34d82be74da5948b4c90e3f724ba4806dde69a123c0f17b46c17fc323fffc');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-website scraper is added/i);
  assert.equal(review?.sharedValleySiteUrl,'https://www.valledesalazar.com/');
  assert.equal(review?.sharedValleySiteSha256,'c22923d960d25ae84874945def84f84ce6d70062f61e7f572fccf031511470f0');
  assert.match(review?.sharedValleySiteOutcome??'',/separate-junta-general-site/);
  assert.match(review?.sharedValleySiteNote??'',/not Oronz council/);
  assert.equal(review?.electronicOfficeUrl,'https://oronz.tecsoluciones.es/sede-portal/home');
  assert.equal(review?.electronicOfficeOutcome,'http-403-cloudflare-challenge-not-inspected');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://oronz.tecsoluciones.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'3073d1e371afb3271c7666148766fedc5145f7d8440f7114062db79b7bd58add');
  assert.match(review?.electronicOfficeRobotsNote??'',/not inspected/);
});

test('Oronz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOronzSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOronzSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOronzSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOronzSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ORONZ',
    'ORONTZE',
    'ORONZ / ORONTZE',
    'ORONZ/ORONTZE',
    'AYUNTAMIENTO DE ORONZ',
    'AYUNTAMIENTO DE ORONTZE',
    'AYUNTAMIENTO DE ORONZ / ORONTZE',
    'AYUNTAMIENTO DE ORONZ/ORONTZE',
    'ORONTZEKO UDALA',
    'ORONZKO UDALA',
    'UDALA DE ORONZ',
    'UDALA DE ORONTZE',
    'Ayuntamiento de Oronz (Navarra)',
    'Oronz (Navarra)',
    'Orontzeko Udala',
    'Udala de Orontze',
    'Ayuntamiento de la Villa de Oronz',
  ])
    assert.equal(parseOronzSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Ezcároz',
    'Ezkaroze',
    'Jaurrieta',
    'Junta General del Valle de Salazar',
    'Mancomunidad de Servicios Sociales Salazar-Navascués',
    'Mancomunidad de Residuos Sólidos Esca-Salazar',
    'Mancomunidad de Aguas Arratoz',
    'Concejo de Oronz',
    'Oronz de Otro',
    'Oronz / Ezcároz',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOronzSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oronz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOronzSearch(cardAdmin())[0];
  const call=parseOronzDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oronz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oronz');
  assert.equal(call.location,'Oronz / Orontze');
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
  assert.match(call.description,/Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    ['https://www.valledesalazar.com/oficial-administrativo-a/','bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/14/Anuncio-86/','bases'],
    ['https://oronz.tecsoluciones.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOronzDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOronzDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ezcároz, Jaurrieta y Oronz',
    'Ezcároz / Ezkaroze',
    'Jaurrieta',
    'Junta General del Valle de Salazar',
    'Mancomunidad de Servicios Sociales Salazar-Navascués',
    'Concejo de Oronz',
    'Oronz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOronzDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oronz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOronzSearch(cardLegacy())[0];
  const mismatched=parseOronzDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oronz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz');
  assert.equal(mismatched.organization,'Ayuntamiento de Oronz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOronzDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOronzDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOronzSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ORONZ (Oronz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOronzDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOronzDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Oronz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOronzCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOronzCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oronz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOronz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oronz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ORONZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOronz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ORONZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ORONZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOronz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
