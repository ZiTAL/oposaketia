import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OIZ_IVAP_SEARCH,
  OITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OIZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OITZ_IVAP_SEARCH,
  OIZKO_UDALA_IVAP_SEARCH,
  OITZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_OIZ_IVAP_SEARCH,
  UDALA_DE_OITZ_IVAP_SEARCH,
  OIZ_OITZ_IVAP_SEARCH,
  OIZ_OITZ_UNSPACED_IVAP_SEARCH,
  OITZ_OIZ_IVAP_SEARCH,
  OITZ_OIZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OIZ_OITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OIZ_OITZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OITZ_OIZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OITZ_OIZ_UNSPACED_IVAP_SEARCH,
  OIZ_IVAP_SEARCHES,
  parseOizSearch,
  parseOizDetail,
  dedupeOizCalls,
  scrapeOiz,
} from '../scripts/scrapers/oiz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-oiz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oiz_peon/es_def/adjuntos/Temario_Oiz.pdf';
const municipalBasesHttp='http://www.oitz.org/wp-content/uploads/sites/34/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE OIZ')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Oiz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz Ofertante: Ayuntamiento de Oiz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE OIZ')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oiz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const rejectedOfferers=[
  'Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien',
  'Agrupación de Ayuntamientos de Donamaria, Oitz, Urrotz y Labaien',
  'Ayuntamiento de Urroz',
  'Ayuntamiento de Urrotz',
  'Ayuntamiento de Donamaria',
  'Ayuntamiento de Beintza-Labaien',
  'Mancomunidad de Malerreka',
  'Concejo de Oiz',
  'Ayuntamiento de Oiz de Otro',
  'Oiz / Otro',
  'Oitz de Otro',
  'Ayuntamiento de Otro',
];

test('Oiz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'OIZ','OITZ',
    'AYUNTAMIENTO%20DE%20OIZ','AYUNTAMIENTO%20DE%20OITZ',
    'OIZKO%20UDALA','OITZKO%20UDALA',
    'UDALA%20DE%20OIZ','UDALA%20DE%20OITZ',
    'OIZ%20%2F%20OITZ','OIZ%2FOITZ',
    'OITZ%20%2F%20OIZ','OITZ%2FOIZ',
    'AYUNTAMIENTO%20DE%20OIZ%20%2F%20OITZ','AYUNTAMIENTO%20DE%20OIZ%2FOITZ',
    'AYUNTAMIENTO%20DE%20OITZ%20%2F%20OIZ','AYUNTAMIENTO%20DE%20OITZ%2FOIZ',
  ];
  const urls=[
    OIZ_IVAP_SEARCH,OITZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OIZ_IVAP_SEARCH,AYUNTAMIENTO_DE_OITZ_IVAP_SEARCH,
    OIZKO_UDALA_IVAP_SEARCH,OITZKO_UDALA_IVAP_SEARCH,
    UDALA_DE_OIZ_IVAP_SEARCH,UDALA_DE_OITZ_IVAP_SEARCH,
    OIZ_OITZ_IVAP_SEARCH,OIZ_OITZ_UNSPACED_IVAP_SEARCH,
    OITZ_OIZ_IVAP_SEARCH,OITZ_OIZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OIZ_OITZ_IVAP_SEARCH,AYUNTAMIENTO_DE_OIZ_OITZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OITZ_OIZ_IVAP_SEARCH,AYUNTAMIENTO_DE_OITZ_OIZ_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(OIZ_IVAP_SEARCHES.length,16);
  assert.deepEqual([...OIZ_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('oiz'));
  const source=sources.find(item=>item.id==='oiz');
  assert.equal(source?.url,OIZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien/);
  assert.match(source?.coverage??'',/OIZKO UDALA/);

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
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalHomepageSha256?:string;municipalEmploymentListingNote?:string;
      municipalHistoricalCalls?:{year:number;title:string;sourcePageUrl?:string;sourcePageSha256?:string;documentUrl?:string;documentSha256?:string;note:string}[];
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-187');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oiz'));
  assert.equal(entry?.officialEmploymentUrl,OIZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2013ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,OIZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,OIZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['oiz']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/official-notice-board-robots-excluded-municipal-site-unavailable/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Oizko\/Oitzko Udala/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien/);
  assert.match(review?.note??'',/not municipal staff selection calls/);
  assert.match(review?.note??'',/BON 2022\/27\/48/);
  assert.match(review?.note??'',/L2201087/);
  assert.match(review?.note??'',/BON 2026\/190\/39/);
  assert.match(review?.note??'',/L2612180/);
  assert.match(review?.note??'',/0 historical notices for organizer OIZ/);
  assert.match(review?.note??'',/5 for organizer OITZ/);
  assert.match(review?.note??'',/http:\/\/www\.oitz\.eus\//);
  assert.match(review?.note??'',/Resolución 3\/2023/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,OIZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1d7b6ec373d268d7d2eb96fc945cdcde6b1bb441ded2ec8cc98cdbecde39ebe0');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OIZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'8c0d33f0b29b1e27959219e6fd1d36247e8f4a0550cf910b8f3b45feee2dfe79');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'OIZ','OITZ','AYUNTAMIENTO DE OIZ','AYUNTAMIENTO DE OITZ',
    'OIZKO UDALA','OITZKO UDALA','UDALA DE OIZ','UDALA DE OITZ',
    'OIZ / OITZ','OIZ/OITZ','OITZ / OIZ','OITZ/OIZ',
    'AYUNTAMIENTO DE OIZ / OITZ','AYUNTAMIENTO DE OIZ/OITZ',
    'AYUNTAMIENTO DE OITZ / OIZ','AYUNTAMIENTO DE OITZ/OIZ',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'1d7b6ec373d268d7d2eb96fc945cdcde6b1bb441ded2ec8cc98cdbecde39ebe0');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'08067fd57b616be28fc4d09f3232047284d5d60feeb756efe1920287cbb3c240');
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,AYUNTAMIENTO_DE_OITZ_OIZ_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchSha256,'79a67503b569d4091b43cc06f35aaf65e3cfd87e8e2110db7bbab3b9d58d4ede');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2013);
  assert.equal(historical[0]?.title,'Vacantes de Juez de Paz titular y Juez de Paz sustituto.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacantes-de-juez-de-paz-titular-y-juez-de-paz-sustituto/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'e2fc88ff64d728b3e7f98227871a2b850405120db6089db78916c69b78d207fd');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2013_oitz_juez/es_def/data/es_r01dpd1410c760b751bf7f0133fcbf0c4bf445990');
  assert.equal(historical[0]?.dataSha256,'1e2eb88c364a582bea51f58e855c4a4cd6ab23f9a60781ded783dc0591ebbcd6');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/175/16');
  assert.equal(historical[0]?.bulletinSha256,'e317dbc54e8ede5425b422849348a259adc40e12f090ab46f58de5d326eb3869');
  assert.equal(historical[0]?.noticeCode,'L1312312');
  assert.equal(historical[1]?.year,2017);
  assert.equal(historical[1]?.title,'Juez de Paz titular y Juez de Paz sustituto en Oiz');
  assert.equal(historical[1]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-juez-de-paz-sustituto-en-oiz/webivap00-a2enpleg/es/');
  assert.equal(historical[1]?.detailSha256,'b4d60d8ea2f1f909f000a6b1a2c15d685bfe2c7bdc497d751c812d5e5b63b95e');
  assert.equal(historical[1]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/oiz_juez_paz/es_def/data/es_r01dtpd1606db0d9954bbdf16664103d224de6f509');
  assert.equal(historical[1]?.dataSha256,'1afd44282c04e8248f29f987fd35b39380c5798d9ceeaef69e9f713f52f25418');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/241/30');
  assert.equal(historical[1]?.bulletinSha256,'1166ecb1f9ce0f4f268dfff79e2a23d103cce717a14c092bd8d6e3f93e8023b1');
  assert.equal(historical[1]?.noticeCode,'L1713887');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  assert.match(historical[1]?.note??'',/empty qualification/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'5a7af905480415951a8b43c221418d9a2e1cf4226f54ed522fc30d308b6711ad');
  assert.equal(bon?.titleSearchSha256,'3b78bd06dd50d1393a08abaabceef056d41dd8d77b66dad244ca0daddfa205c5');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['OIZ',0],['OITZ',5]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['OIZ',0],['OITZ',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L0916279','L0902590','L0809402','L0803027','L0604208']);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.organizer),['OITZ','OITZ','OITZ','OITZ','OITZ']);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'b255bafa9a05945e3154247995c49ed17f711d1e8a3a808e376bd8db7c7cbbe4');
  assert.match(bon?.note??'',/plantilla orgánica notices/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1870000');
  assert.equal(review?.directorySha256,'43f6f707701b0215a59b852c310ab3f77257b99d656d9655b7e95337839048d1');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.oitz.eus/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-no-dedicated-reusable-employment-listing-general-news-only');
  assert.equal(review?.municipalHomepageSha256,'db831089aed8753234e80923814a9aab124a1f1446eb02fd86ddce698e562fb8');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing/);
  assert.match(review?.municipalEmploymentListingNote??'',/Resolución 3\/2023/);
  assert.equal(review?.municipalHistoricalCalls?.length,2);
  assert.equal(review?.municipalHistoricalCalls?.[0]?.year,2023);
  assert.equal(review?.municipalHistoricalCalls?.[0]?.documentSha256,'5454f1655085ace0f8ffaf72d1a8005c65c74514ff3e4924a27a4f3823727fbd');
  assert.match(review?.municipalHistoricalCalls?.[1]?.note??'',/not verified or inferred/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.oitz.org/');
  assert.equal(review?.electronicOfficeOutcome,'sede-electronica-de-oitz-section-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'029b29216157ed5ec0cc1d70f3192f4f943b7b26f45f75adab9e7ebc2eee32d8');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.oitz.org/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/\/tablondeanuncios/);
});

test('Oiz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOizSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOizSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOizSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'OIZ',
    'OITZ',
    'OIZ / OITZ',
    'OIZ/OITZ',
    'OITZ / OIZ',
    'OITZ/OIZ',
    'AYUNTAMIENTO DE OIZ',
    'AYUNTAMIENTO DE OITZ',
    'AYUNTAMIENTO DE OIZ / OITZ',
    'AYUNTAMIENTO DE OIZ/OITZ',
    'AYUNTAMIENTO DE OITZ / OIZ',
    'AYUNTAMIENTO DE OITZ/OIZ',
    'OIZKO UDALA',
    'OITZKO UDALA',
    'UDALA DE OIZ',
    'UDALA DE OITZ',
    'Ayuntamiento de Oiz',
    'Oiz (Navarra)',
    'Ayuntamiento de Oiz (Navarra)',
    'Oizko Udala',
    'Ayuntamiento de la Villa de Oiz',
  ])
    assert.equal(parseOizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseOizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oiz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOizSearch(cardAdmin())[0];
  const call=parseOizDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oiz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oiz');
  assert.equal(call.location,'Oiz');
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
    ['https://www.oitz.org/wp-content/uploads/sites/34/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOizDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOizDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Oiz, Urroz, Donamaria y Beintza-Labaien',
    'Ayuntamiento de Urroz',
    'Ayuntamiento de Donamaria',
    'Ayuntamiento de Beintza-Labaien',
    'Concejo de Oiz',
    'Oiz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOizDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oiz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOizSearch(cardLegacy())[0];
  const mismatched=parseOizDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oiz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz');
  assert.equal(mismatched.organization,'Ayuntamiento de Oiz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOizDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOizDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOizSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE OIZ (Oiz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOizDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOizDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oiz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOizCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOizCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oiz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOiz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oiz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OIZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOiz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OIZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...OIZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOiz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
