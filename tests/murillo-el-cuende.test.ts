import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MURILLO_EL_CUENDE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_IVAP_SEARCH,
  MURILLO_EL_CUENDEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MURILLO_EL_CUENDE_IVAP_SEARCH,
  MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_IVAP_SEARCH,
  MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_UNSPACED_IVAP_SEARCH,
  MURILLO_EL_CUENDE_IVAP_SEARCHES,
  parseMurilloElCuendeSearch,
  parseMurilloElCuendeDetail,
  dedupeMurilloElCuendeCalls,
  scrapeMurilloElCuende,
} from '../scripts/scrapers/murillo-el-cuende';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-murillo-el-cuende/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/murillo_el_cuende_peon/es_def/adjuntos/Temario_Murillo_el_Cuende.pdf';
const municipalBasesHttp='http://www.murilloelcuende.net/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MURILLO EL CUENDE')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Murillo el Cuende - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende Ofertante: Ayuntamiento de Murillo el Cuende (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MURILLO EL CUENDE')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Murillo el Cuende'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Murillo el Cuende IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MURILLO_EL_CUENDE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MURILLO%20EL%20CUENDE','AYUNTAMIENTO%20DE%20MURILLO%20EL%20CUENDE',
    'MURILLO%20EL%20CUENDEKO%20UDALA','UDALA%20DE%20MURILLO%20EL%20CUENDE',
    'MURILLO%20EL%20CUENDE%20%2F%20MURILLO%20EL%20CUENDE','MURILLO%20EL%20CUENDE%2FMURILLO%20EL%20CUENDE',
    'AYUNTAMIENTO%20DE%20MURILLO%20EL%20CUENDE%20%2F%20MURILLO%20EL%20CUENDE',
    'AYUNTAMIENTO%20DE%20MURILLO%20EL%20CUENDE%2FMURILLO%20EL%20CUENDE',
  ];
  assert.equal(MURILLO_EL_CUENDE_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MURILLO_EL_CUENDE_IVAP_SEARCHES],[
    MURILLO_EL_CUENDE_IVAP_SEARCH,AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_IVAP_SEARCH,
    MURILLO_EL_CUENDEKO_UDALA_IVAP_SEARCH,UDALA_DE_MURILLO_EL_CUENDE_IVAP_SEARCH,
    MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_IVAP_SEARCH,MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_IVAP_SEARCH,AYUNTAMIENTO_DE_MURILLO_EL_CUENDE_MURILLO_EL_CUENDE_UNSPACED_IVAP_SEARCH,
  ]);
  [...MURILLO_EL_CUENDE_IVAP_SEARCHES].forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('murillo-el-cuende'));
  const source=sources.find(item=>item.id==='murillo-el-cuende');
  assert.equal(source?.url,MURILLO_EL_CUENDE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base de la Zona de Olite-Eriberri/);
  assert.match(source?.coverage??'',/MURILLO EL CUENDEKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode?:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;
      municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiOutcome?:string;municipalPostsApiSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-178');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('murillo-el-cuende'));
  assert.equal(entry?.officialEmploymentUrl,MURILLO_EL_CUENDE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2016ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MURILLO_EL_CUENDE_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MURILLO_EL_CUENDE_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['murillo-el-cuende']);
  assert.match(review?.priorReview??'',/2026-12-04T12:13:36Z/);
  assert.match(review?.priorReview??'',/official-news-reviewed-no-municipal-call-verified-board-disallowed/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Sociales de Base de la Zona de Olite-Eriberri/);
  assert.match(review?.note??'',/BON 2016\/139\/42/);
  assert.match(review?.note??'',/L1608168/);
  assert.match(review?.note??'',/BON 2010\/99\/23/);
  assert.match(review?.note??'',/L1013347/);
  assert.match(review?.note??'',/18 historical notices/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MURILLO_EL_CUENDE_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'5a08cd07450757c03b18600cea59fca77868f9b5167c52451591766c9c2512c0');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MURILLO%20EL%20CUENDE;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'68f4a448659b3229bff49a9bf42234aecfa3cc1bb1687c4712b7b565dfee1252');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MURILLO EL CUENDE','AYUNTAMIENTO DE MURILLO EL CUENDE','MURILLO EL CUENDEKO UDALA',
    'UDALA DE MURILLO EL CUENDE','MURILLO EL CUENDE / MURILLO EL CUENDE','MURILLO EL CUENDE/MURILLO EL CUENDE',
    'AYUNTAMIENTO DE MURILLO EL CUENDE / MURILLO EL CUENDE','AYUNTAMIENTO DE MURILLO EL CUENDE/MURILLO EL CUENDE',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'35213c1d66d4b8a382de83bee1a3f74563445fb095eb0cb79ab7f5567a00b77f');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'7386ee662f384561f6c55f7d27cd8941c9a073b3d85b99eb6b2d9b705b447428');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'0948d3d273bf11de4e191e3754819002a5aa2c1d4156579fbbaff75dbbd4e66e');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'ba81caeedf379cb4eb86c45d770981c19cffc248462fb01b295eb190c5ba6509');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'999ab6b66a5b3a8f58652d291a3f555bb61e90e004ec68d0e2e27230ad308b97');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'b5068bdb1e5ebba72d4f85a63babab452c7d0e9ea9949cceae9ed0bedaa2201f');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'b5365845d4e7d352c3f83f2f2a15312003694123eac1a4c3062dc132b17ef4d6');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'80c4c02167f54efbf3f4213b77bbd65fff833d63a8f4663ae88c51efbca09fa9');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'79358b9ba3a4131afcc4ef1f1e7c78f9f9ea337af15f233576e7f806ee644008');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular y suplente en Murillo el Cuende');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-murillo-el-cuende/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'b0a2501f0f0d7a488e294e04eb729fb3e4df64bc61f591abc14f5720a44cbe50');
  assert.equal(historical[0]?.dataSha256,'3fda6d74ed2f822d34bdf221cbf780ae244324513a6380942a2aa31e686f919d');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/139/42');
  assert.equal(historical[0]?.bulletinSha256,'80c35ad1f6916fe62e404a7f81f1c98786a2a2968f5998692c8731d4360d387a');
  assert.equal(historical[0]?.noticeCode,'L1608168');
  assert.equal(historical[0]?.publishedAt,'2016-07-19');
  assert.equal(historical[0]?.startDate,'2016-07-20');
  assert.equal(historical[0]?.endDate,'2016-08-06');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Miguel Ángel Enciso Martínez/);
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,18);
  assert.equal(bon?.municipalTitleResults,2);
  assert.equal(bon?.organoSearchSha256,'32e7a2d588044908fbcfbc9386a30559f48608379d97ff4e55e4bf3f9dc97d05');
  assert.equal(bon?.titleSearchSha256,'cec6f2a8aa05dfd6744d5ba15faba30961a5e6932cbb80e5a6ff5a8054749db0');
  assert.equal(bon?.municipalOrganoNotices.length,18);
  assert.equal(bon?.municipalTitleNotices.length,2);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L1014438','L1014462','L1013347','L1013377','L0914174','L0814807','L0810958','L0717187','L0713825',
    'L0711032','L0619392','L0617966','L0616119','L0614800','L0612216','L0607931','L0604609','L0406330',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2010/109/15');
  assert.match(bon?.municipalOrganoNotices[2]?.note??'',/restricted internal promotion call/);
  assert.match(bon?.municipalOrganoNotices[13]?.note??'',/Auxiliar Administrativo level D/);
  assert.match(bon?.municipalTitleNotices[0]?.note??'',/also present in the organizer results/);
  assert.match(bon?.note??'',/No current municipal selection call/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1780000');
  assert.equal(review?.directorySha256,'f25e1baa7a044ce5c9654fe8ed4e4e359af3d2ba6ea78e99822d058ae8828c80');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://murilloelcuende.net/');
  assert.equal(review?.municipalHomepageSha256,'c00ec4940fafc97644bac0b1de27cf27ac63ac61617d17c971201cff88f5464a');
  assert.equal(review?.municipalRobotsUrl,'https://murilloelcuende.net/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'0d6caefadcb68788f602767eae284c52da6eebc9d44781ef3dfe01d67994f971');
  assert.equal(review?.municipalSitemapUrl,'https://murilloelcuende.net/sitemap_index.xml');
  assert.equal(review?.municipalSitemapSha256,'f0226a0bba821ef179fe54e4fb17e21c29adef77f2d295721675174aa8e906f1');
  assert.equal(review?.municipalPostSitemapUrl,'https://murilloelcuende.net/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'768d286199957858dec63029c54c3007f18ebf88fe7d0291f25edec5685dde38');
  assert.equal(review?.municipalPageSitemapUrl,'https://murilloelcuende.net/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'b6ced1df9a8247b660d79cbe97970890ab880320a1428b1604f8975ed116179f');
  assert.equal(review?.municipalPostsApiUrl,'https://murilloelcuende.net/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiOutcome,'HTTP 401 MISSING_AUTHORIZATION_HEADER');
  assert.equal(review?.municipalPostsApiSha256,'d5a48727af4d7a4fe2ab25a468b33576702452aa469e99cd557814e877ea9e69');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.murilloelcuende.es/');
  assert.equal(review?.electronicOfficeOutcome,'board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.murilloelcuende.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Murillo el Cuende accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMurilloElCuendeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMurilloElCuendeSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMurilloElCuendeSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMurilloElCuendeSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MURILLO EL CUENDE',
    'MURILLO EL CUENDE / MURILLO EL CUENDE',
    'MURILLO EL CUENDE/MURILLO EL CUENDE',
    'AYUNTAMIENTO DE MURILLO EL CUENDE',
    'AYUNTAMIENTO DE MURILLO EL CUENDE / MURILLO EL CUENDE',
    'AYUNTAMIENTO DE MURILLO EL CUENDE/MURILLO EL CUENDE',
    'MURILLO EL CUENDEKO UDALA',
    'UDALA DE MURILLO EL CUENDE',
    'Ayuntamiento de Murillo el Cuende',
    'Murillo el Cuende (Navarra)',
    'Ayuntamiento de Murillo el Cuende (Navarra)',
    'Murillo el Cuendeko Udala',
    'Ayuntamiento de la Villa de Murillo el Cuende',
  ])
    assert.equal(parseMurilloElCuendeSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de la Zona de Olite-Eriberri',
    'Consorcio de la Zona Media',
    'Navarramedia',
    'Ayuntamiento de Murillo el Fruto',
    'Murillo de Río Leza',
    'Murillo de Lónguida',
    'Murillo Berroya',
    'Murillo de Yerri',
    'Concejo de Rada',
    'Concejo de Traibuenas',
    'Concejo de Murillo el Cuende',
    'Murillo el Cuende del Campo',
    'Ayuntamiento de Murillo el Cuende de Otro',
    'Murillo el Cuende / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMurilloElCuendeSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Murillo el Cuende maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMurilloElCuendeSearch(cardAdmin())[0];
  const call=parseMurilloElCuendeDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'murillo-el-cuende');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Murillo el Cuende');
  assert.equal(call.location,'Murillo el Cuende');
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
    ['https://www.murilloelcuende.net/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMurilloElCuendeDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMurilloElCuendeDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de la Zona de Olite-Eriberri',
    'Consorcio de la Zona Media',
    'Concejo de Rada',
    'Concejo de Traibuenas',
    'Ayuntamiento de Murillo el Fruto',
    'Murillo de Río Leza',
    'Ayuntamiento de Murillo el Cuende de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMurilloElCuendeDetail(detailStructured(offerer),listing,now),offerer);
});

test('Murillo el Cuende keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMurilloElCuendeSearch(cardLegacy())[0];
  const mismatched=parseMurilloElCuendeDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Murillo el Cuende'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende');
  assert.equal(mismatched.organization,'Ayuntamiento de Murillo el Cuende');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMurilloElCuendeDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMurilloElCuendeDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMurilloElCuendeSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MURILLO EL CUENDE (Murillo el Cuende - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMurilloElCuendeDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMurilloElCuendeDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Murillo el Cuende',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMurilloElCuendeCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMurilloElCuendeCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Murillo el Cuende rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMurilloElCuende(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Murillo el Cuende accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MURILLO_EL_CUENDE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMurilloElCuende(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MURILLO_EL_CUENDE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MURILLO_EL_CUENDE_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMurilloElCuende(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
