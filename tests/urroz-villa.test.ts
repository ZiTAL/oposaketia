import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  URROZ_VILLA_IVAP_SEARCH,
  URROZ_VILLA_SPACED_IVAP_SEARCH,
  URROZVILLA_IVAP_SEARCH,
  URROZ_VILLA_URROTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROZ_VILLA_IVAP_SEARCH,
  UDALA_DE_URROZ_VILLA_IVAP_SEARCH,
  URROZ_VILLA_IVAP_SEARCHES,
  parseUrrozVillaSearch,
  parseUrrozVillaDetail,
  dedupeUrrozVillaCalls,
  scrapeUrrozVilla,
} from '../scripts/scrapers/urroz-villa';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-urroz-villa/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/153/Anuncio-50/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/urroz_villa_peon/es_def/adjuntos/Temario_UrrozVilla.pdf';
const municipalBasesHttp='http://www.urroz-villa.com/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE URROZ-VILLA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Urroz-Villa - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa Ofertante: Ayuntamiento de Urroz-Villa (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE URROZ-VILLA')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.urroz-villa.com/media/bases.pdf">Bases</a><a href="http://www.izaga.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Urroz-Villa'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  "URROZ-VILLA",
  "URROZ VILLA",
  "URROZVILLA",
  "URROZ-VILLA / URROTZ",
  "URROZ-VILLA/URROTZ",
  "URROZ VILLA / URROTZ",
  "URROZ VILLA/URROTZ",
  "AYUNTAMIENTO DE URROZ-VILLA",
  "AYUNTAMIENTO DE URROZ VILLA",
  "AYUNTAMIENTO DE URROZVILLA",
  "AYUNTAMIENTO DE URROZ-VILLA / URROTZ",
  "AYUNTAMIENTO DE URROZ-VILLA/URROTZ",
  "AYUNTAMIENTO DE URROZ VILLA / URROTZ",
  "AYUNTAMIENTO DE URROZ VILLA/URROTZ",
  "UDALA DE URROZ-VILLA",
  "UDALA DE URROZ VILLA",
  "UDALA DE URROZVILLA"
];
const activeHashes=[
  "c92d13906394a0a1c127690d87abee252f3d386987ffa3ef2ead4aa97fb16d6a",
  "7bb6faca45b789a5d2f2096379405951e8d7fa22d6997c311d35ea834fa8ba09",
  "38c3c73f1cea5cc67a0285da330bd4d4a4562440e6feed818fd5ec47b899becf",
  "08c8ca073cd17ccd3bed4bc70c12086045353b440d787f52b2cc937928fb8326",
  "479a6c1f5aa3e8ddaebc1cd37f20587a2fce17f26b7abb0adb67a0554631eebe",
  "080d516494e384f42552c3f93a8a01854ba3479a684d68b117fd3c4229d69492",
  "d3e7b9199ec8393612abdda8d1f3deee2f0defb1fa6008d86e8e2505ffde052b",
  "5162d1a867a35348aeed80d7427b04b5857104223ed908cef16d4c5a9f441c64",
  "d44a866883fb48050b6f8940782771ef494fc2de3b1c9a64fe8636a13447e4a2",
  "05564df8bd8a80d4200eb5ee1c6b612d44d22cb84463a16465111b7e39477c21",
  "ad62f4076fa668c2eea69e0e44ca6e4aca347002b5ea1a3d23e80f65020bc16b",
  "292ecf428ad51b500103179d19b8183ced8d4475b4ad0cbcd74d6eb00c0132b3",
  "b753a6a2025cf34cda453b7cb8d6e5c8a1402c7fa168fdf32c158d2b1dcb9075",
  "0add8727c6964a21c994ea673286c55c7ee8f7f1fc2ea976c722c83793ec8f87",
  "79dbb1b8bc1e4e736b88567fc55780d53d5e8969af951cd7db2507831937a9c6",
  "b71d38df45755d63d88103aa706982f2717b2a1e6259df60ed5f4b56fe821aed",
  "40e0b1f9450f41dde4ec249dafc9b7cb0ebb0c1719204b23140413290dcdc5d9"
];
const allTimeHashes=[
  "5ef6852fbed0cea8f8636c97ee443b7d78630649c2f0dfcbf37f7113a0e1c7d7",
  "5ef08e85bc3568e645e25f870782b1b1f9f4b60517c7f0a7d9bf6ea9c5b80112",
  "da092ddb1a13de7f5da33327c1242cde6f05192dabfdf8a9aa15c5ce4bd10f86",
  "e1ff5a582eb8dfbaeecdd432e11b4f3805ac84418cde77b9f47efb078f7e8cb7",
  "b97072ca183f45d3761baa16d3235a186bdf78c2773790cd003c49c537491023",
  "28d940a7d8c50b32fc81991f41721129cc499744eb282134f8529f07fe9fcebe",
  "58eb50feae6ec02e90178a30fe986a702e008c0bda606e6d379fd43233de2c3c",
  "952987f14fcf0eaf29daaf8be501a9ea7de6bc5b104da85ff1fb4cf9d7e904ef",
  "28333e7fe42d7e5bf60737e1792d8a5f2d17edf3d0458c6301e5ecc550ce56da",
  "6552f0ea6b166b13df0e16454bb2b6d54d49022620ed10c38256503061fd28b3",
  "f248e22078b77ac7259bf7d280e7349b3d6261371cf5caa84b6b1c806a65b59f",
  "e179f1bfa05dbd83ac455a62c6921d5e774a51746a7999cf4e14477d619bbab8",
  "9703193b0996eadefab5845f71dd7c84442114996544c97eb80a570d18b7b931",
  "7645ffedd349c326abc4b6481df9ee1b49c901c54aca1367e18e5eb0091eb2ab",
  "23c94d7c4b7eeb0358accbc64080aa1abc287caefb4a606b1fca53ef033ce90c",
  "047290a26a8cbc659706ae0397549bc8f8284d1138f5fc6fa5a64af8046c5fef",
  "a0ebef619c86bdcb113fad24967f48b98d4be6e5d04de4e79cb412326beb11b6"
];

test('Urroz-Villa / Urrotz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(URROZ_VILLA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    URROZ_VILLA_IVAP_SEARCH,
    URROZ_VILLA_SPACED_IVAP_SEARCH,
    URROZVILLA_IVAP_SEARCH,
    URROZ_VILLA_URROTZ_IVAP_SEARCH,
    URROZ_VILLA_IVAP_SEARCHES[4],
    URROZ_VILLA_IVAP_SEARCHES[5],
    URROZ_VILLA_IVAP_SEARCHES[6],
    AYUNTAMIENTO_DE_URROZ_VILLA_IVAP_SEARCH,
    URROZ_VILLA_IVAP_SEARCHES[8],
    URROZ_VILLA_IVAP_SEARCHES[9],
    URROZ_VILLA_IVAP_SEARCHES[10],
    URROZ_VILLA_IVAP_SEARCHES[11],
    URROZ_VILLA_IVAP_SEARCHES[12],
    URROZ_VILLA_IVAP_SEARCHES[13],
    UDALA_DE_URROZ_VILLA_IVAP_SEARCH,
    URROZ_VILLA_IVAP_SEARCHES[15],
    URROZ_VILLA_IVAP_SEARCHES[16],
  ];
  assert.equal(URROZ_VILLA_IVAP_SEARCHES.length,17);
  assert.deepEqual([...URROZ_VILLA_IVAP_SEARCHES],urls);
  for(const [index,url] of urls.entries()){
    assert.ok(url.includes(`rrhhSponsor.EQ.${encodeURIComponent(variantLabels[index]).replace(/%2F/g,'%2F')}`),variantLabels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  }
  assert.ok(recurringSourceIds.includes('urroz-villa'));
  const source=sources.find(item=>item.id==='urroz-villa');
  assert.equal(source?.url,URROZ_VILLA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/Urroz-Villa \/ Urrotz udalerria/);
  assert.match(source?.coverage??'',/UDALA DE URROZVILLA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,unknown>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-243') as any;
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('urroz-villa'));
  assert.equal(entry?.officialEmploymentUrl,URROZ_VILLA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamazazpi babesle-izen/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/2015\/153\/50/);
  assert.match(entry?.note??'',/HTTP/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,URROZ_VILLA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,URROZ_VILLA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['urroz-villa']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/source-access-limited/);
  assert.match(review?.note??'',/seventeen exact sponsor labels/);
  assert.match(review?.note??'',/2015 Juez de Paz/);
  assert.match(review?.note??'',/L1511091/);
  assert.match(review?.note??'',/four URROZ-VILLA notices/);
  assert.match(review?.note??'',/staffing-plan notices/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/shared Mancomunidad de Servicios Administrativos de Izaga site/);
  assert.match(review?.note??'',/WordPress/);
  assert.match(review?.note??'',/HTTP-only/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,URROZ_VILLA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c92d13906394a0a1c127690d87abee252f3d386987ffa3ef2ead4aa97fb16d6a');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URROZ-VILLA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'5ef6852fbed0cea8f8636c97ee443b7d78630649c2f0dfcbf37f7113a0e1c7d7');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,17);
  assert.deepEqual(review?.ivapSearchVariants?.map((row:{label:string})=>row.label),variantLabels);
  for(const [index,variant] of (review?.ivapSearchVariants??[]).entries()){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.equal(variant.activeSearchSha256,activeHashes[index]);
    assert.equal(variant.allTimeSearchSha256,allTimeHashes[index]);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,5);
  assert.equal(review?.officialDataCatalogMunicipalMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateEntityMatchCount,3);
  assert.equal(review?.officialDataCatalogSeparateMunicipalityMatchCount,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2015,'Vacante de Juez de Paz titular y sustituto en Urroz-Villa.','2015-08-08','2015-08-26']);
  assert.equal(historical[0]?.detailSha256,'b48fb9cfbf48029e84b5055973ed06ca8c6482c3a42a0db81b6519bda7d55d43');
  assert.equal(historical[0]?.dataSha256,'c9900729f76f53c182765e4bf9ae6f0c43fdf87078f29e1b40ae87be599681d5');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/153/50');
  assert.equal(historical[0]?.bulletinSha256,'1701f5bc53ccfad653ffd943a4c8b672a175a2793ba1b288297fc3b95bf76321');
  assert.equal(historical[0]?.noticeCode,'L1511091');
  assert.match(historical[0]?.note??'',/Not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'f7e519e2a615b45b5db258e3a3ac794082d3287d60c3f0e6a8bc53947240bbb4');
  assert.equal(bon?.titleSearchSha256,'d9695a47c83911f35f3362be8d9de3feaa19798ebedfd28dabcd5222bbb942c4');
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.deepEqual(bon?.municipalOrganoNotices.map((row:{noticeCode:string})=>row.noticeCode),['L0818506','L0806942','L0800154','L0702165']);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/157/29');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'3c7702bb0133e709878d349337f885734f204c2507533905fa49d70cc095dc07');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'58c909bed4c0b0ba079f4ea895f91efdacae89b3d517d7a2782dd74ec18ce226');
  assert.match(bon?.note??'',/dynamic (?:form )?tokens/);
  assert.match(bon?.note??'',/52 notices/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2430000');
  assert.equal(review?.directorySha256,'a45c89137b5e08ef1a3429a31abe57bb0a8df93c97702763b3a38721aca6f79a');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://urroz-villa.com/');
  assert.equal(review?.municipalHomepageSha256,'55b8d8ba5db19aa94fdaefaafd205b835b45a96df21194f9827143b6a09fdae3');
  assert.equal(review?.municipalHomepageOutcome,'http-200');
  assert.equal(review?.municipalRobotsUrl,'https://urroz-villa.com/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'0fe5c745546c76471ae5c41caeede4f3e6bf08a51c87aaf8bc6fd22b0ad11eb9');
  assert.equal(review?.municipalCategoriesApiCount,2);
  assert.equal(review?.municipalPostsApiCount,127);
  assert.equal(review?.municipalPagesApiCount,67);
  assert.equal(review?.municipalMediaApiCount,861);
  assert.equal(review?.municipalPosts365Count,17);
  assert.equal(review?.municipalPosts365Sha256,'337e94ff33aeac4ca4d95c24fe7c9dd8adbba56837098fb8e6143508bf4eafc8');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated employment category/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-site scraper is added/i);
  assert.equal(review?.sharedSiteUrl,'http://www.izaga.es/');
  assert.equal(review?.sharedSiteHomepageSha256,'0470b4248c6bf6901d6ec35b9b6caa70ee23eed92b18501cc8bcbdc5c1be2335');
  assert.equal(review?.sharedSiteHttpsOutcome,'connection-reset');
  assert.equal(review?.sharedSiteRobotsSha256,'f1dafafbffd5744e983d7ac8025625e2fae54bea06dc50565e721d982ed86fc0');
  assert.equal(review?.sharedSiteCategoriesApiCount,26);
  assert.equal(review?.sharedSitePostsApiCount,1340);
  assert.equal(review?.sharedSitePagesApiCount,242);
  assert.equal(review?.sharedSiteMediaApiCount,2990);
  assert.equal(review?.sharedSiteUrrozVillaNewsApiCount,17);
  assert.equal(review?.sharedSiteUrrozVillaBoardApiCount,18);
  assert.equal(review?.sharedSiteEmploymentCategoryApiCount,47);
  assert.match(review?.sharedSiteNote??'',/HTTP-only/);
  assert.match(review?.sharedSiteNote??'',/no shared-site scraper is added/i);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.urrozvilla.es/');
  assert.equal(review?.electronicOfficeSha256,'94a5787df5872039e68c56c9662adf767fb5e5701669e6b376ab8f54d4559ca7');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Urroz-Villa / Urrotz accepts the explicit empty IVAP result and rejects service errors, other entities and the separate Urroz / Urrotz municipality',()=>{
  assert.deepEqual(parseUrrozVillaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUrrozVillaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUrrozVillaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUrrozVillaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of ["URROZ-VILLA", "URROZ VILLA", "URROZVILLA", "URROZ-VILLA / URROTZ", "URROZ-VILLA/URROTZ", "URROZ VILLA / URROTZ", "URROZ VILLA/URROTZ", "AYUNTAMIENTO DE URROZ-VILLA", "AYUNTAMIENTO DE URROZ VILLA", "AYUNTAMIENTO DE URROZVILLA", "AYUNTAMIENTO DE URROZ-VILLA / URROTZ", "AYUNTAMIENTO DE URROZ-VILLA/URROTZ", "AYUNTAMIENTO DE URROZ VILLA / URROTZ", "AYUNTAMIENTO DE URROZ VILLA/URROTZ", "UDALA DE URROZ-VILLA", "UDALA DE URROZ VILLA", "UDALA DE URROZVILLA", "Ayuntamiento de Urroz-Villa", "Urroz-Villa (Navarra)", "Ayuntamiento de Urroz-Villa / Urrotz (Navarra)", "Ayuntamiento de la Villa de Urroz-Villa"])
    assert.equal(parseUrrozVillaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ["Mancomunidad de Servicios Administrativos de Izaga", "Mancomunidad de Servicios Sociales -Izaga-", "Mancomunidad de Residuos Sólidos Urbanos Irati", "Mancomunidad de la Comarca de Pamplona", "Agrupación de Ayuntamientos de Urroz-Villa y otros", "Ayuntamiento de Urroz", "Ayuntamiento de Urroz / Urrotz", "Urroz", "Urrotz", "Urroz / Urrotz", "Ayuntamiento de Monreal", "Ayuntamiento de Unciti", "Ayuntamiento de Lizoain-Arriasgoiti", "Ayuntamiento de Izagaondoa", "Valle de Urroz-Villa", "Ayuntamiento de Urroz-Villa de Otro", "Urroz-Villa / Otro", "Ayuntamiento de Otro"])
    assert.throws(()=>parseUrrozVillaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Urroz-Villa / Urrotz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUrrozVillaSearch(cardAdmin())[0];
  const call=parseUrrozVillaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'urroz-villa');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Urroz-Villa / Urrotz');
  assert.equal(call.location,'Urroz-Villa / Urrotz');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/153/Anuncio-50/','bases'],
    ['https://www.urroz-villa.com/wp-content/uploads/2027/01/bases.pdf','bases'],
    ['https://www.urroz-villa.com/media/bases.pdf','bases'],
    ['https://www.izaga.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(call.description,/Urroz \/ Urrotz/);
  assert.equal(parseUrrozVillaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUrrozVillaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ["Mancomunidad de Servicios Administrativos de Izaga", "Mancomunidad de Servicios Sociales -Izaga-", "Ayuntamiento de Urroz", "Urroz / Urrotz", "Agrupación de Ayuntamientos de Urroz-Villa", "Ayuntamiento de Monreal"])
    assert.throws(()=>parseUrrozVillaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Urroz-Villa / Urrotz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUrrozVillaSearch(cardLegacy())[0];
  const mismatched=parseUrrozVillaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Urroz-Villa'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa');
  assert.equal(mismatched.organization,'Ayuntamiento de Urroz-Villa / Urrotz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUrrozVillaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUrrozVillaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUrrozVillaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE URROZ-VILLA (Urroz-Villa - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUrrozVillaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUrrozVillaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz-Villa',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUrrozVillaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUrrozVillaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Urroz-Villa / Urrotz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUrrozVilla(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Urroz-Villa / Urrotz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(URROZ_VILLA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUrrozVilla(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [URROZ_VILLA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...URROZ_VILLA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUrrozVilla(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
