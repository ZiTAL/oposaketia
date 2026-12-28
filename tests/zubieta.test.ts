import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ZUBIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUBIETA_IVAP_SEARCH,
  ZUBIETAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ZUBIETA_IVAP_SEARCH,
  ZUBIETA_ZUBIETA_IVAP_SEARCH,
  ZUBIETA_ZUBIETA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUBIETA_ZUBIETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUBIETA_ZUBIETA_UNSPACED_IVAP_SEARCH,
  ZUBIETA_IVAP_SEARCHES,
  parseZubietaSearch,
  parseZubietaDetail,
  dedupeZubietaCalls,
  scrapeZubieta,
} from '../scripts/scrapers/zubieta';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-zubieta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zubieta_aux_adm/es_def/adjuntos/Temario_Zubieta.pdf';
const municipalBasesHttp='http://sedeelectronica.zubieta.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ZUBIETA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Zubieta - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta Ofertante: Ayuntamiento de Zubieta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ZUBIETA')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.zubieta.eus/lots/2027/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Zubieta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Zubieta IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ZUBIETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ZUBIETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZUBIETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ZUBIETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ZUBIETA,rrhhEndDate/);
  assert.match(ZUBIETAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZUBIETAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ZUBIETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ZUBIETA,rrhhEndDate/);
  assert.match(ZUBIETA_ZUBIETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZUBIETA%20%2F%20ZUBIETA,rrhhEndDate/);
  assert.match(ZUBIETA_ZUBIETA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ZUBIETA%2FZUBIETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ZUBIETA_ZUBIETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ZUBIETA%20%2F%20ZUBIETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ZUBIETA_ZUBIETA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ZUBIETA%2FZUBIETA,rrhhEndDate/);
  assert.equal(ZUBIETA_IVAP_SEARCHES.length,8);
  assert.ok(recurringSourceIds.includes('zubieta'));
  const source=sources.find(item=>item.id==='zubieta');
  assert.equal(source?.url,ZUBIETA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Zubieta e Ituren/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de Doneztebe/);
  assert.match(source?.coverage??'',/ZUBIETAKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      idecalUrl?:string;idecalSha256?:string;
      municipalWebsiteUrl?:string;municipalWebsiteSha256?:string;municipalHttpsOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalNewsUrl?:string;municipalNewsSha256?:string;
      municipalSearchUrl?:string;municipalSearchSha256?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;
      municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;
      municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      bonRobotsUrl?:string;bonRobotsSha256?:string;
      bonSearch?:{url:string;classification:string;organoResults:number;titleResults:number;organizerAyuntamientoResults:number;organizerZubietakoUdalaResults:number;organoSearchSha256:string;titleSearchSha256:string;organizerAyuntamientoSearchSha256:string;organizerZubietakoUdalaSearchSha256:string;ungatedOrganizerResults:number;ungatedOrganizerSearchSha256:string;ungatedTitleResults:number;ungatedTitleSearchSha256:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-263');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('zubieta'));
  assert.equal(entry?.officialEmploymentUrl,ZUBIETA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2022-2023ko Agrupación de Ayuntamientos de Zubieta e Ituren/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ZUBIETA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ZUBIETA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['zubieta']);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/municipal-http-news-archive-joint-call-verified-https-unavailable/);
  assert.match(review?.priorReview??'',/MEREZIMENDU-LEHIAKETAREN-BIDEZ-BETETZEKO-DEIALDIA.docx/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ZUBIETA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'806a4c6e4c6d46043cc08f5c95caf7469c4bd1d073a3e7a9dc43ec7949d0d2c3');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ZUBIETA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a70f104f3cc328adc60f9ff0d55813abbb0805f34074028720136f0e1ec4e789');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ZUBIETA','AYUNTAMIENTO DE ZUBIETA','ZUBIETAKO UDALA','UDALA DE ZUBIETA',
    'ZUBIETA / ZUBIETA','ZUBIETA/ZUBIETA','AYUNTAMIENTO DE ZUBIETA / ZUBIETA','AYUNTAMIENTO DE ZUBIETA/ZUBIETA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'6ab009ec24918c42fc313a585ce3b248bcfabe269a592bd08ac66e3124e9164e');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'781cde2ef053378cbe99d2e788da9698117c25df14e0e6c2bc3e1ee3c45dff64');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'f054cb9e0962c923d941ec284f01bbda03822f416b61b1f2820be8500d2b759d');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'01c2776f8a84a7f6bb4513a96b183c52a0fb8a483cdf19f837e7c4274fd2b44f');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_ZUBIETA_ZUBIETA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'cd51ddebf5970993ecf73fe0a31408bc1c97d7b03ab3f50c339acbe0799bdb58');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.idecalUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2630000');
  assert.equal(review?.idecalSha256,'94802123ea251304e41c9bbbe8f81d82bc74ceb1511c554253b88ce0362dc0c5');
  assert.equal(review?.municipalWebsiteUrl,'http://www.zubieta.eus/');
  assert.equal(review?.municipalWebsiteSha256,'b3b0f2091e9a2bc09bf874d6a15703a9b4a344cbf5f3a5b425255539ab4de63b');
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.zubieta.eus/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'61e1437a5a2877a1122587a7c2b8215bb2fb33591caf7b6e0820ea598f2702db');
  assert.equal(review?.municipalNewsUrl,'http://www.zubieta.eus/category/noticias/');
  assert.equal(review?.municipalNewsSha256,'aa2c8c828b77819cbc9bf0f1df0cbece2934e5586ed095bddd3a51f40ae9f2fb');
  assert.equal(review?.municipalSearchUrl,'http://www.zubieta.eus/?s=lanpostu');
  assert.equal(review?.municipalSearchSha256,'431049c29488734c88a8a32b96b75a23a168c494d890b1a00c6bcc65303518f3');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.zubieta.eus/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'db23a378e87153f94ab796dcd725ccb6cfb48d1f7246c6010223b58d7dedaee1');
  assert.equal(review?.municipalPostSitemapUrl,'http://www.zubieta.eus/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'ccd7c9d70ca5bd67e066dd24bc684ad6d7c529ed31451eb8a992141a3084ac06');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.zubieta.eus/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'aba8d4627dce00c53e428c450e446652b060ef1cc13c42ca131cd1647376e389');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated reusable employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.zubieta.eus/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'http-200');
  assert.equal(review?.electronicOfficeSha256,'b5273607a36f140afc945ce517097214f5d0ecab1f083e4d941fa83001a97653');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.zubieta.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
  assert.equal(review?.bonRobotsUrl,'https://bon.navarra.es/robots.txt');
  assert.equal(review?.bonRobotsSha256,'8f821823a8aadfa6386e6bf444f5e3c546b4133385db70db4c93ff0364340a32');
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.organoResults,11);
  assert.equal(bon?.titleResults,4);
  assert.equal(bon?.organizerAyuntamientoResults,6);
  assert.equal(bon?.organizerZubietakoUdalaResults,0);
  assert.equal(bon?.organoSearchSha256,'9a5a36093f074f173d2cfc3358d9ba938bfc7fe9a7b220b369e75459e5d8d658');
  assert.equal(bon?.titleSearchSha256,'3111d36e6679be0ab563381af5f76de4eb350faa90d6573ce8f765694f6f26aa');
  assert.equal(bon?.organizerAyuntamientoSearchSha256,'24d98d0ae808d4728a37b630d9516017c32e127e13a44d63dbd7a1a122b5c504');
  assert.equal(bon?.organizerZubietakoUdalaSearchSha256,'e726230e4838f27301ff470a80278ed8da7ffcf98e044ed645628aa7deb46865');
  assert.equal(bon?.ungatedOrganizerResults,200);
  assert.equal(bon?.ungatedOrganizerSearchSha256,'e1d76e3a2dae4e88a33f6022259d311273b3ca4307c16d560c977b8994c37d2b');
  assert.equal(bon?.ungatedTitleResults,81);
  assert.equal(bon?.ungatedTitleSearchSha256,'a333cab4bf4353ff22bfdd811ce982bb4f139b5cea7ff379047ff53908ec4b05');
  assert.equal(bon?.municipalOrganoNotices.length,11);
  assert.equal(bon?.municipalOrganoNotices[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/247/99');
  assert.equal(bon?.municipalOrganoNotices[1]?.sha256,'1f42b3d179257576b414a4864e02a484a29f171238f92f955a8f45e6c7d582cd');
  assert.equal(bon?.municipalOrganoNotices[1]?.noticeCode,'L2216231');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/joint-body call, not a Zubieta council call/);
  assert.equal(bon?.municipalOrganoNotices[2]?.sha256,'9a0e3f4daf135d4039495e1b8e5282ced857b7d37860b4ded859635c200a1968');
  assert.equal(bon?.municipalOrganoNotices[9]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/135/39');
  assert.equal(bon?.municipalOrganoNotices[9]?.sha256,'586e5b37ebb93765630803e991d0b00c8ab9f83f0a2c18d8d9be6c27caa097d8');
  assert.match(bon?.municipalOrganoNotices[9]?.note??'',/separate joint-body/);
  assert.equal(bon?.municipalTitleNotices.length,4);
  assert.deepEqual(bon?.municipalTitleNotices.map(row=>row.noticeCode),['L2216231','L0501504','L0415121','L0500147']);
  assert.match(bon?.note??'',/None is an open current municipal staff selection call/);
});

test('Zubieta accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseZubietaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseZubietaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseZubietaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseZubietaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ZUBIETA',
    'AYUNTAMIENTO DE ZUBIETA',
    'ZUBIETAKO UDALA',
    'UDALA DE ZUBIETA',
    'ZUBIETA / ZUBIETA',
    'ZUBIETA/ZUBIETA',
    'AYUNTAMIENTO DE ZUBIETA / ZUBIETA',
    'AYUNTAMIENTO DE ZUBIETA/ZUBIETA',
    'Ayuntamiento de Zubieta',
    'Zubieta (Navarra)',
    'Ayuntamiento de Zubieta (Navarra)',
    'Zubietako Udala',
    'Ayuntamiento de la Villa de Zubieta',
  ])
    assert.equal(parseZubietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Ituren',
    'Doneztebe',
    'Elgorriaga',
    'Doneztebe / Santesteban',
    'Agrupación de Ayuntamientos de Zubieta e Ituren',
    'Agrupación de Servicios Administrativos de Doneztebe/Santesteban, Elgorriaga, Ituren y Zubieta',
    'Ayuntamiento de Zubieta e Ituren',
    'Mancomunidad de Servicios Generales de Malerreka',
    'Mancomunidad de Servicios Sociales de Base de Zubieta',
    'Concejo de Zubieta',
    'Zubieta / Ituren',
    'Ituren / Zubieta',
    'Zubieta del Campo',
    'Ayuntamiento de Zubieta de Otro',
    'Zubieta / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseZubietaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Zubieta maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseZubietaSearch(cardAdmin())[0];
  const call=parseZubietaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'zubieta');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Zubieta');
  assert.equal(call.location,'Zubieta');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://sedeelectronica.zubieta.eus/media/2027/01/bases.pdf','bases'],
    ['https://www.zubieta.eus/lots/2027/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseZubietaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseZubietaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Concejo de Zubieta',
    'Mancomunidad de Servicios Sociales de Base de Zubieta',
    'Agrupación de Ayuntamientos de Zubieta e Ituren',
    'Agrupación de Servicios Administrativos de Doneztebe/Santesteban, Elgorriaga, Ituren y Zubieta',
    'Ayuntamiento de Zubieta e Ituren',
    'Ayuntamiento de Ituren',
    'Zubieta / Ituren',
    'Ayuntamiento de Zubieta de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseZubietaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Zubieta keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseZubietaSearch(cardLegacy())[0];
  const mismatched=parseZubietaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Zubieta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta');
  assert.equal(mismatched.organization,'Ayuntamiento de Zubieta');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseZubietaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseZubietaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseZubietaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ZUBIETA (Zubieta - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseZubietaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseZubietaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zubieta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeZubietaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeZubietaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Zubieta rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeZubieta(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Zubieta accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ZUBIETA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeZubieta(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ZUBIETA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ZUBIETA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeZubieta(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
