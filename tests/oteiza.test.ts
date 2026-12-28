import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OTEIZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OTEIZA_IVAP_SEARCH,
  OTEIZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_OTEIZA_IVAP_SEARCH,
  OTEIZA_OTEIZA_IVAP_SEARCH,
  OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OTEIZA_OTEIZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH,
  OTEIZA_IVAP_SEARCHES,
  parseOteizaSearch,
  parseOteizaDetail,
  dedupeOteizaCalls,
  scrapeOteiza,
} from '../scripts/scrapers/oteiza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-oteiza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oteiza_peon/es_def/adjuntos/Temario_Oteiza.pdf';
const municipalBasesHttp='http://oteiza.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE OTEIZA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Oteiza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza Ofertante: Ayuntamiento de Oteiza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE OTEIZA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oteiza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Oteiza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OTEIZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'OTEIZA','AYUNTAMIENTO%20DE%20OTEIZA',
    'OTEIZAKO%20UDALA','UDALA%20DE%20OTEIZA',
    'OTEIZA%20%2F%20OTEIZA','OTEIZA%2FOTEIZA',
    'AYUNTAMIENTO%20DE%20OTEIZA%20%2F%20OTEIZA','AYUNTAMIENTO%20DE%20OTEIZA%2FOTEIZA',
  ];
  const urls=[
    OTEIZA_IVAP_SEARCH,AYUNTAMIENTO_DE_OTEIZA_IVAP_SEARCH,
    OTEIZAKO_UDALA_IVAP_SEARCH,UDALA_DE_OTEIZA_IVAP_SEARCH,
    OTEIZA_OTEIZA_IVAP_SEARCH,OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OTEIZA_OTEIZA_IVAP_SEARCH,AYUNTAMIENTO_DE_OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(OTEIZA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...OTEIZA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('oteiza'));
  const source=sources.find(item=>item.id==='oteiza');
  assert.equal(source?.url,OTEIZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Iranzu/);
  assert.match(source?.coverage??'',/OTEIZAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      municipalStabilizationPageUrl?:string;municipalStabilizationPageSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-200');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oteiza'));
  assert.equal(entry?.officialEmploymentUrl,OTEIZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2024ko peoi/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,OTEIZA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,OTEIZA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['oteiza']);
  assert.match(review?.priorReview??'',/2026-12-21T09:57:23Z/);
  assert.match(review?.priorReview??'',/historical-calls-verified-access-limited/);
  assert.match(review?.priorReview??'',/post 1421/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Sociales de Iranzu/);
  assert.match(review?.note??'',/historical closed municipal staff calls/);
  assert.match(review?.note??'',/18 historical notices/);
  assert.match(review?.note??'',/BON 2024\/61\/33/);
  assert.match(review?.note??'',/L2403936/);
  assert.match(review?.note??'',/BON 2005\/106\/17/);
  assert.match(review?.note??'',/L0518072/);
  assert.match(review?.note??'',/www\.oteiza\.es/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,OTEIZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'646d8219cc24976f9b9eb24297aeba14755f71a812da7f483955994bc3355ff3');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OTEIZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'b330393e193b794596b6a224f09718aac92143656bbb743f81409537724c580c');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'OTEIZA','AYUNTAMIENTO DE OTEIZA','OTEIZAKO UDALA','UDALA DE OTEIZA',
    'OTEIZA / OTEIZA','OTEIZA/OTEIZA','AYUNTAMIENTO DE OTEIZA / OTEIZA','AYUNTAMIENTO DE OTEIZA/OTEIZA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchUrl,AYUNTAMIENTO_DE_OTEIZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'4b5fe74899ace2f805729f8a6382d3f6c5c23be1e9fc9912e9b26910f990086d');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'0df42eb6d26b1d65a03db86c00572e0aba799e19ddda59d9b9bb2c399c92d373');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,OTEIZAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'0bade2b362d8102b7c1d37f1fb4df1e0a1cf7a60373b567b1f214bd95ef6ea97');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'2d1b3587e70b61d94be16a2311df0d629c3619962437d57ba9d87720f7a485a3');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_OTEIZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchUrl,OTEIZA_OTEIZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'ef6ff70f67e4021d31fba12df7608ac7c7547ff0cd49483bb9c0d9a22c4d3111');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_OTEIZA_OTEIZA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'8f17bb3a0cb46b60abf1b0e09213b49c149ea6a0200e1ba857134a7f88833369');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'0632b89725a09b837c539df6ad965f81965512f9b5311623dc9ad03501f8b828');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2024);
  assert.equal(historical[0]?.title,'1 plaza de peón/peona de servicios múltiples en el Ayuntamiento de Oteiza');
  assert.equal(historical[0]?.detailSha256,'89bfc47c8530a4ff5d3cfc961b1c92db30a6b4c5ba3414719e10a1d567f30644');
  assert.equal(historical[0]?.dataSha256,'10d67b49050ff891a0e05049ee8b820c14a937cab2dc48f88ff4b1ae5a2cfe99');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/61/33');
  assert.equal(historical[0]?.bulletinSha256,'58074325197eec8d54807f49d2de88dc0a7ad0cfa74acbe1bf6761b4c59cbcb1');
  assert.equal(historical[0]?.noticeCode,'L2403936');
  assert.equal(historical[0]?.publishedAt,'2024-03-21');
  assert.equal(historical[0]?.startDate,'2024-03-26');
  assert.equal(historical[0]?.endDate,'2024-04-05');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call|No catalogue fixture/i);
  assert.equal(historical[1]?.year,2022);
  assert.equal(historical[1]?.title,'Encargado/a de biblioteca · concurso de méritos de estabilización');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/253/55');
  assert.equal(historical[1]?.bulletinSha256,'efda7cf8374f8c00c906db2f552999193d2062b17e65b02bccdd25fbe7b87958');
  assert.equal(historical[1]?.noticeCode,'L2216112');
  assert.match(historical[1]?.note??'',/fifteen natural days/i);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,18);
  assert.equal(bon?.municipalTitleResults,4);
  assert.equal(bon?.organoSearchSha256,'7dee2bf4c0a63af9366031c350f3dd970e3a674904807bf6e891e107515e84aa');
  assert.equal(bon?.titleSearchSha256,'1a3e88192153cfd50c0a6f24c32e575561e15eb34633f01b8d87b88110f8f02f');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['OTEIZA',18]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['OTEIZA',4]]);
  assert.equal(bon?.municipalOrganoNotices.length,7);
  assert.equal(bon?.municipalTitleNotices.length,4);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2411462','L2403936','L2403364','L2305675','L2216112','L2206749','L0518072',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'52c9429bd3bf50a2cf09c7aa1fab8156808d8386ce38384d7ea956ac8a1c5181');
  assert.equal(bon?.municipalOrganoNotices[1]?.sha256,'58074325197eec8d54807f49d2de88dc0a7ad0cfa74acbe1bf6761b4c59cbcb1');
  assert.equal(bon?.municipalOrganoNotices[6]?.sha256,'2bfab9c597e77e8a8ad292c803efa67f6024e747dd6218ac279d0367d265337b');
  assert.match(bon?.municipalOrganoNotices[3]?.note??'',/not a new call/);
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/no exam syllabus/i);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/18 historical notices/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2000000');
  assert.equal(review?.directorySha256,'40cb73112f349bd11df113bf2bd892f26f17a9512dea952845f2c52a58166c04');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.oteiza.es/');
  assert.equal(review?.municipalHomepageSha256,'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.match(review?.municipalHomepageOutcome??'',/https-certificate-validation-failed/);
  assert.equal(review?.municipalRobotsUrl,'http://www.oteiza.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'9311bab30d8b5d05f5fa5563a251b8c96b8470873bb77c62d3d17c146d7acab7');
  assert.equal(review?.municipalPostsApiUrl,'http://www.oteiza.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'6c8026980b7220118ec5fc1230f22b550eefe4d6366cd850cce277b6c2ede641');
  assert.equal(review?.municipalPostsCount,17);
  assert.equal(review?.municipalPagesApiUrl,'http://www.oteiza.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'02aeb29d548562e6382c0894789b6a852e7544d1859736033e3d4b0face85246');
  assert.equal(review?.municipalPagesCount,12);
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.oteiza.es/wp-json/wp/v2/posts/1421');
  assert.equal(review?.municipalEmploymentPageSha256,'ea8c11d0ce0ae26f09eb21a9208769ea7ef93cea916e5af1a1d1f17712fcd11e');
  assert.equal(review?.municipalStabilizationPageUrl,'http://www.oteiza.es/wp-json/wp/v2/pages/1171');
  assert.equal(review?.municipalStabilizationPageSha256,'b22e485834f5c07de79cc5f2edae0b25d698de470fc7f7bcd24a643d06c7b63a');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-website or notice-board scraper is added/i);
  assert.equal(review?.electronicOfficeUrl,'https://oteiza.sedelectronica.es/info.0');
  assert.match(review?.electronicOfficeOutcome??'',/board-disallowed-by-robots/);
  assert.equal(review?.electronicOfficeSha256,'d6c87a84140ec472bb4e7a49b2adff1b19b8f68d86475c754efc620c010ed975');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://oteiza.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/not crawled/);
});

test('Oteiza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOteizaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOteizaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOteizaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOteizaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'OTEIZA',
    'OTEIZA / OTEIZA',
    'OTEIZA/OTEIZA',
    'AYUNTAMIENTO DE OTEIZA',
    'AYUNTAMIENTO DE OTEIZA / OTEIZA',
    'AYUNTAMIENTO DE OTEIZA/OTEIZA',
    'OTEIZAKO UDALA',
    'UDALA DE OTEIZA',
    'Ayuntamiento de Oteiza',
    'Oteiza (Navarra)',
    'Ayuntamiento de Oteiza (Navarra)',
    'Oteizako Udala',
    'Ayuntamiento de la Villa de Oteiza',
  ])
    assert.equal(parseOteizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Iranzu',
    'Mancomunidad de Servicios Sociales de Iranzu (Oteiza)',
    'Concejo de Oteiza',
    'Concejo de Oteiza / Oteitza',
    'Oteiza / Oteitza',
    'Ayuntamiento de Estella / Lizarra',
    'Ayuntamiento de Allo',
    'Oteiza de Otro',
    'Oteiza / Otro',
    'Ayuntamiento de Otro',
    'Oteizan',
  ])
    assert.throws(()=>parseOteizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oteiza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOteizaSearch(cardAdmin())[0];
  const call=parseOteizaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oteiza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oteiza');
  assert.equal(call.location,'Oteiza');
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
    ['https://oteiza.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOteizaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOteizaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Iranzu',
    'Mancomunidad de Servicios Sociales de Iranzu (Oteiza)',
    'Concejo de Oteiza',
    'Concejo de Oteiza / Oteitza',
    'Oteiza / Oteitza',
    'Ayuntamiento de Estella / Lizarra',
    'Ayuntamiento de Allo',
    'Oteiza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOteizaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oteiza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOteizaSearch(cardLegacy())[0];
  const mismatched=parseOteizaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oteiza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza');
  assert.equal(mismatched.organization,'Ayuntamiento de Oteiza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOteizaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOteizaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOteizaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE OTEIZA (Oteiza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOteizaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOteizaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oteiza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOteizaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOteizaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oteiza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOteiza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oteiza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OTEIZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOteiza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OTEIZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...OTEIZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOteiza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
