import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MONREAL_IVAP_SEARCH,
  ELO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MONREAL_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ELO_IVAP_SEARCH,
  MONREAL_ELO_IVAP_SEARCH,
  MONREAL_ELO_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MONREAL_ELO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MONREAL_ELO_UNSPACED_IVAP_SEARCH,
  MONREALGO_UDALA_IVAP_SEARCH,
  ELOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MONREAL_IVAP_SEARCH,
  UDALA_DE_ELO_IVAP_SEARCH,
  MONREAL_IVAP_SEARCHES,
  parseMonrealSearch,
  parseMonrealDetail,
  dedupeMonrealCalls,
  scrapeMonreal,
} from '../scripts/scrapers/monreal';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-monreal/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/monreal_peon/es_def/adjuntos/Temario_Monreal.pdf';
const municipalBasesHttp='http://www.izaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MONREAL')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Monreal - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal Ofertante: Ayuntamiento de Monreal (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE MONREAL')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Monreal'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Monreal IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MONREAL_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MONREAL','ELO','AYUNTAMIENTO%20DE%20MONREAL','AYUNTAMIENTO%20DE%20ELO',
    'MONREAL%20%2F%20ELO','MONREAL%2FELO',
    'AYUNTAMIENTO%20DE%20MONREAL%20%2F%20ELO','AYUNTAMIENTO%20DE%20MONREAL%2FELO',
    'MONREALGO%20UDALA','ELOKO%20UDALA','UDALA%20DE%20MONREAL','UDALA%20DE%20ELO',
  ];
  const urls=[
    MONREAL_IVAP_SEARCH,ELO_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MONREAL_IVAP_SEARCH,AYUNTAMIENTO_DE_ELO_IVAP_SEARCH,
    MONREAL_ELO_IVAP_SEARCH,MONREAL_ELO_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MONREAL_ELO_IVAP_SEARCH,AYUNTAMIENTO_DE_MONREAL_ELO_UNSPACED_IVAP_SEARCH,
    MONREALGO_UDALA_IVAP_SEARCH,ELOKO_UDALA_IVAP_SEARCH,
    UDALA_DE_MONREAL_IVAP_SEARCH,UDALA_DE_ELO_IVAP_SEARCH,
  ];
  assert.equal(MONREAL_IVAP_SEARCHES.length,12);
  assert.deepEqual([...MONREAL_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('monreal'));
  const source=sources.find(item=>item.id==='monreal');
  assert.equal(source?.url,MONREAL_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/MONREALGO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,any>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-172');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('monreal'));
  assert.equal(entry?.officialEmploymentUrl,MONREAL_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,MONREAL_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,MONREAL_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['monreal']);
  assert.match(review?.priorReview??'',/2026-12-01T20:23:14Z/);
  assert.match(review?.priorReview??'',/municipal-site-reviewed-other-employers-only/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/BON 2015\/74\/19/);
  assert.match(review?.note??'',/L1505549/);
  assert.match(review?.note??'',/Izaskun Zozaya Yunta/);
  assert.match(review?.note??'',/4 historical notices for organizer MONREAL/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MONREAL_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'213d26d0f712c7b8b5b3f7a98e254bec88c660653ada579232804e51a6b5bbf9');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MONREAL;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'c6e718d6dc9db380b661b6fdde9f0a809b8f2510c6bc32f30cc48c6effc65cc5');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map((row:any)=>row.label),[
    'MONREAL','ELO','AYUNTAMIENTO DE MONREAL','AYUNTAMIENTO DE ELO',
    'MONREAL / ELO','MONREAL/ELO',
    'AYUNTAMIENTO DE MONREAL / ELO','AYUNTAMIENTO DE MONREAL/ELO',
    'MONREALGO UDALA','ELOKO UDALA','UDALA DE MONREAL','UDALA DE ELO',
  ]);
  const expectedHashes=[
    ['213d26d0f712c7b8b5b3f7a98e254bec88c660653ada579232804e51a6b5bbf9','c6e718d6dc9db380b661b6fdde9f0a809b8f2510c6bc32f30cc48c6effc65cc5'],
    ['4ede198005e226944808c33e2ee3ac5bd054f44551bbc38504f4c6b1e1ee101a','b7f19a789df5ff08a1715e8ccecab6c6ca04cd399e9eeb337e6b530634076e47'],
    ['56949b96004d0ca2cb723a1aff605afcf11409200e0b81f4e68b410658b116ec','85f76ba700114e1088f504bf84fe9711743f8e81e067fe382b378cf18dc95e6a'],
    ['23c73ffa88e07187e9a261aff7ef3874ae4c573652f8b8c13f187b15916559f7','ad8256503985946414740e76e5f48743f36924b5c657032e556f3ed6a774ba61'],
    ['9f999d3335b7cbd1d02d349f8cfc42f1bb29de4fa849c40b983d7be7748959bf','c2b4adc089bf6d97153069910778e90894d2a84193cdbf942fef2d2558a08736'],
    ['3243351cffd58add3b4457f5dc720cc3210710736a314f36b0eb99fd5853d6c9','e8ba0ec74573d6774247517532cb08ade3517a3810508f8ec970a856adbd3916'],
    ['e8fa6e0e6533a5f6e2772ac1d805696fb7344426e5e08552ca9d30088fbc4458','eb00078a3172d96dd32a90b591eccd6cacc07a7c2f25776bf7940efffbbbde38'],
    ['f0aa07d9dd3a6b1f0a1cf97c4560169f76db926e016ef8d7c3b56148720777b6','a3b7348dc8b60d564a9a54b4401c44ef947f515b2204e025504eb86e049bbf19'],
    ['813ef3e63107ce6073c36edb67a6b8b351b1dae66402139f945a3a60f60b4b03','5a96cbbfabca852e152fb3cae3b03b7c5579f8f860a08543d0e73de618872ff9'],
    ['49ec96d29b7162cf69a7a0cca47f5cbed10cf887833ddbba2cd71587b914fa77','1c44e26f9207244bcea13958b319bda84ebfc4a4595cda800546ee11d7135039'],
    ['640d0c1301f104dadd6bf748c096a6504a43bc91dd2352d955940d74faf21aeb','d82b4a134dd1e18691fe1ca510d246434007e4bb758ac8947bb6c554f59adc9c'],
    ['994dd2745fa34470f882618ae115be8336f73457ffdf4ebcc168f6493aad80c3','e90914db374622efb74dc24f9a666e5eb25fb93f221f9b69bd20a39525f92302'],
  ];
  (review?.ivapSearchVariants??[]).forEach((variant:any,index:number)=>{
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.equal(variant.activeSearchSha256,expectedHashes[index][0]);
    assert.equal(variant.allTimeSearchSha256,expectedHashes[index][1]);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  });
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchUrl,UDALA_DE_MONREAL_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchUrl,UDALA_DE_ELO_IVAP_SEARCH);
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante del Juez de Paz titular y sustituto de Monreal.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-del-juez-de-paz-titular-y-sustituto-de-monreal/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'bc4ba05e86683ff7d7284920ea386d9016e853e42adf7addca1091554157959a');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/monreal_juez/es_def/data/es_r01dtpd14cd57d7edb1919968f7f701b3db17e99cc');
  assert.equal(historical[0]?.dataSha256,'56eb790726431d2b747f2444a24f24ac4b8614b3e6dd9c498d91950cf0fba125');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/74/19');
  assert.equal(historical[0]?.bulletinSha256,'2d86086d7faa3c60092bba4b38090ab0c62188f2d042e9b60c1d7f65c73aa6b7');
  assert.equal(historical[0]?.noticeCode,'L1505549');
  assert.equal(historical[0]?.publishedAt,'2015-04-20');
  assert.equal(historical[0]?.startDate,'2015-04-21');
  assert.equal(historical[0]?.endDate,'2015-05-05');
  assert.match(historical[0]?.note??'',/fifteen days/);
  assert.match(historical[0]?.note??'',/Izaskun Zozaya Yunta/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'584e82ec90d03a26f1f7e8b0b41037c0068007351f4fa8593ed215b48a984a7a');
  assert.equal(bon?.titleSearchSha256,'d0fe595575fb87ed060db296226a543884e477db7de2c3d877271b4c5fa356ef');
  assert.equal(bon?.eloOrganoResults,0);
  assert.equal(bon?.combinedOrganoResults,0);
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.deepEqual(bon?.municipalOrganoNotices.map((row:any)=>row.noticeCode),[
    'L0818505','L0806940','L0800133','L0702164',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/157/28');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'795b4c006754cc1678a917eb9083ed9ef446e9dbd528cbb4d66b6476700b9def');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/vacant Empleado de Servicios Múltiples/);
  assert.match(bon?.note??'',/L1505549/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1720000');
  assert.equal(review?.directorySha256,'d8f8bcc5818cce32c481239b8ce3abdc64ba3c2d83137a9a0a62a3f34d216d03');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.izaga.es/');
  assert.equal(review?.municipalHomepageOutcome,'https-reset-http-pages-accessible-2026-12-28');
  assert.equal(review?.sharedSiteRobotsUrl,'http://www.izaga.es/robots.txt');
  assert.equal(review?.sharedSiteRobotsSha256,'f1dafafbffd5744e983d7ac8025625e2fae54bea06dc50565e721d982ed86fc0');
  assert.equal(review?.sharedSiteHomepageSha256,'0470b4248c6bf6901d6ec35b9b6caa70ee23eed92b18501cc8bcbdc5c1be2335');
  assert.equal(review?.sharedSiteMonrealTablonCategorySha256,'bc8a65ff2b7f19f7abec8a86b6385476aa2c94187f44dedcec9f0684e16a498f');
  assert.equal(review?.sharedSiteMonrealTablonPostCount,446);
  assert.equal(review?.sharedSiteEmploymentPostCount,47);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable HTTPS-crawlable municipal employment listing/);
  assert.match(review?.municipalEmploymentListingNote??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.monreal.es/');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.monreal.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice-board/);
});

test('Monreal accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMonrealSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMonrealSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMonrealSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMonrealSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MONREAL',
    'ELO',
    'MONREAL / ELO',
    'MONREAL/ELO',
    'ELO / MONREAL',
    'AYUNTAMIENTO DE MONREAL',
    'AYUNTAMIENTO DE ELO',
    'AYUNTAMIENTO DE MONREAL / ELO',
    'AYUNTAMIENTO DE MONREAL/ELO',
    'MONREALGO UDALA',
    'ELOKO UDALA',
    'UDALA DE MONREAL',
    'UDALA DE ELO',
    'Ayuntamiento de Monreal',
    'Ayuntamiento de Elo',
    'Monreal (Navarra)',
    'Ayuntamiento de Monreal (Navarra)',
    'Monreal / Elo (Navarra)',
    'Ayuntamiento de la Villa de Monreal',
  ])
    assert.equal(parseMonrealSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Unciti',
    'Ayuntamiento de Ibargoiti',
    'Ayuntamiento de Lizoain-Arriasgoiti',
    'Ayuntamiento de Urroz-Villa',
    'Ayuntamiento de Izagaondoa',
    'Concejo de Monreal',
    'Concejo de Elo',
    'Monreal del Campo',
    'Monreal / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMonrealSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Monreal maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMonrealSearch(cardAdmin())[0];
  const call=parseMonrealDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'monreal');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Monreal / Elo');
  assert.equal(call.location,'Monreal / Elo');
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
    ['https://www.izaga.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMonrealDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMonrealDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.equal(parseMonrealDetail(detailStructured('MONREALGO UDALA'),listing,now).organization,'Ayuntamiento de Monreal / Elo');
  assert.equal(parseMonrealDetail(detailStructured('ELOKO UDALA'),listing,now).organization,'Ayuntamiento de Monreal / Elo');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Monreal',
    'Ayuntamiento de Unciti',
    'Ayuntamiento de Ibargoiti',
    'Ayuntamiento de Monreal de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMonrealDetail(detailStructured(offerer),listing,now),offerer);
});

test('Monreal keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMonrealSearch(cardLegacy())[0];
  const mismatched=parseMonrealDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Monreal'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal');
  assert.equal(mismatched.organization,'Ayuntamiento de Monreal / Elo');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMonrealDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseMonrealDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMonrealSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE MONREAL (Monreal - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMonrealDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMonrealDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Monreal',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMonrealCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMonrealCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Monreal rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMonreal(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Monreal accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MONREAL_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMonreal(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MONREAL_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MONREAL_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMonreal(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
