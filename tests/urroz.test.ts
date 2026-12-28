import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  URROZ_IVAP_SEARCH,
  URROTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROTZ_IVAP_SEARCH,
  UDALA_DE_URROZ_IVAP_SEARCH,
  UDALA_DE_URROTZ_IVAP_SEARCH,
  URROZKO_UDALA_IVAP_SEARCH,
  URROTZKO_UDALA_IVAP_SEARCH,
  URROZ_URROTZ_IVAP_SEARCH,
  URROZ_URROTZ_UNSPACED_IVAP_SEARCH,
  URROTZ_URROZ_IVAP_SEARCH,
  URROTZ_URROZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROZ_URROTZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROZ_URROTZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROTZ_URROZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URROTZ_URROZ_UNSPACED_IVAP_SEARCH,
  URROZ_IVAP_SEARCHES,
  parseUrrozSearch,
  parseUrrozDetail,
  dedupeUrrozCalls,
  scrapeUrroz,
} from '../scripts/scrapers/urroz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-urroz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/117/Anuncio-22/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/urroz_peon/es_def/adjuntos/Temario_Urroz.pdf';
const municipalBasesHttp='http://www.urrotz.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE URROZ')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Urroz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz Ofertante: Ayuntamiento de Urroz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE URROZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.urrotz.org/media/bases.pdf">Bases</a><a href="http://www.urrotz.eus/media/bases.pdf">Bases</a><a href="http://www.izaga.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Urroz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  "URROZ",
  "URROTZ",
  "AYUNTAMIENTO DE URROZ",
  "AYUNTAMIENTO DE URROTZ",
  "UDALA DE URROZ",
  "UDALA DE URROTZ",
  "URROZKO UDALA",
  "URROTZKO UDALA",
  "URROZ / URROTZ",
  "URROZ/URROTZ",
  "URROTZ / URROZ",
  "URROTZ/URROZ",
  "AYUNTAMIENTO DE URROZ / URROTZ",
  "AYUNTAMIENTO DE URROZ/URROTZ",
  "AYUNTAMIENTO DE URROTZ / URROZ",
  "AYUNTAMIENTO DE URROTZ/URROZ",
];
const activeHashes=[
  "7cfbb1926ca72375fe9d710eab631921ed6b1f1f93f4cc8cd66887bad91c0c3c",
  "673024e0bbc32443e73e7a7ba3e147f35fe8f571a9ccad1ea4a198301897936f",
  "94b66d05c67d61dbdb6f309ad8a72a918dbefc619af32958034618dc71106d9c",
  "86234c4e146c2539ca1697d46e187619ffcc1a299933b2a5d13aaf32d7896564",
  "18239b757af34f8affaaebe783748b72888c76c2a501f997a4085f696658ca61",
  "6a4721243162ac810861cdbaf8aa84543e6e8efa7f97412576276a5258aea344",
  "593e270bf0b0773e2a8b5fc64e4b2adb253dba926c8a7b7d4b5c898836b1bd9e",
  "b66967542e22a29f49d99cb715ad3c5edf976572ea829b1d3a7f3ba3dde70ef3",
  "87cf7c96d9c4d21d948df3501ef22d3891261e5b663089c391fdfc6b2c813833",
  "baba7260a2d626d38f2d83c23e8f810baabdfeb56f0499a79476dbfac8e33e4b",
  "31e6557d283ab4419e297ea90b9a095b0506eadb78ec482771fa9c731c1ef8d6",
  "5c28a9d778f2c106d4b79fbb36d39769caf1558ceb227aae72fff10e88df5fa5",
  "921ecd6b6b83a32754b522b5229c4f4fd6424216cf4c3fd3806a02ca194a3a2c",
  "adccf824285fd5162f81bf6ee1dc11fb64a75534098cfaea0ebd4e2d9b4fbdfd",
  "f2b40ffa17eefffa9b820619dfcffa9382380085df9f5f415682ce1f0de4cec2",
  "ca0843bd322d0d86fea82c631d30f7b6450a9c516b928a4c3d115e5c8ac888f3",
];
const allTimeHashes=[
  "1567b975c350b2022f4b7435341d72447cf319de63bee550ba5c9b611a979252",
  "56b8eba154f4c8fcd89f050a4a48d2866f235f8dae60b1e079f4756b3ca04431",
  "cc1d1d81be2ef9c1981fee39cf80c8203832cbd6e71ddc69971b4c9c51da9dd3",
  "4ebfbf22a24d898fb0e89889cd92608b6cd69cdba68996b8b2d877db0f029aa3",
  "10fa5257c0e81faf013a89dbd71860d364ccf762a34e8786b56b664f1cee4d8b",
  "078ad56439b89c29ad1687382587a09bdf5605aa3fb3b92e54d357bc6b762be8",
  "9a59d0c890a4408a6c73e338a343d85bd801453322be752fa48d9fbff295feb3",
  "cdc9a60036ae3563c52ea0c4662cb1edbb1d7a87c03651ac6ffcd1496b79beb9",
  "2a3cb9c1141a10007decd0a3dc89f6fe59a0e98c7601a837f9010797d60a6d8e",
  "eec96137ab4e29412a262ccd28dd6bfb3e6760a216271e8da11a4c06445f6dc9",
  "a25d1aeab71b599ec63b6eb67d67fde0e44d042df89a232f773c25475c080fb4",
  "5d216032585a53bf02d1279974103cb7dfcafe86d3e24d538b8cf7e02483637a",
  "a4348e8992634bc5d220174a0bca9645da3db9bd7b001e485333f39b2e2f8018",
  "ab9c1f2925a3b48345583439b90e7d80ba8c3c96b51f4c8950eb252b68f78524",
  "15b9cc2ebb792fb72240b6b76fc23c6ce3a8699c24f7adceb25478a064125655",
  "9efc27a68e3c6d40dc77fcdce6f33e8425a504935ed833dfe564a4b93620e71d",
];

test('Urroz / Urrotz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(URROZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    URROZ_IVAP_SEARCH,
    URROTZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROTZ_IVAP_SEARCH,
    UDALA_DE_URROZ_IVAP_SEARCH,
    UDALA_DE_URROTZ_IVAP_SEARCH,
    URROZKO_UDALA_IVAP_SEARCH,
    URROTZKO_UDALA_IVAP_SEARCH,
    URROZ_URROTZ_IVAP_SEARCH,
    URROZ_URROTZ_UNSPACED_IVAP_SEARCH,
    URROTZ_URROZ_IVAP_SEARCH,
    URROTZ_URROZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROZ_URROTZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROZ_URROTZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROTZ_URROZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URROTZ_URROZ_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(URROZ_IVAP_SEARCHES.length,16);
  assert.deepEqual([...URROZ_IVAP_SEARCHES],urls);
  for(const [index,url] of urls.entries()){
    assert.ok(url.includes(`rrhhSponsor.EQ.${encodeURIComponent(variantLabels[index])},rrhhEndDate.GTE.TODAY`),variantLabels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  }
  assert.ok(recurringSourceIds.includes('urroz'));
  const source=sources.find(item=>item.id==='urroz');
  assert.equal(source?.url,URROZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien/);
  assert.match(source?.coverage??'',/Urroz-Villa \/ Urrotz udalerria/);
  assert.match(source?.coverage??'',/UDALA DE URROTZ/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,any>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-244');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('urroz'));
  assert.equal(entry?.officialEmploymentUrl,URROZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko/);
  assert.match(entry?.note??'',/2014\/117\/22/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,URROZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,URROZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['urroz']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/source-access-limited/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/2014 Juez de Paz/);
  assert.match(review?.note??'',/L1408555/);
  assert.match(review?.note??'',/nine notices for organizer URROTZ/);
  assert.match(review?.note??'',/four for organizer URROZ/);
  assert.match(review?.note??'',/Urroz-Villa/);
  assert.match(review?.note??'',/staffing-plan/);
  assert.match(review?.note??'',/HTTP-only/);
  assert.match(review?.note??'',/WordPress/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,URROZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'7cfbb1926ca72375fe9d710eab631921ed6b1f1f93f4cc8cd66887bad91c0c3c');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URROZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'1567b975c350b2022f4b7435341d72447cf319de63bee550ba5c9b611a979252');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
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
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2014,'Vacante de Juez de Paz titular y sustituto en Urroz.','2014-06-18','2014-07-04']);
  assert.equal(historical[0]?.detailSha256,'e0755e8f4d539bd54a61211a589b6e1a3a9a6dbdae29883258ebd86423b9fffe');
  assert.equal(historical[0]?.dataSha256,'04d5a4ff89768876ff3d4ba31e8b839a70ff3b7b3de4b86e4db86d4fd4f80186');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/117/22');
  assert.equal(historical[0]?.bulletinSha256,'90f8dbe683b487d7108fe4e616ed7f371a26dc064c5f2b6dea6eb695d554cc84');
  assert.equal(historical[0]?.noticeCode,'L1408555');
  assert.match(historical[0]?.note??'',/Not.*municipal staff selection call|not a municipal staff selection call/i);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,9);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'036bb1230d664c175ee4bba33d9b2db26cce25cec533404d7532e2f02e42800d');
  assert.equal(bon?.titleSearchSha256,'7ab0e66adfc1cfb195afa0080a90701b0c130e26364083e9a48fe71367e9be6b');
  assert.equal(bon?.urrozOrganoResults,4);
  assert.equal(bon?.urrozOrganoSearchSha256,'1f3463b690d0edb7a1935518b91264962f93bf58f45f65e950eff3c2beb25eae');
  assert.equal(bon?.municipalOrganoNotices.length,9);
  assert.deepEqual(bon?.municipalOrganoNotices.map((row:{noticeCode:string})=>row.noticeCode),['L0916921','L0910593','L0809547','L0803128','L0709736','L0702644','L0608610','L0604192','L0409651']);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/76/55');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.match(bon?.note??'',/dynamic (?:form )?tokens/);
  assert.match(bon?.note??'',/Urroz-Villa/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2440000');
  assert.equal(review?.directorySha256,'140aec9c7cf7d5091ba52fcff2712d3f73e6d27ac2c1a5feaed6b7db6e6d5995');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.urrotz.eus/');
  assert.equal(review?.municipalHomepageSha256,'0995f51abb446db2ab9076345f6b1e7c98a9f1295845ff84019e7ad1971901bd');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.urrotz.eus/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'1c728a924cb78ed9da0d7f081b65d9353d9975332ff45e579fbf3e900c0c8f88');
  assert.equal(review?.municipalCategoriesApiCount,1);
  assert.equal(review?.municipalPostsApiCount,66);
  assert.equal(review?.municipalPagesApiCount,38);
  assert.equal(review?.municipalLatestPostDate,'2023-10-07');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated employment category/);
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-site scraper is added/i);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.urrotz.org/');
  assert.equal(review?.electronicOfficeSha256,'7756e25608810ec6a1df9e5939723df4c4f018ae58702d2e96749c29a4daf316');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Urroz / Urrotz accepts the explicit empty IVAP result and rejects service errors, Urroz-Villa and other entities',()=>{
  assert.deepEqual(parseUrrozSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUrrozSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUrrozSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUrrozSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of ["URROZ", "URROTZ", "URROZ / URROTZ", "URROZ/URROTZ", "URROTZ / URROZ", "URROTZ/URROZ", "AYUNTAMIENTO DE URROZ", "AYUNTAMIENTO DE URROTZ", "AYUNTAMIENTO DE URROZ / URROTZ", "AYUNTAMIENTO DE URROZ/URROTZ", "AYUNTAMIENTO DE URROTZ / URROZ", "AYUNTAMIENTO DE URROTZ/URROZ", "UDALA DE URROZ", "UDALA DE URROTZ", "URROZKO UDALA", "URROTZKO UDALA", "Ayuntamiento de Urroz", "Urroz (Navarra)", "Ayuntamiento de Urroz / Urrotz (Navarra)"])
    assert.equal(parseUrrozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ["URROZ-VILLA", "URROZ VILLA", "URROZVILLA", "URROZ-VILLA / URROTZ", "URROZ-VILLA/URROTZ", "AYUNTAMIENTO DE URROZ-VILLA", "AYUNTAMIENTO DE URROZ-VILLA / URROTZ", "Ayuntamiento de Urroz-Villa", "Urroz-Villa (Navarra)", "Urroz-Villa / Urrotz", "Mancomunidad de Servicios Administrativos de Izaga", "Mancomunidad de Servicios Sociales -Izaga-", "Mancomunidad de Residuos Sólidos Urbanos Irati", "Mancomunidad de la Comarca de Pamplona", "Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien", "Ayuntamiento de Oiz", "Ayuntamiento de Oiz / Oitz", "Ayuntamiento de Donamaria", "Ayuntamiento de Beintza-Labaien", "Ayuntamiento de Urroz de Otro", "Urroz / Otro", "Ayuntamiento de Otro"])
    assert.throws(()=>parseUrrozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Urroz / Urrotz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUrrozSearch(cardAdmin())[0];
  const call=parseUrrozDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'urroz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Urroz / Urrotz');
  assert.equal(call.location,'Urroz / Urrotz');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/117/Anuncio-22/','bases'],
    ['https://www.urrotz.eus/media/2027/01/bases.pdf','bases'],
    ['https://www.urrotz.org/media/bases.pdf','bases'],
    ['https://www.urrotz.eus/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien/);
  assert.match(call.description,/Urroz-Villa \/ Urrotz/);
  assert.equal(parseUrrozDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUrrozDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ["URROZ-VILLA", "AYUNTAMIENTO DE URROZ-VILLA", "Mancomunidad de Servicios Administrativos de Izaga", "Mancomunidad de Servicios Sociales -Izaga-", "Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien", "Ayuntamiento de Oiz", "Ayuntamiento de Donamaria", "Ayuntamiento de Beintza-Labaien"])
    assert.throws(()=>parseUrrozDetail(detailStructured(offerer),listing,now),offerer);
});

test('Urroz / Urrotz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUrrozSearch(cardLegacy())[0];
  const mismatched=parseUrrozDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Urroz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz');
  assert.equal(mismatched.organization,'Ayuntamiento de Urroz / Urrotz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUrrozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUrrozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUrrozSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE URROZ (Urroz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUrrozDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUrrozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urroz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUrrozCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUrrozCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Urroz / Urrotz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUrroz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Urroz / Urrotz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(URROZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUrroz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [URROZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...URROZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUrroz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
