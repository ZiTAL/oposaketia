import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IGUZQUIZA_IVAP_SEARCH,
  IGUZQUIZA_UNACCENTED_IVAP_SEARCH,
  IGUZQUIIZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IGUZQUIZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IGUZQUIZA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DEL_DISTRITO_DE_IGUZQUIZA_IVAP_SEARCH,
  DISTRITO_DE_IGUZQUIZA_IVAP_SEARCH,
  IGUZQUIZAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_IGUZQUIZA_IVAP_SEARCH,
  UDALA_DE_IGUZQUIZA_UNACCENTED_IVAP_SEARCH,
  IGUZQUIZA_IVAP_SEARCHES,
  parseIguzquizaSearch,
  parseIguzquizaDetail,
  dedupeIguzquizaCalls,
  scrapeIguzquiza,
} from '../scripts/scrapers/iguzquiza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-iguzquiza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/145/Anuncio-57/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/iguzquiza_aux_adm/es_def/adjuntos/Temario_Iguzquiza.pdf';
const municipalBasesHttp='http://www.ayuntamientodeiguzquiza.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IGUZQUIZA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Igúzquiza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza Ofertante: Ayuntamiento de Igúzquiza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IGUZQUIZA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Ninguno.')+
  field('Otros requisitos','Permiso de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Igúzquiza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Igúzquiza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IGUZQUIZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IGUZQUIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IG%C3%9AZQUIZA,rrhhEndDate/);
  assert.match(IGUZQUIZA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.IGUZQUIZA,rrhhEndDate/);
  assert.match(IGUZQUIIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IG%C3%9AZQUIIZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IGUZQUIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IG%C3%9AZQUIZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IGUZQUIZA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IGUZQUIZA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DEL_DISTRITO_DE_IGUZQUIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DEL%20DISTRITO%20DE%20IG%C3%9AZQUIZA,rrhhEndDate/);
  assert.match(DISTRITO_DE_IGUZQUIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.DISTRITO%20DE%20IG%C3%9AZQUIZA,rrhhEndDate/);
  assert.match(IGUZQUIZAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IGUZQUIZAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IGUZQUIZA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IG%C3%9AZQUIZA,rrhhEndDate/);
  assert.match(UDALA_DE_IGUZQUIZA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IGUZQUIZA,rrhhEndDate/);
  assert.equal(IGUZQUIZA_IVAP_SEARCHES.length,10);
  assert.ok(recurringSourceIds.includes('iguzquiza'));
  const source=sources.find(item=>item.id==='iguzquiza');
  assert.equal(source?.url,IGUZQUIZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Igúzquiza/);
  assert.match(source?.coverage??'',/Mancomunidad de Montejurra/);
  assert.match(source?.coverage??'',/Ázqueta/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      municipalHistoricalCall?:{year:number;title:string;offerUrl:string;offerSha256:string;basesUrl:string;basesSha256:string;noticeCodes:string[];note:string};
      directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalAyuntamientoUrl?:string;municipalAyuntamientoSha256?:string;
      municipalNewsUrl?:string;municipalNewsSha256?:string;
      municipalGeneralServicesUrl?:string;municipalGeneralServicesSha256?:string;
      municipalWpApiOutcome?:string;municipalSitemapNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices?:{url:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-125');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('iguzquiza'));
  assert.equal(entry?.officialEmploymentUrl,IGUZQUIZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IGUZQUIZA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IGUZQUIZA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['iguzquiza']);
  assert.match(review?.priorReview??'',/2026-12-21T04:02:27Z/);
  assert.match(review?.priorReview??'',/historical-call-evidenced-direct-coverage-pending/);
  assert.match(review?.priorReview??'',/tablondeanuncios|board/);
  assert.match(review?.note??'',/ten exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Igúzquiza/);
  assert.match(review?.note??'',/L2216414/);
  assert.match(review?.note??'',/L2503650/);
  assert.match(review?.note??'',/redirect loop/i);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IGUZQUIZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'8e9840c9fc2ae15f03828c1c41a91646076cb77f3773859a4b6bd7f2f5cf317d');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IG%C3%9AZQUIZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'855e9fbcc88833640973ece78f0d9b32e84c2a6118482dddb190040b334cf1e1');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,10);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IGÚZQUIZA','IGUZQUIZA','IGÚZQUIIZA','AYUNTAMIENTO DE IGÚZQUIZA','AYUNTAMIENTO DE IGUZQUIZA',
    'AYUNTAMIENTO DEL DISTRITO DE IGÚZQUIZA','DISTRITO DE IGÚZQUIZA','IGUZQUIZAKO UDALA',
    'UDALA DE IGÚZQUIZA','UDALA DE IGUZQUIZA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'7046ad0ce932c0dfc67a145ba1d705642567b6fc9c117d5b83a944ab6fde1945');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'3fb1031e611f00d1bcd0fde482fc86e9e6cc8c218d5456e4fb88b37df20cee1e');
  assert.equal(review?.ivapSearchVariants?.[9]?.allTimeSearchSha256,'e86ae9e79be965814a09f2f1eb5cc871aef356aafdde4503360cbd1ab2db0839');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz en Igúzquiza.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-iguzquiza/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'7695784dc5bad338b78a146d786669466c78a360d38db2a9b0e671d0c0ca029f');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_iguzkiza_juezpaz/es_def/data/es_r01dpd0146847f19fa1616d2af6381c7fda394eff');
  assert.equal(historical[0]?.dataSha256,'56e0fafba70b33c5243ac292fa3d8f96e120fc96daf82fe80e5d06bc585a5360');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/112/27');
  assert.equal(historical[0]?.bulletinSha256,'0e861ef610a0564533685870924ed5238c5c098d5608e42cfaac439079993bb0');
  assert.equal(historical[0]?.startDate,'2014-06-10');
  assert.equal(historical[0]?.endDate,'2014-06-25');
  assert.match(historical[0]?.note??'',/L1408016/);
  assert.equal(historical[1]?.year,2015);
  assert.equal(historical[1]?.title,'Vacante de Juez de Paz en Igúzquiza.');
  assert.equal(historical[1]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-en-iguzquiza/webivap00-a2enpleg/es/');
  assert.equal(historical[1]?.detailSha256,'c339b0eb2e1d11eaadeff9eedb81aba63af137d5aa6fe030faa7012122893f17');
  assert.equal(historical[1]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/iguzkiza_juez/es_def/data/es_r01dtpd14ef34eacc2190a6d483c97888603ed57cd');
  assert.equal(historical[1]?.dataSha256,'c8548afd9842b2ec2acf15c999c74c5f6d898a7dd6605e90ef3e3de88698bfec');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/145/57');
  assert.equal(historical[1]?.bulletinSha256,'aa2c22538b66551aa1289e387ceae1ebd2d3ca8e35de410e36b1f00eeecf8e59');
  assert.equal(historical[1]?.startDate,'2015-07-29');
  assert.equal(historical[1]?.endDate,'2015-08-14');
  assert.match(historical[1]?.note??'',/L1510366/);
  assert.match(historical[1]?.note??'',/IGÚZQUIIZA/);
  const municipalCall=review?.municipalHistoricalCall;
  assert.equal(municipalCall?.year,2022);
  assert.equal(municipalCall?.offerUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/100/35');
  assert.equal(municipalCall?.offerSha256,'935b21c01333aa00bf02c5c4d54b3871a0f91369dbd9f4c3d473a7931651dc02');
  assert.equal(municipalCall?.basesUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/253/41');
  assert.equal(municipalCall?.basesSha256,'bd4426836e63655fb020676bdc65915afc9e7c11fcd6f0a4b02aa7bff516e5ea');
  assert.deepEqual(municipalCall?.noticeCodes,['L2207299','L2216414']);
  assert.match(municipalCall?.note??'',/Auxiliar Administrativo/i);
  assert.match(municipalCall?.note??'',/15 d[ií]as naturales/i);
  assert.match(municipalCall?.note??'',/Graduado Escolar/i);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2211');
  assert.equal(review?.directorySha256,'13f384ad5a2944c69e5283f152b32b953bbc5d557fffe2828c67f448d7dd5288');
  assert.equal(review?.municipalHomepageUrl,'https://ayuntamientodeiguzquiza.es/');
  assert.equal(review?.municipalHomepageSha256,'83993b98e67040b8cd521b27b3316b5f39bdbe031254661fc419eda1e52f611c');
  assert.equal(review?.municipalRobotsUrl,'https://ayuntamientodeiguzquiza.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'188d5cf9b84b6a87f233666ef8f1596a2c41d410bd6054f2f060afafa71bd4c9');
  assert.equal(review?.municipalSitemapUrl,'https://ayuntamientodeiguzquiza.es/sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'1e9aff456cb2682e64614a0c2f068fee48903a3f578b899ee7abfedd5e0f4f51');
  assert.equal(review?.municipalAyuntamientoUrl,'https://ayuntamientodeiguzquiza.es/es/ayuntamiento');
  assert.equal(review?.municipalAyuntamientoSha256,'cfb9cdfc5931d17f8c6d59c2da5e550fe7e2f30b76c991310258fc161031b069');
  assert.equal(review?.municipalNewsUrl,'https://ayuntamientodeiguzquiza.es/es/actualidad/novedades-y-noticias');
  assert.equal(review?.municipalNewsSha256,'7b0d15c7cb8523873af8ecb3f1e714ac9dd609a9b49556b635a9b37c3975b140');
  assert.equal(review?.municipalGeneralServicesUrl,'https://ayuntamientodeiguzquiza.es/es/servicios/servicios-generales.html');
  assert.equal(review?.municipalGeneralServicesSha256,'ee8ed0498d0036ec4211fd219659a8bdc5047762ed94381333128d089686966a');
  assert.equal(review?.municipalWpApiOutcome,'html-404-error-page-not-wordpress');
  assert.match(review?.municipalSitemapNote??'',/no employment listing/i);
  assert.equal(review?.electronicOfficeUrl,'https://ayuntamientodeiguzquiza.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop-info.0-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://ayuntamientodeiguzquiza.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,14);
  assert.equal(bonSearch?.municipalTitleResults,1);
  assert.equal(bonSearch?.municipalOrganoNotices?.length,14);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L2503650','L2502576','L2501404','L2500559','L2500401','L2500058','L2500059',
    'L2216414','L2207299','L0813435','L0803887','L0705806','L0605821','L0504582',
  ]);
  assert.equal(bonSearch?.municipalOrganoNotices?.[7]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/253/41');
  assert.equal(bonSearch?.municipalOrganoNotices?.[8]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/100/35');
  assert.equal(bonSearch?.municipalTitleNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/72/7');
});

test('Igúzquiza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIguzquizaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIguzquizaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIguzquizaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIguzquizaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IGÚZQUIZA',
    'IGUZQUIZA',
    'IGÚZQUIIZA',
    'AYUNTAMIENTO DE IGÚZQUIZA',
    'AYUNTAMIENTO DE IGUZQUIZA',
    'AYUNTAMIENTO DEL DISTRITO DE IGÚZQUIZA',
    'DISTRITO DE IGÚZQUIZA',
    'IGUZQUIZAKO UDALA',
    'UDALA DE IGÚZQUIZA',
    'UDALA DE IGUZQUIZA',
    'Ayuntamiento de Igúzquiza',
    'Igúzquiza (Navarra)',
    'Ayuntamiento de Igúzquiza (Navarra)',
    'Iguzquizako Udala',
  ])
    assert.equal(parseIguzquizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Igúzquiza',
    'Concejo de Ázqueta',
    'Labeaga',
    'Urbiola',
    'Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín',
    'Barbarin',
    'Luquin',
    'Villamayor de Monjardín',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales de Base de Allo, Arellano, Arróniz, Dicastillo y Lerín',
    'Ayuntamiento de Allo',
    'Ayuntamiento de Estella-Lizarra',
    'Ayuntamiento de Igúzquiza de Otro',
    'Igúzquiza del Campo',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIguzquizaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Igúzquiza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIguzquizaSearch(cardAdmin())[0];
  const call=parseIguzquizaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'iguzquiza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Igúzquiza');
  assert.equal(call.location,'Igúzquiza');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Permiso de conducir clase B/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/145/Anuncio-57/','bases'],
    ['https://www.ayuntamientodeiguzquiza.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIguzquizaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIguzquizaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Igúzquiza','Concejo de Ázqueta','Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín','Mancomunidad de Montejurra','Ayuntamiento de Luquin','Ayuntamiento de Igúzquiza de Otro','Ayuntamiento de Otro','Mancomunidad de Servicios Sociales de Base de Allo, Arellano, Arróniz, Dicastillo y Lerín'])
    assert.throws(()=>parseIguzquizaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Igúzquiza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIguzquizaSearch(cardLegacy())[0];
  const mismatched=parseIguzquizaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Igúzquiza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza');
  assert.equal(mismatched.organization,'Ayuntamiento de Igúzquiza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIguzquizaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIguzquizaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIguzquizaSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE IGÚZQUIZA (Igúzquiza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIguzquizaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIguzquizaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Igúzquiza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIguzquizaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIguzquizaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Igúzquiza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIguzquiza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Igúzquiza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IGUZQUIZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIguzquiza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IGUZQUIZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...IGUZQUIZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as const),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIguzquiza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
