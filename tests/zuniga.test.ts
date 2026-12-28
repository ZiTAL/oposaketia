import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ZUNIGA_IVAP_SEARCH,
  ZUNIGA_SIN_ACENTO_IVAP_SEARCH,
  ZUNIGA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_UNACCENTED_IVAP_SEARCH,
  ZUNIGA_ZUNIGA_IVAP_SEARCH,
  ZUNIGA_ZUNIGA_UNSPACED_IVAP_SEARCH,
  ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,
  ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_ZUNIGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_ZUNIGA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_UNSPACED_IVAP_SEARCH,
  ZUNIGAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ZUNIGA_IVAP_SEARCH,
  ZUNIGA_IVAP_SEARCHES,
  parseZunigaSearch,
  parseZunigaDetail,
  dedupeZunigaCalls,
  scrapeZuniga,
} from '../scripts/scrapers/zuniga';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-zuniga/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/216/Anuncio-50/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zuniga_aux_adm/es_def/adjuntos/Temario_Zuniga.pdf';
const municipalBasesHttp='http://sedeelectronica.zuniga.es/media/2027/01/bases.pdf#page=2';
const municipalBasesHttp2='http://www.zuniga.es/wp-content/uploads/sites/77/2026/03/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ZUÑIGA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Zúñiga - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga Ofertante: Ayuntamiento de Zúñiga (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ZUÑIGA')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${municipalBasesHttp2}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Zúñiga'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Zúñiga IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  const urls=[
    ZUNIGA_IVAP_SEARCH,ZUNIGA_SIN_ACENTO_IVAP_SEARCH,ZUNIGA_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZUNIGA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,AYUNTAMIENTO_DE_ZUNIGA_UNACCENTED_IVAP_SEARCH,
    ZUNIGA_ZUNIGA_IVAP_SEARCH,ZUNIGA_ZUNIGA_UNSPACED_IVAP_SEARCH,
    ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZUNIGA_ZUNIGA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZUNIGA_ZUNIGA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_IVAP_SEARCH,AYUNTAMIENTO_DE_ZUNIGA_SIN_ACENTO_ZUNIGA_SIN_ACENTO_UNSPACED_IVAP_SEARCH,
    ZUNIGAKO_UDALA_IVAP_SEARCH,UDALA_DE_ZUNIGA_IVAP_SEARCH,
  ];
  const labels=[
    'Z%C3%9A%C3%91IGA','ZU%C3%91IGA','ZUNIGA',
    'AYUNTAMIENTO%20DE%20Z%C3%9A%C3%91IGA','AYUNTAMIENTO%20DE%20ZU%C3%91IGA','AYUNTAMIENTO%20DE%20ZUNIGA',
    'Z%C3%9A%C3%91IGA%20%2F%20Z%C3%9A%C3%91IGA','Z%C3%9A%C3%91IGA%2FZ%C3%9A%C3%91IGA',
    'ZU%C3%91IGA%20%2F%20ZU%C3%91IGA','ZU%C3%91IGA%2FZU%C3%91IGA',
    'AYUNTAMIENTO%20DE%20Z%C3%9A%C3%91IGA%20%2F%20Z%C3%9A%C3%91IGA','AYUNTAMIENTO%20DE%20Z%C3%9A%C3%91IGA%2FZ%C3%9A%C3%91IGA',
    'AYUNTAMIENTO%20DE%20ZU%C3%91IGA%20%2F%20ZU%C3%91IGA','AYUNTAMIENTO%20DE%20ZU%C3%91IGA%2FZU%C3%91IGA',
    'ZU%C3%91IGAKO%20UDALA','UDALA%20DE%20ZU%C3%91IGA',
  ];
  assert.equal(ZUNIGA_IVAP_SEARCHES.length,16);
  assert.deepEqual([...ZUNIGA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.equal(new URL(url).hostname,'www.ivap.euskadi.eus');
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('zuniga'));
  const source=sources.find(item=>item.id==='zuniga');
  assert.equal(source?.url,ZUNIGA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publiko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga/);
  assert.match(source?.coverage??'',/Nazar, Mirafuentes, Otiñano/);
  assert.match(source?.coverage??'',/ZUÑIGAKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;sponsor?:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl?:string;bulletinSha256?:string;noticeCode?:string;publishedAt?:string;postUrl?:string;postSha256?:string;documentUrl?:string;documentSha256?:string;documentDate?:string;deadline?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organizerAyuntamientoResults?:number;organizerUdalaResults?:number;organizerZunigaSinAcentoResults?:number;organizerZunigaPlainResults?:number;organizerAyuntamientoSinAcentoResults?:number;titleZunigaSinAcentoResults?:number;organoSearchSha256?:string;organoZunigaSinAcentoSearchSha256?:string;organoZunigaPlainSearchSha256?:string;organizerAyuntamientoSearchSha256?:string;organizerAyuntamientoSinAcentoSearchSha256?:string;organizerUdalaSearchSha256?:string;titleSearchSha256?:string;titleZunigaSinAcentoSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];ungatedOrganizerResults?:number;ungatedOrganizerSearchSha256?:string;ungatedOrganizerSinAcentoResults?:number;ungatedOrganizerSinAcentoSearchSha256?:string;ungatedTitleResults?:number;ungatedTitleSearchSha256?:string;ungatedTitleSinAcentoResults?:number;ungatedTitleSinAcentoSearchSha256?:string;relatedNotices?:{url:string;sha256:string;noticeCode?:string;publishedAt?:string;title?:string;note:string}[];note:string};
      registrationCsvUrl?:string;registrationCsvSha256?:string;idecalUrl?:string;idecalSha256?:string;
      municipalWebsiteUrl?:string;municipalWebsiteSha256?:string;municipalHttpsOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;
      municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalCategorySitemapUrl?:string;municipalCategorySitemapSha256?:string;
      municipalSearchUrl?:string;municipalSearchSha256?:string;municipalSearchOposicionesUrl?:string;municipalSearchOposicionesSha256?:string;municipalSearchLanpostuUrl?:string;municipalSearchLanpostuSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      bonRobotsUrl?:string;bonRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-265');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['navarra','lanbide','zuniga']);
  assert.equal(entry?.officialEmploymentUrl,ZUNIGA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014\/216\/50/);
  assert.match(entry?.note??'',/2026ko martxoaren 25eko bando ofizialak/);
  assert.match(entry?.note??'',/2026ko apirilaren 1a baino lehen/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ZUNIGA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ZUNIGA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['zuniga']);
  assert.match(review?.priorReview??'',/2026-12-04T01:04:58Z/);
  assert.match(review?.priorReview??'',/official-site-inaccessible-and-notice-board-robots-disallowed/);
  assert.match(review?.priorReview??'',/2026-12-21T14:04:59Z/);
  assert.match(review?.priorReview??'',/historical-call-verified-no-dedicated-employment-listing/);
  assert.match(review?.priorReview??'',/signed 8 March 2022 bando/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga/);
  assert.match(review?.note??'',/BON 2014\/216\/50/);
  assert.match(review?.note??'',/L1414558/);
  assert.match(review?.note??'',/BON 2026\/54\/70/);
  assert.match(review?.note??'',/BON 2026\/105\/48/);
  assert.match(review?.note??'',/CONTRATACIÓN DESEMPLEADO/);
  assert.match(review?.note??'',/1 April 2026/);
  assert.match(review?.note??'',/bando-contratacion-2023\.pdf returned HTTP 404/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ZUNIGA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'44e07e2651028802dbddcd996d668c48ca47da1307fd5303be982aca7fe1f9d8');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.Z%C3%9A%C3%91IGA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a9787d0ff2bd51a858459900836e77e2fbd892d4e127f5f43b97a6ded03c7192');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ZÚÑIGA','ZUÑIGA','ZUNIGA','AYUNTAMIENTO DE ZÚÑIGA','AYUNTAMIENTO DE ZUÑIGA','AYUNTAMIENTO DE ZUNIGA',
    'ZÚÑIGA / ZÚÑIGA','ZÚÑIGA/ZÚÑIGA','ZUÑIGA / ZUÑIGA','ZUÑIGA/ZUÑIGA',
    'AYUNTAMIENTO DE ZÚÑIGA / ZÚÑIGA','AYUNTAMIENTO DE ZÚÑIGA/ZÚÑIGA',
    'AYUNTAMIENTO DE ZUÑIGA / ZUÑIGA','AYUNTAMIENTO DE ZUÑIGA/ZUÑIGA','ZUÑIGAKO UDALA','UDALA DE ZUÑIGA',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchUrl,ZUNIGA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'833316c6dde053c49aa259bbdfb9e39d78744055200737c157452f04ae9ad30d');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'c065a447c22eb24eface7c814ed69b25f74b84539d0e33bb16c4b34d3b25ecec');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'4ad1f3c77864c64b7bf2fa5c67c9d471dd6ac605d5efb03350a599fb9cb9bdc6');
  assert.equal(review?.ivapSearchVariants?.[6]?.allTimeSearchSha256,'0d9abbe6b75bfcaa95460a42fe3271ee545ca58c8434f2ec38c2a227fb590a6e');
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'0f6daee7c2a1147e811fc12309412a3f50a1145744454b6fefb68b3597bacac2');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,ZUNIGAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[14]?.allTimeSearchSha256,'fa44de8158b8cf824d398e73742024c69bf650ff895908f36916dce621ec9c2f');
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,UDALA_DE_ZUNIGA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchSha256,'438a5265c63fb8ba9292af03aa0ef807297380f9a3a9d98461a4c8ca8dcde66d');

  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,3);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Elección de Juez de Paz titular y sustituto en Zuñiga.');
  assert.equal(historical[0]?.sponsor,'AYUNTAMIENTO DE ZUÑIGA');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-zuniga/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'0c83d95c126e1cae6b2294722f22b50af57cf3786fb2a9a18bb5edbd1181e614');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_zuniga_jdepaz/es_def/data/es_r01d0pd014979b0329c4133572c65bebbb5c84442d');
  assert.equal(historical[0]?.dataSha256,'99580babd789bb28c1ae6755d6221bc6b92c0731f09e2e0b96cc9edf69048941');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/216/50');
  assert.equal(historical[0]?.bulletinSha256,'5fdd0eb1f5a8be0a1abb09955c3ef66349ab306277bd81ae7e23cdee53c4afb6');
  assert.equal(historical[0]?.noticeCode,'L1414558');
  assert.equal(historical[0]?.publishedAt,'2014-11-04');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/José Manuel González Ruiz de Zuazo/);
  assert.equal(historical[1]?.year,2022);
  assert.equal(historical[1]?.postUrl,'http://www.zuniga.es/contratacion-desempleados/');
  assert.equal(historical[1]?.postSha256,'6a925e14f45668dd382c5ec1076db934f36798fb6c7e93ee41b2211b913b7273');
  assert.equal(historical[1]?.documentUrl,'http://www.zuniga.es/wp-content/uploads/sites/77/2022/03/bando-zuniga-2022.pdf');
  assert.equal(historical[1]?.documentSha256,'3511a075ae1519eceb3dfa2c79bc351b3377697b3bd9b0f50777a75e54b44d98');
  assert.equal(historical[2]?.year,2026);
  assert.equal(historical[2]?.title,'CONTRATACIÓN DESEMPLEADO');
  assert.equal(historical[2]?.postUrl,'http://www.zuniga.es/contratacion-desempleado/');
  assert.equal(historical[2]?.postSha256,'4ade77608a8dc218f3dcfc8bad6845b08aa3abcd74a1e79bc908350573c54d38');
  assert.equal(historical[2]?.documentUrl,'http://www.zuniga.es/wp-content/uploads/sites/77/2026/03/bando-desempleados_page-0001.jpg');
  assert.equal(historical[2]?.documentSha256,'bdd904365cac4b0bcd11771e0791177f765db105738f320bff019cb8be17d494');
  assert.equal(historical[2]?.documentDate,'2026-03-25');
  assert.equal(historical[2]?.deadline,'2026-04-01');
  assert.match(historical[2]?.note??'',/one unemployed person for six months half-time/);
  assert.match(historical[2]?.note??'',/1 April 2026/);
  assert.match(historical[2]?.note??'',/no selection bases, syllabus/);

  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organizerZunigaSinAcentoResults,5);
  assert.equal(bon?.organizerZunigaPlainResults,5);
  assert.equal(bon?.organizerAyuntamientoResults,1);
  assert.equal(bon?.organizerAyuntamientoSinAcentoResults,1);
  assert.equal(bon?.organizerUdalaResults,0);
  assert.equal(bon?.titleZunigaSinAcentoResults,0);
  assert.equal(bon?.organoSearchSha256,'512eb3ab30497ccf63c9dd2c2762daba0b63f9aaadb70a2f9f7dd580eb5f4a10');
  assert.equal(bon?.organoZunigaSinAcentoSearchSha256,'0f5b6edeff02d49bd46d04294cd9fd2fdd866316e289fda8a84a8c09aa2cb983');
  assert.equal(bon?.organoZunigaPlainSearchSha256,'10cf7ce9a1c171872ec65e65f3c078bcebc82caa620f5fb9c073800ab865ed2c');
  assert.equal(bon?.organizerAyuntamientoSearchSha256,'39a6411f5f360649458c4bcd1b802eccf08a37b243882fad1984ed3cf553bc22');
  assert.equal(bon?.organizerAyuntamientoSinAcentoSearchSha256,'4743fc9e1055156b302a35374979396212f196c1b29a9d0c80fd7d00ce9a13e4');
  assert.equal(bon?.organizerUdalaSearchSha256,'59063018e940552e985fbc34ddad5ca84650fc4a34a263dd232c1ed594a3bce0');
  assert.equal(bon?.titleSearchSha256,'9a9ed60fbdb81fa7bbb8b62ab72d35e63a664a41f84526f552a1835b02ce55e0');
  assert.equal(bon?.titleZunigaSinAcentoSearchSha256,'845e1fc657c91599f6540a7fc76fac42142ba0804db245953be3918b8f71d342');
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L0813754','L0804130','L0719117','L0715642','L0505039']);
  assert.equal(bon?.municipalOrganoNotices[4]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2005/48/64');
  assert.equal(bon?.municipalOrganoNotices[4]?.sha256,'26b9f88069880f86ab07247ce8d358aead487e8fea38eea27f29074ab683f8a3');
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/Agrupación de Ayuntamientos de Valle de Lana/);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.equal(bon?.ungatedOrganizerResults,200);
  assert.equal(bon?.ungatedOrganizerSearchSha256,'1a83a59aaef97091d40e50e48e601e98f0c43db1fc6a4e4cc26ee33f745b71cf');
  assert.equal(bon?.ungatedOrganizerSinAcentoResults,200);
  assert.equal(bon?.ungatedOrganizerSinAcentoSearchSha256,'80f2aea11685688ee785fed470ae3f0c7651b8d437973326f503a0812e762611');
  assert.equal(bon?.ungatedTitleResults,82);
  assert.equal(bon?.ungatedTitleSearchSha256,'b2593c693272d04c2844ef0c1d2cacef05246dfab26e458d664912e163bb1879');
  assert.equal(bon?.ungatedTitleSinAcentoResults,82);
  assert.equal(bon?.ungatedTitleSinAcentoSearchSha256,'65a836de65eb052a3e7057855e5f3ac6393c379c9843a5aca857b3fc426c2c2e');
  assert.equal(bon?.relatedNotices?.length,3);
  assert.deepEqual(bon?.relatedNotices?.map(row=>row.noticeCode),['L1414558','L2603536','L2607209']);
  assert.equal(bon?.relatedNotices?.[0]?.sha256,'5fdd0eb1f5a8be0a1abb09955c3ef66349ab306277bd81ae7e23cdee53c4afb6');
  assert.equal(bon?.relatedNotices?.[1]?.sha256,'5646f73abba43ab8844902165a0cec811dd067807c871652d31473c54e847d91');
  assert.equal(bon?.relatedNotices?.[2]?.sha256,'cb98cfca75e405a46b4dc671d5a3308c1ff1b08cb92afcac610296338742e73c');
  assert.match(bon?.note??'',/No current or open municipal staff selection call was found/);

  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.idecalUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2650000');
  assert.equal(review?.idecalSha256,'bafcd478a8a44b84895766a948952ef1271f747c0e9068193755b09e5fc2b61f');
  assert.equal(review?.municipalWebsiteUrl,'http://www.zuniga.es/');
  assert.equal(review?.municipalWebsiteSha256,'29c5d84fbddefe1c4b6dd8951dcdd6b1223182f4ed13e660397ae577ec790e62');
  assert.equal(review?.municipalHttpsOutcome,'connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.zuniga.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'2ef630ba4b2bd8c0179680aca41883759be17001bc18fc1fa199c0034bf001a9');
  assert.equal(review?.municipalRobotsOutcome,'http-200-empty-disallow');
  assert.equal(review?.municipalSitemapIndexSha256,'bcfc95d8bebc083e9539b3848a9f4238f83e99923e3214dd64cb56833f379df4');
  assert.equal(review?.municipalPostSitemapSha256,'53c26d57c3d00b81f0d0e55ee7a44dc0a6156ad3588c526af0aaf1b28f7a230f');
  assert.equal(review?.municipalPageSitemapSha256,'ee24dbc69aaa3efc2f2af2d9f8b3285f0861f3de19cbc8ccfbd4251dcb39ff3a');
  assert.equal(review?.municipalCategorySitemapSha256,'b7d5ba175511a88fee55f212131286c844ba4021ea61ac388969d56110670534');
  assert.equal(review?.municipalSearchUrl,'http://www.zuniga.es/?s=empleo');
  assert.equal(review?.municipalSearchSha256,'34887cf4d95ba1d49b7dadc8502432a331b4ff6f475df3fec816c45e132460c2');
  assert.equal(review?.municipalSearchOposicionesSha256,'bf7144e161b9cb026068c59aa4a5e9fcbc61e72c9788d90ed550cbeddca8cad8');
  assert.equal(review?.municipalSearchLanpostuSha256,'14271c85e7a8d7cb90dabc20eff5d5783abe89295ec06c0a8abdb9ae972df071');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated reusable employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.zuniga.es/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'http-200');
  assert.equal(review?.electronicOfficeSha256,'8e38ee94472625bee9639f1719d5c87696e8f82390ff24578d30f4c27dc77c35');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.zuniga.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
  assert.equal(review?.bonRobotsUrl,'https://bon.navarra.es/robots.txt');
  assert.equal(review?.bonRobotsSha256,'8f821823a8aadfa6386e6bf444f5e3c546b4133385db70db4c93ff0364340a32');
});

test('Zúñiga accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseZunigaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseZunigaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseZunigaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseZunigaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ZÚÑIGA','ZUÑIGA','ZUNIGA','AYUNTAMIENTO DE ZÚÑIGA','AYUNTAMIENTO DE ZUÑIGA','AYUNTAMIENTO DE ZUNIGA',
    'ZÚÑIGA / ZÚÑIGA','AYUNTAMIENTO DE ZÚÑIGA / ZÚÑIGA','ZUÑIGA / ZUÑIGA','AYUNTAMIENTO DE ZUÑIGA / ZUÑIGA',
    'Ayuntamiento de Zúñiga','Zuñiga (Navarra)','Ayuntamiento de Zúñiga (Navarra)','Zuñigako Udala','Udala de Zuñiga',
    'Ayuntamiento de la Villa de Zúñiga',
  ])
    assert.equal(parseZunigaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Nazar','Mirafuentes','Otiñano','Mues','Sorlada','Piedramillera','Valle de Lana','Estella',
    'Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga',
    'Agrupación de Ayuntamientos de Nazar y Zúñiga',
    'Mancomunidad de Montejurra','Mancomunidad de Servicios Sociales de Base de Estella',
    'Concejo de Zúñiga','Zúñiga del Campo','Ayuntamiento de Zúñiga de Otro','Zuñiga / Otro','Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseZunigaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Zúñiga maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseZunigaSearch(cardAdmin())[0];
  const call=parseZunigaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'zuniga');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Zúñiga');
  assert.equal(call.location,'Zúñiga');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/216/Anuncio-50/','bases'],
    ['https://sedeelectronica.zuniga.es/media/2027/01/bases.pdf','bases'],
    ['https://www.zuniga.es/wp-content/uploads/sites/77/2026/03/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseZunigaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseZunigaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Concejo de Zúñiga','Agrupación de Ayuntamientos de Valle de Lana, Mues, Sorlada, Piedramillera y Zúñiga',
    'Mancomunidad de Servicios Sociales de Base de Estella','Ayuntamiento de Nazar','Ayuntamiento de Mirafuentes',
    'Ayuntamiento de Zúñiga de Otro','Ayuntamiento de Otro','Zuñiga / Otro',
  ])
    assert.throws(()=>parseZunigaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Zúñiga keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseZunigaSearch(cardLegacy())[0];
  const mismatched=parseZunigaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Zúñiga'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga');
  assert.equal(mismatched.organization,'Ayuntamiento de Zúñiga');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseZunigaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseZunigaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseZunigaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ZUÑIGA (Zúñiga - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseZunigaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseZunigaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Zúñiga',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeZunigaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeZunigaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Zúñiga rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeZuniga(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Zúñiga accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ZUNIGA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeZuniga(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ZUNIGA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ZUNIGA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeZuniga(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
