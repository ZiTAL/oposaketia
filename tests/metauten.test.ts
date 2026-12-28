import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  METAUTEN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_METAUTEN_IVAP_SEARCH,
  AYUNTAMIENTO_DEL_DISTRITO_DE_METAUTEN_IVAP_SEARCH,
  DISTRITO_DE_METAUTEN_IVAP_SEARCH,
  METAUTENGO_UDALA_IVAP_SEARCH,
  UDALA_DE_METAUTEN_IVAP_SEARCH,
  METAUTEN_METAUTEN_IVAP_SEARCH,
  METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_METAUTEN_METAUTEN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH,
  METAUTEN_IVAP_SEARCHES,
  parseMetautenSearch,
  parseMetautenDetail,
  dedupeMetautenCalls,
  scrapeMetauten,
} from '../scripts/scrapers/metauten';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-metauten/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/metauten_peon/es_def/adjuntos/Temario_Metauten.pdf';
const municipalBasesHttp='http://www.metauten.es/wp-content/uploads/sites/92/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE METAUTEN')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Metauten - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten Ofertante: Ayuntamiento de Metauten (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE METAUTEN')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','E')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Metauten'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Metauten IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(METAUTEN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'METAUTEN','AYUNTAMIENTO%20DE%20METAUTEN',
    'AYUNTAMIENTO%20DEL%20DISTRITO%20DE%20METAUTEN','DISTRITO%20DE%20METAUTEN',
    'METAUTENGO%20UDALA','UDALA%20DE%20METAUTEN',
    'METAUTEN%20%2F%20METAUTEN','METAUTEN%2FMETAUTEN',
    'AYUNTAMIENTO%20DE%20METAUTEN%20%2F%20METAUTEN','AYUNTAMIENTO%20DE%20METAUTEN%2FMETAUTEN',
  ];
  const urls=[
    METAUTEN_IVAP_SEARCH,AYUNTAMIENTO_DE_METAUTEN_IVAP_SEARCH,
    AYUNTAMIENTO_DEL_DISTRITO_DE_METAUTEN_IVAP_SEARCH,DISTRITO_DE_METAUTEN_IVAP_SEARCH,
    METAUTENGO_UDALA_IVAP_SEARCH,UDALA_DE_METAUTEN_IVAP_SEARCH,
    METAUTEN_METAUTEN_IVAP_SEARCH,METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_METAUTEN_METAUTEN_IVAP_SEARCH,AYUNTAMIENTO_DE_METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(METAUTEN_IVAP_SEARCHES.length,10);
  assert.deepEqual([...METAUTEN_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('metauten'));
  const source=sources.find(item=>item.id==='metauten');
  assert.equal(source?.url,METAUTEN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Ayuntamiento del Distrito de Metauten/);
  assert.match(source?.coverage??'',/Mancomunidad de Montejurra/);
  assert.match(source?.coverage??'',/METAUTENGO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPageCount?:number;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;municipalCategoryCount?:number;
      municipalEmploymentCategoryUrl?:string;municipalEmploymentCategorySha256?:string;
      municipalEmploymentPostsApiUrl?:string;municipalEmploymentPostsApiSha256?:string;municipalEmploymentNoticeCount?:number;
      municipalJuezPazPostUrl?:string;municipalJuezPazPostSha256?:string;municipalJuezPazPdfUrl?:string;municipalJuezPazPdfSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      sneIntermediacionUrl?:string;sneIntermediacionSha256?:string;sneIntermediacionListingUrl?:string;sneIntermediacionListingSha256?:string;sneIntermediacionNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-168');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('metauten'));
  assert.equal(entry?.officialEmploymentUrl,METAUTEN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamar babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2021eko oficial administratiboarena/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,METAUTEN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,METAUTEN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['metauten']);
  assert.match(review?.priorReview??'',/2026-12-01T19:53:12Z/);
  assert.match(review?.priorReview??'',/no-municipal-call-verified/);
  assert.match(review?.note??'',/ten exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Montejurra/);
  assert.match(review?.note??'',/BON 2015\/148\/8/);
  assert.match(review?.note??'',/L1510060/);
  assert.match(review?.note??'',/L2108071/);
  assert.match(review?.note??'',/L1403381/);
  assert.match(review?.note??'',/three historical rows/);
  assert.match(review?.note??'',/8 historical notices/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,METAUTEN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c2e543ee86e9c596425b5cb211d5fb8e1ba883754b5fbfa5586e38a8f78c50f8');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.METAUTEN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'1a938d8459569f655aefe5d3f548278476abd07ee980d59e76620369566eb79e');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,10);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'METAUTEN','AYUNTAMIENTO DE METAUTEN','AYUNTAMIENTO DEL DISTRITO DE METAUTEN','DISTRITO DE METAUTEN',
    'METAUTENGO UDALA','UDALA DE METAUTEN','METAUTEN / METAUTEN','METAUTEN/METAUTEN',
    'AYUNTAMIENTO DE METAUTEN / METAUTEN','AYUNTAMIENTO DE METAUTEN/METAUTEN',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'ae9c3821bde8575aaa02ca416b5807b74e721a85cb89b0704acb3e1fd0cd109e');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'77b55977fd95f96dc3a90174906d58d1545c277c965bb30631aad174e5c22fa4');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,AYUNTAMIENTO_DEL_DISTRITO_DE_METAUTEN_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'5cf28ceffe563638532580805dee5d62f829c9a0f60567868e22625992dd16c3');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'6717c7ba3d9f5be0f7b0dc72c678c17ad4ff9b96f8ccb61edb6399827e8355ca');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,DISTRITO_DE_METAUTEN_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,METAUTENGO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'43026611e8ac2fc9a1058a5974cc2057f62e14c67a313b26fbb6921fda0ccb62');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,UDALA_DE_METAUTEN_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'30ca86e8ef38b719442879b2fa6bd2298437cefa79db0fd2fabe820922e96742');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchUrl,AYUNTAMIENTO_DE_METAUTEN_METAUTEN_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'386d267036d515b5f9662494e88e1c397c8e06b4fdf3643f0204c14ae86f4c9f');
  assert.equal(review?.ivapSearchVariants?.[9]?.allTimeSearchSha256,'4dff1a8e4eabdf72465b3acfafe502ce61a8a90bc349c7b1c39aa972faf3661c');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,3);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,3);
  assert.deepEqual(historical.map(row=>row.year),[2021,2015,2014]);
  assert.equal(historical[0]?.title,'Oficial administrativo/a en el Ayuntamiento de Metauten');
  assert.equal(historical[0]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1622789176439/es_def/index.shtml');
  assert.equal(historical[0]?.detailSha256,'c1d9ae727e3b00b46592a4a312f7120592013ae139ced69d959df255419e344e');
  assert.equal(historical[0]?.dataUrl,'https://www.gazteaukera.euskadi.eus/contenidos/empleo_publico/empleo_publico_1622789176439/es_def/data/es_r01dtpd179d5c5bc7719c6a33fe2412e454a09bf9b');
  assert.equal(historical[0]?.dataSha256,'a603d81b6a2da6f540dd717cde6141cc6670667cfb278b8d310e8971baada606');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2021/129/24');
  assert.equal(historical[0]?.bulletinSha256,'e999fed63e3c1c94b1798c3bfa18c8f92e3d5ed6186e71365fdbca8825e5c510');
  assert.equal(historical[0]?.noticeCode,'L2108071');
  assert.equal(historical[0]?.publishedAt,'2021-06-03');
  assert.equal(historical[0]?.startDate,'2021-06-04');
  assert.equal(historical[0]?.endDate,'2021-07-03');
  assert.match(historical[0]?.note??'',/30 natural days/);
  assert.equal(historical[1]?.title,'Un puesto de trabajo de oficial administrativo a media jornada.');
  assert.equal(historical[1]?.detailSha256,'06963fdcd323f27d046339aba475aa41317f0e73b593c351a8465498e03b6bfd');
  assert.equal(historical[1]?.dataSha256,'2b6a72cb38ed14e22f455874629613b80d7f757c21f01897c5943ee81aca1eb3');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/148/8');
  assert.equal(historical[1]?.noticeCode,'L1510060');
  assert.match(historical[1]?.note??'',/ten topics/);
  assert.equal(historical[2]?.title,'Vacante de Juez de Paz y sustituto de Metauten.');
  assert.equal(historical[2]?.detailSha256,'773b7327bfbb93bf2a42ac88f716a0ee6468d3fa02eac597ce7e5d45d56d3f89');
  assert.equal(historical[2]?.dataSha256,'4c1278769e25acd4fab9e10ceb947b8c34155fe1fc09faa2012cd5ab9a102be7');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/49/24');
  assert.equal(historical[2]?.noticeCode,'L1403381');
  assert.match(historical[2]?.note??'',/fifteen business days/);
  assert.match(historical[2]?.note??'',/Juan Miguel Zudaire Landa/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'5f64aacf007d24d13cef6e0faed1a3389933f32527f5ed35d1311e81bac05ee1');
  assert.equal(bon?.titleSearchSha256,'9c13975d5c7260a827960bbd30dd458c077334dc06744b6aa5bb0ab23dfff3d5');
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2111199','L2109486','L2108071','L1510060','L0804634','L0702967','L0511772','L0406844',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2021/176/13');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'d8cb4f6043026aa4b9f5237c70c39921b0ece0133db4d6ce87e9f96251cf8e66');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a new call/);
  assert.match(bon?.municipalOrganoNotices[5]?.note??'',/not a selection call/);
  assert.match(bon?.note??'',/2014\/49\/24/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1680000');
  assert.equal(review?.directorySha256,'5aca50d947b519b9fa1751eef8f148d8b62a90d4ac6cb31e577596221571fc88');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.metauten.es/');
  assert.equal(review?.municipalHomepageSha256,'8f8967a6a645969a1b727c5f897af481acfaee5d92159ee030a45a103c2b68fa');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-reset-through-proxy-or-timeout-without-proxy-2026-12-28');
  assert.equal(review?.municipalRobotsUrl,'http://www.metauten.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'e3ac2d1501f44d96327529a7ca2364eb8c79f92bf37564d420381b4860b6d9a5');
  assert.equal(review?.municipalPostCount,223);
  assert.equal(review?.municipalPageCount,43);
  assert.equal(review?.municipalCategoryCount,8);
  assert.equal(review?.municipalEmploymentCategoryUrl,'http://www.metauten.es/category/empleo/');
  assert.equal(review?.municipalEmploymentCategorySha256,'76c94cf579455a1d9ecd5914227c0436d2a12bdf5f32c70f600aba7869e1a98e');
  assert.equal(review?.municipalEmploymentNoticeCount,18);
  assert.equal(review?.municipalJuezPazPostSha256,'f47f5dcb076978de9d3199ba2822fbbbe75be242ad10e06b5a91ae96354bf453');
  assert.equal(review?.municipalJuezPazPdfSha256,'75907ee1306b857d4f77ddd4d967812cc95d1ad96fbfce5a5124ed0aa6dd8a1b');
  assert.match(review?.municipalEmploymentListingNote??'',/plain HTTP only/);
  assert.match(review?.municipalEmploymentListingNote??'',/Juez de Paz public-office vacancy/);
  assert.equal(review?.electronicOfficeUrl,'https://metauten.sedipualba.es/default.aspx');
  assert.match(review?.electronicOfficeOutcome??'',/board-disallowed-by-robots/);
  assert.equal(review?.electronicOfficeRobotsUrl,'https://metauten.sedipualba.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
  assert.equal(review?.sneIntermediacionUrl,'https://administracionelectronica.navarra.es/EmpleoIntermediacion/');
  assert.equal(review?.sneIntermediacionListingUrl,'https://administracionelectronica.navarra.es/EmpleoIntermediacion/listadodeofertas');
  assert.match(review?.sneIntermediacionNote??'',/not-available page/);
});

test('Metauten accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMetautenSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMetautenSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMetautenSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMetautenSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'METAUTEN',
    'METAUTEN / METAUTEN',
    'METAUTEN/METAUTEN',
    'AYUNTAMIENTO DE METAUTEN',
    'AYUNTAMIENTO DEL DISTRITO DE METAUTEN',
    'DISTRITO DE METAUTEN',
    'AYUNTAMIENTO DE METAUTEN / METAUTEN',
    'AYUNTAMIENTO DE METAUTEN/METAUTEN',
    'METAUTENGO UDALA',
    'UDALA DE METAUTEN',
    'Ayuntamiento de Metauten',
    'Metauten (Navarra)',
    'Ayuntamiento de Metauten (Navarra)',
    'Ayuntamiento del Distrito de Metauten (Navarra)',
    'Distrito de Metauten (Navarra)',
    'Metautengo Udala',
    'Ayuntamiento de la Villa de Metauten',
  ])
    assert.equal(parseMetautenSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Metauten y Allín',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales Ancín-Améscoa',
    'SERTECMA S.L.',
    'Ayuntamiento de Allín',
    'Concejo de Metauten',
    'Concejo de Arteaga',
    'Concejo de Ganuza',
    'Concejo de Ollobarren',
    'Concejo de Ollogoyen',
    'Concejo de Zufía',
    'Metauten del Campo',
    'Metauten / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMetautenSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Metauten maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMetautenSearch(cardAdmin())[0];
  const call=parseMetautenDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'metauten');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Metauten');
  assert.equal(call.location,'Metauten');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/','bases'],
    ['https://www.metauten.es/wp-content/uploads/sites/92/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMetautenDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMetautenDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['AYUNTAMIENTO DEL DISTRITO DE METAUTEN','DISTRITO DE METAUTEN','METAUTENGO UDALA'])
    assert.equal(parseMetautenDetail(detailStructured(offerer),listing,now).organization,'Ayuntamiento de Metauten');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Metauten y Allín',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales Ancín-Améscoa',
    'SERTECMA S.L.',
    'Concejo de Metauten',
    'Ayuntamiento de Allín',
    'Ayuntamiento de Metauten de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMetautenDetail(detailStructured(offerer),listing,now),offerer);
});

test('Metauten keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMetautenSearch(cardLegacy())[0];
  const mismatched=parseMetautenDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Metauten'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten');
  assert.equal(mismatched.organization,'Ayuntamiento de Metauten');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMetautenDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMetautenDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMetautenSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE METAUTEN (Metauten - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMetautenDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMetautenDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Metauten',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMetautenCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMetautenCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Metauten rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMetauten(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Metauten accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(METAUTEN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMetauten(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [METAUTEN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...METAUTEN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMetauten(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
