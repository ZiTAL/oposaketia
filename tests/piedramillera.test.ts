import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  PIEDRAMILLERA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PIEDRAMILLERA_IVAP_SEARCH,
  PIEDRAMILLERAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_PIEDRAMILLERA_IVAP_SEARCH,
  PIEDRAMILLERA_PIEDRAMILLERA_IVAP_SEARCH,
  PIEDRAMILLERA_PIEDRAMILLERA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PIEDRAMILLERA_PIEDRAMILLERA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_PIEDRAMILLERA_PIEDRAMILLERA_UNSPACED_IVAP_SEARCH,
  PIEDRAMILLERA_IVAP_SEARCHES,
  parsePiedramilleraSearch,
  parsePiedramilleraDetail,
  dedupePiedramilleraCalls,
  scrapePiedramillera,
} from '../scripts/scrapers/piedramillera';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-piedramillera/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/piedramillera_aux_adm/es_def/adjuntos/Temario_Piedramillera.pdf';
const municipalBasesHttp='http://www.piedramillera.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE PIEDRAMILLERA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Piedramillera - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera Ofertante: Ayuntamiento de Piedramillera (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE PIEDRAMILLERA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Piedramillera'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.jpg">Bases</a>`) +
  '</div>';

test('Piedramillera IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(PIEDRAMILLERA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'PIEDRAMILLERA','AYUNTAMIENTO%20DE%20PIEDRAMILLERA',
    'PIEDRAMILLERAKO%20UDALA','UDALA%20DE%20PIEDRAMILLERA',
    'PIEDRAMILLERA%20%2F%20PIEDRAMILLERA','PIEDRAMILLERA%2FPIEDRAMILLERA',
    'AYUNTAMIENTO%20DE%20PIEDRAMILLERA%20%2F%20PIEDRAMILLERA','AYUNTAMIENTO%20DE%20PIEDRAMILLERA%2FPIEDRAMILLERA',
  ];
  const urls=[
    PIEDRAMILLERA_IVAP_SEARCH,AYUNTAMIENTO_DE_PIEDRAMILLERA_IVAP_SEARCH,
    PIEDRAMILLERAKO_UDALA_IVAP_SEARCH,UDALA_DE_PIEDRAMILLERA_IVAP_SEARCH,
    PIEDRAMILLERA_PIEDRAMILLERA_IVAP_SEARCH,PIEDRAMILLERA_PIEDRAMILLERA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_PIEDRAMILLERA_PIEDRAMILLERA_IVAP_SEARCH,AYUNTAMIENTO_DE_PIEDRAMILLERA_PIEDRAMILLERA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(PIEDRAMILLERA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...PIEDRAMILLERA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('piedramillera'));
  const source=sources.find(item=>item.id==='piedramillera');
  assert.equal(source?.url,PIEDRAMILLERA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Valle de Lana/);
  assert.match(source?.coverage??'',/PIEDRAMILLERA\/PIEDRAMILLERA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];note:string};
      registrationCsvUrl?:string;registrationCsvSha256?:string;directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-204');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('piedramillera'));
  assert.equal(entry?.officialEmploymentUrl,PIEDRAMILLERA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/L2500562/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,PIEDRAMILLERA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,PIEDRAMILLERA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['piedramillera']);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/no-municipal-staff-call-verified/);
  assert.match(review?.priorReview??'',/fb08f26514dd5a8906aa852a20afd51cf05a6221525aea77ab772102663fd77e/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Valle de Lana/);
  assert.match(review?.note??'',/one historical row mentioning/);
  assert.match(review?.note??'',/sorlada-shared-admin-2025/);
  assert.match(review?.note??'',/5 historical notices/);
  assert.match(review?.note??'',/BON 2025\/26\/35/);
  assert.match(review?.note??'',/L2500562/);
  assert.match(review?.note??'',/www\.piedramillera\.es/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,PIEDRAMILLERA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1a2efc50b06301786289d9615f5207c9d3888b2b2442e32916408639f787bba7');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.PIEDRAMILLERA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'4ab690341deab4e1778a2cbd1da9d163c133d5b9a647e6b14caecaf60690fa3a');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'PIEDRAMILLERA','AYUNTAMIENTO DE PIEDRAMILLERA','PIEDRAMILLERAKO UDALA','UDALA DE PIEDRAMILLERA',
    'PIEDRAMILLERA / PIEDRAMILLERA','PIEDRAMILLERA/PIEDRAMILLERA',
    'AYUNTAMIENTO DE PIEDRAMILLERA / PIEDRAMILLERA','AYUNTAMIENTO DE PIEDRAMILLERA/PIEDRAMILLERA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchUrl,AYUNTAMIENTO_DE_PIEDRAMILLERA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'6b70cfcef4e13129f2d89bbe677285ac72bacc858379f222a3213d46281223e0');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'f9f79d13d3ac8a6c41af6fb3a9b24308fe53da61e90c155a1cf395522f2226b2');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'ed264bc88e575b248653307cfeae24b97ee2e542b92b88db1e58a33509523ea5');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'ce1e65809f260eef15cf74455520bddcfd8fc83c84db31e3dd4220cd526cd0ab');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'7fddc78d8640edae3308aced2fedd91fe908f43a0cbdc817b98146115353b0ae');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'3a619ea424c21b1213acc2e335e61a5887c8b4b982d830eeee47d8d5d2b224ef');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'06c760c9b4ad394cd461dae29d0b2be8cb6aa0bbb2b139e38092393ad45c5d48');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'56a532f987edfecc8a60bacd9ab2cc657dc6e101319197707a671edac385cc8a');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_PIEDRAMILLERA_PIEDRAMILLERA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'0496c9feb3ebb1021c857a0b4942cce8f51b7ff9847e28cc4d6ade33677c8112');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2025);
  assert.equal(historical[0]?.title,'1 plaza de auxiliar administrativo/a en los ayuntamientos de Lana, Piedramillera, Mues y Sorlada');
  assert.equal(historical[0]?.detailSha256,'f7a6638716ad1cf7af5589a81a38840f3f313060bf45ccbd0354c617bc8faece');
  assert.equal(historical[0]?.dataSha256,'e4a46911c4654b0fbec4127003f8bf84a0d55706dc1b6d6135346b0a27b5a0e9');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2025/26/35');
  assert.equal(historical[0]?.bulletinSha256,'b74af8fa4918981def5511e9885ee3c1cc523158d01ddb175acabcc123c88a2c');
  assert.equal(historical[0]?.noticeCode,'L2500562');
  assert.equal(historical[0]?.publishedAt,'2025-02-07');
  assert.equal(historical[0]?.startDate,'2025-02-12');
  assert.equal(historical[0]?.endDate,'2025-03-09');
  assert.match(historical[0]?.note??'',/sorlada-shared-admin-2025/);
  assert.match(historical[0]?.note??'',/No catalogue fixture/i);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,3);
  assert.equal(bon?.organoSearchSha256,'96168e9836edac941876646105270fe4b9053ef1f895a90dc22834a5f11a26fc');
  assert.equal(bon?.titleSearchSha256,'5769e4d5b9af1731a31cbe010ab7722669b8b4d700a0f56528a3edb319699f49');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['PIEDRAMILLERA',5]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['PIEDRAMILLERA',3]]);
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.equal(bon?.municipalTitleNotices.length,3);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0620104','L0617977','L0607230','L0603654','L0505039',
  ]);
  assert.deepEqual(bon?.municipalTitleNotices.map(row=>row.noticeCode),['L2500562','L2504958','L2508373']);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'b4e55ccf03ad5a4d761da6a0e0dac32caff6b32569acd9ed6265c2bfba23b45f');
  assert.equal(bon?.municipalTitleNotices[0]?.sha256,'b74af8fa4918981def5511e9885ee3c1cc523158d01ddb175acabcc123c88a2c');
  for(const notice of bon?.municipalOrganoNotices??[])assert.match(notice.note,/not a selection call/i);
  for(const notice of bon?.municipalTitleNotices??[])assert.match(notice.note,/separate|Lana/i);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/5 historical notices/);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2040000');
  assert.equal(review?.directorySha256,'b150c6b9b24c3ab3ec5e4e5db3a00ffe4d0bc46f8d3d1dc0c1a65150981a99f4');
  assert.equal(review?.municipalHomepageUrl,'http://www.piedramillera.es/');
  assert.equal(review?.municipalHomepageSha256,'cad1f7e95bfa94ab58f10c69ef88487117c5208b39be0504c0ec7f7bf656d749');
  assert.match(review?.municipalHomepageOutcome??'',/https-connection-reset/);
  assert.equal(review?.municipalRobotsUrl,'http://www.piedramillera.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'884450bced74baf01accbcc12fbc0bf2d51066401faf9b175243b5b8d38d8458');
  assert.equal(review?.municipalPostsApiUrl,'http://www.piedramillera.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'aaebe3d18d3b5f31d85c839419f3b0ed0b2a9e648854152d9f17dbe393705804');
  assert.equal(review?.municipalPostsCount,5);
  assert.equal(review?.municipalPagesApiUrl,'http://www.piedramillera.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'e546dffbbf522363269b9bc4efcc01c3087b4ed54df53760eb6515d74cc0e34a');
  assert.equal(review?.municipalPagesCount,37);
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.piedramillera.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'212be79aae63970e70301cb4a5df276393bc3fd1f82833b153ea6f66a2e3d6d6');
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-website or notice-board scraper is added/i);
});

test('Piedramillera accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parsePiedramilleraSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parsePiedramilleraSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parsePiedramilleraSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parsePiedramilleraSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'PIEDRAMILLERA',
    'AYUNTAMIENTO DE PIEDRAMILLERA',
    'PIEDRAMILLERAKO UDALA',
    'UDALA DE PIEDRAMILLERA',
    'PIEDRAMILLERA / PIEDRAMILLERA',
    'PIEDRAMILLERA/PIEDRAMILLERA',
    'AYUNTAMIENTO DE PIEDRAMILLERA / PIEDRAMILLERA',
    'AYUNTAMIENTO DE PIEDRAMILLERA/PIEDRAMILLERA',
    'Ayuntamiento de Piedramillera',
    'Piedramillera (Navarra)',
    'Ayuntamiento de Piedramillera (Navarra)',
    'Piedramillerako Udala',
    'Ayuntamiento de la Villa de Piedramillera',
  ])
    assert.equal(parsePiedramilleraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga',
    'Ayuntamiento del Valle de Lana',
    'Ayuntamientos de Lana, Piedramillera y Mues y Sorlada',
    'Ayuntamiento de Lana',
    'Ayuntamiento de Mues',
    'Ayuntamiento de Sorlada',
    'Ayuntamiento de Zúñiga',
    'Mancomunidad de Servicios Sociales de Base zona Piedramillera',
    'Concejo de Piedramillera',
    'Piedramillera de Otro',
    'Piedramillera / Otro',
    'Ayuntamiento de Otro',
    'Piedramilleran',
  ])
    assert.throws(()=>parsePiedramilleraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Piedramillera maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parsePiedramilleraSearch(cardAdmin())[0];
  const call=parsePiedramilleraDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'piedramillera');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Piedramillera');
  assert.equal(call.location,'Piedramillera');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/','bases'],
    ['https://www.piedramillera.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parsePiedramilleraDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parsePiedramilleraDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga',
    'Ayuntamiento del Valle de Lana',
    'Ayuntamiento de Lana',
    'Mancomunidad de Servicios Sociales de Base zona Piedramillera',
    'Concejo de Piedramillera',
    'Piedramillera de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parsePiedramilleraDetail(detailStructured(offerer),listing,now),offerer);
});

test('Piedramillera keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parsePiedramilleraSearch(cardLegacy())[0];
  const mismatched=parsePiedramilleraDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Piedramillera'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera');
  assert.equal(mismatched.organization,'Ayuntamiento de Piedramillera');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parsePiedramilleraDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parsePiedramilleraDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parsePiedramilleraSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE PIEDRAMILLERA (Piedramillera - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parsePiedramilleraDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parsePiedramilleraDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Piedramillera',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupePiedramilleraCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupePiedramilleraCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Piedramillera rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapePiedramillera(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Piedramillera accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(PIEDRAMILLERA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapePiedramillera(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [PIEDRAMILLERA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...PIEDRAMILLERA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapePiedramillera(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
