import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BIDAURRETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDAURRETA_IVAP_SEARCH,
  BIDAURRETAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_BIDAURRETA_IVAP_SEARCH,
  BIDAURRETA_BIDAURRETA_IVAP_SEARCH,
  BIDAURRETA_BIDAURRETA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDAURRETA_BIDAURRETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDAURRETA_BIDAURRETA_UNSPACED_IVAP_SEARCH,
  BIDAURRETA_IVAP_SEARCHES,
  parseBidaurretaSearch,
  parseBidaurretaDetail,
  dedupeBidaurretaCalls,
  scrapeBidaurreta,
} from '../scripts/scrapers/bidaurreta';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-bidaurreta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/bidaurreta_peon/es_def/adjuntos/Temario_Bidaurreta.pdf';
const municipalBasesHttp='http://sedeelectronica.bidaurreta.es/media/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BIDAURRETA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Bidaurreta - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta Ofertante: Ayuntamiento de Bidaurreta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BIDAURRETA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Bidaurreta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Bidaurreta IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BIDAURRETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'BIDAURRETA','AYUNTAMIENTO%20DE%20BIDAURRETA','BIDAURRETAKO%20UDALA','UDALA%20DE%20BIDAURRETA',
    'BIDAURRETA%20%2F%20BIDAURRETA','BIDAURRETA%2FBIDAURRETA',
    'AYUNTAMIENTO%20DE%20BIDAURRETA%20%2F%20BIDAURRETA','AYUNTAMIENTO%20DE%20BIDAURRETA%2FBIDAURRETA',
  ];
  const urls=[
    BIDAURRETA_IVAP_SEARCH,AYUNTAMIENTO_DE_BIDAURRETA_IVAP_SEARCH,BIDAURRETAKO_UDALA_IVAP_SEARCH,UDALA_DE_BIDAURRETA_IVAP_SEARCH,
    BIDAURRETA_BIDAURRETA_IVAP_SEARCH,BIDAURRETA_BIDAURRETA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_BIDAURRETA_BIDAURRETA_IVAP_SEARCH,AYUNTAMIENTO_DE_BIDAURRETA_BIDAURRETA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(BIDAURRETA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...BIDAURRETA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('bidaurreta'));
  const source=sources.find(item=>item.id==='bidaurreta');
  assert.equal(source?.url,BIDAURRETA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Servicio Agrupado de Ciriza \/ Ziritza/);
  assert.match(source?.coverage??'',/BIDAURRETAKO UDALA/);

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
      officialHistoricalCalls?:{year:number;title:string;sponsor?:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organizerAyuntamientoResults?:number;organoSearchSha256?:string;organizerAyuntamientoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:unknown[];municipalTitleNotices:unknown[];ungatedOrganizerResults?:number;ungatedOrganizerSearchSha256?:string;ungatedTitleResults?:number;ungatedTitleSearchSha256?:string;relatedNotices?:{url:string;sha256:string;noticeCode?:string;publishedAt?:string;title?:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeHomeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-253');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('bidaurreta'));
  assert.equal(entry?.officialEmploymentUrl,BIDAURRETA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2013ko Juez de Paz/);
  assert.match(entry?.note??'',/2026\/143\/57/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,BIDAURRETA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,BIDAURRETA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['bidaurreta']);
  assert.match(review?.priorReview??'',/2026-12-04/);
  assert.match(review?.priorReview??'',/official-employment-page-reviewed-no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/proceso-extraordinario-de-estabilizacion/);
  assert.match(review?.note??'',/eight exact sponsor labels/);
  assert.match(review?.note??'',/Servicio Agrupado de Ciriza \/ Ziritza, Echarri \/ Etxarri and Etxauri/);
  assert.match(review?.note??'',/BON 2013\/219\/19/);
  assert.match(review?.note??'',/L1315423/);
  assert.match(review?.note??'',/BON 2026\/143\/57/);
  assert.match(review?.note??'',/L2609590/);
  assert.match(review?.note??'',/BON 2026\/90\/46/);
  assert.match(review?.note??'',/L2606067/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,BIDAURRETA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c1fcb77b67cca8b15bb2f90a66265d9e9993e15bd106a8e625900cc88e3fdfb1');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.BIDAURRETA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'67f52a8648ec401b971b0c1c5bb2d1aba9d8199105ecdba421aee24765dc75e4');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'BIDAURRETA','AYUNTAMIENTO DE BIDAURRETA','BIDAURRETAKO UDALA','UDALA DE BIDAURRETA',
    'BIDAURRETA / BIDAURRETA','BIDAURRETA/BIDAURRETA','AYUNTAMIENTO DE BIDAURRETA / BIDAURRETA','AYUNTAMIENTO DE BIDAURRETA/BIDAURRETA',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'c1fcb77b67cca8b15bb2f90a66265d9e9993e15bd106a8e625900cc88e3fdfb1');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'2f03285e23a530df41486e116592b5f42f59b73e0d374d202746c87e61d8a8a9');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'0992b9e5d9ca6352237cd8240a2ca80819e042997fe3238e06976e82ff10e7d9');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,BIDAURRETAKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'fe608e03cc279d51667b1f6a7f27743b603cbad3db957eeb7c9844b2cb6a02de');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'3f460e63e524ebc7215b51877505ab1f3493b4a8fae7834b4cf1ddb202605a6a');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'1327d6379266d747fbc3266b3f5419acbb1eda0185f3b56eaac0217e4b6246dd');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'45a1d61333424a77c34ef911a3d622925c587a1857f7cb0204c42a7e68b38be4');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'8803c12aa36bd441e6e383e9d090561132928e4da3b1c8c4b634589573325566');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'a0bf07fafa5b01b5aacbc7a7b741d7ae12f43fe03eafd879bc94148a2221f024');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_BIDAURRETA_BIDAURRETA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'9b433d8b0dd40dd619494cb69f93f76bb80a6e0afe9d41bddb484eb854f2d421');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'563c3079d2e95fe171967ce876b185ab446527c240b3d54bb57cf2112307e03b');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2013);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz en Bidaurrreta');
  assert.equal(historical[0]?.sponsor,'AYUNTAMIENTO DE BIDAURRETA');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-bidaurrreta/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'63af20f73fe35685352462900d5cd842cc0fe498d7edbda34e73af098c454a83');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2013_bidaurreta_juezdepaz/es_def/data/es_r01dpd14250845e9818f9ed01acb88994a187977c');
  assert.equal(historical[0]?.dataSha256,'07563c6681c3f45027b0afa803ccdb89f905cecd1a3e0dddca0d0b903e3da9b1');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/219/19');
  assert.equal(historical[0]?.bulletinSha256,'eba5aefe55ab176cc3298dceb99a489e8568d269676133ab909f15aa9f5e9a79');
  assert.equal(historical[0]?.noticeCode,'L1315423');
  assert.equal(historical[0]?.publishedAt,'2013-11-13');
  assert.equal(historical[0]?.startDate,'2013-11-13');
  assert.equal(historical[0]?.endDate,'2013-11-30');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Antonio Goicoechea Armendáriz/);
  assert.equal(historical[1]?.year,2026);
  assert.equal(historical[1]?.title,'Vacantes de juez/a de paz y sustituto/a');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/143/57');
  assert.equal(historical[1]?.bulletinSha256,'e1dfc10651665eab73e68ac78012fc2867733f0978b6f12a130a492e5c4a9b11');
  assert.equal(historical[1]?.noticeCode,'L2609590');
  assert.equal(historical[1]?.publishedAt,'2026-07-23');
  assert.match(historical[1]?.note??'',/fifteen business days/);
  assert.match(historical[1]?.note??'',/Enara Rabina del Río/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,0);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organizerAyuntamientoResults,0);
  assert.equal(bon?.organoSearchSha256,'20f9fab21d5daecb7ccf9dde3ca54ef54ef44d6f0daec246a8690bbb4e5c7fba');
  assert.equal(bon?.organizerAyuntamientoSearchSha256,'ffb23a07dff839fc58de1c239aa409a70ad2057a52ba4b44073d527ad762c6ea');
  assert.equal(bon?.titleSearchSha256,'1dffb059ba1bc4b556991b8fcf39317c05f42ff9686bf73f2c6d79e4cb635def');
  assert.equal(bon?.municipalOrganoNotices.length,0);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.equal(bon?.ungatedOrganizerResults,196);
  assert.equal(bon?.ungatedOrganizerSearchSha256,'93557417ac9f2a4e82d488c95f915a19b111245e342f8a4cd27da52ffc5f54f2');
  assert.equal(bon?.ungatedTitleResults,40);
  assert.equal(bon?.ungatedTitleSearchSha256,'b2f9cb447892ffd8052a3b051003ca50ba5f0301fe5444b4c5d8020e1580e94b');
  assert.equal(bon?.relatedNotices?.length,2);
  assert.equal(bon?.relatedNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/143/57');
  assert.equal(bon?.relatedNotices?.[0]?.noticeCode,'L2609590');
  assert.equal(bon?.relatedNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/90/46');
  assert.equal(bon?.relatedNotices?.[1]?.sha256,'fae413a144d5e9beb58a34cf7cea02738717d9a9c556efc07d5f4c745f1392a7');
  assert.equal(bon?.relatedNotices?.[1]?.noticeCode,'L2606067');
  assert.match(bon?.note??'',/L1315423/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2530000');
  assert.equal(review?.directorySha256,'c42491682e79225eae4365e044ee45f0e699bbf4e9e9a1306a67359afeeb9d41');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://www.bidaurreta.es/');
  assert.equal(review?.municipalHomepageSha256,'05ce402ae908e458e9591f2bc53b9af1577b4119ea1e059177b64708665ee6e9');
  assert.equal(review?.municipalHomepageOutcome,'http-200');
  assert.equal(review?.municipalRobotsUrl,'https://www.bidaurreta.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'58a88e5f802b5f4b1d25134c28e91d135a3c13e2504ff1190500ed4ca6a70b25');
  assert.equal(review?.municipalSitemapIndexUrl,'https://www.bidaurreta.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'e2ccca2a517c8d63c4e720a8fb48488239408a0f534e709ebf8be01a53041684');
  assert.equal(review?.municipalPageSitemapUrl,'https://www.bidaurreta.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'c8ae7a47a966e66b15811a68ae8662097aa629da5c115521ae7b9582daf68d7d');
  assert.equal(review?.municipalPostSitemapUrl,'https://www.bidaurreta.es/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'d88c153ed1e64403fdba45ef69f53408c214b6da2511c4b26d7f72ea9fe82e6b');
  assert.equal(review?.municipalEmploymentPageUrl,'https://www.bidaurreta.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'19d65b6c6ccc8ee6d89716c0c198b752b4e540a9131644d8b550053c549ed01d');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated reusable employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.bidaurreta.es/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'http-200');
  assert.equal(review?.electronicOfficeHomeSha256,'d60011676b364130a9f896e78fafc209a259101fab126c4be8e915058fa1e89d');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.bidaurreta.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Bidaurreta accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseBidaurretaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBidaurretaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseBidaurretaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseBidaurretaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'BIDAURRETA',
    'BIDAURRETA / BIDAURRETA',
    'BIDAURRETA/BIDAURRETA',
    'AYUNTAMIENTO DE BIDAURRETA',
    'AYUNTAMIENTO DE BIDAURRETA / BIDAURRETA',
    'AYUNTAMIENTO DE BIDAURRETA/BIDAURRETA',
    'BIDAURRETAKO UDALA',
    'UDALA DE BIDAURRETA',
    'Ayuntamiento de Bidaurreta',
    'Bidaurreta (Navarra)',
    'Ayuntamiento de Bidaurreta (Navarra)',
    'Bidaurretako Udala',
    'Ayuntamiento de la Villa de Bidaurreta',
  ])
    assert.equal(parseBidaurretaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Servicio Agrupado con los Ayuntamientos de Ciriza / Ziritza, Echarri / Etxarri y Etxauri',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Etxauri',
    'Ayuntamiento de Ciriza / Ziritza',
    'Concejo de Bidaurreta',
    'Agrupación de Ayuntamientos de Etxauri y Bidaurreta',
    'Bidaurreta del Campo',
    'Ayuntamiento de Bidaurreta de Otro',
    'Bidaurreta / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseBidaurretaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Bidaurreta maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBidaurretaSearch(cardAdmin())[0];
  const call=parseBidaurretaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'bidaurreta');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Bidaurreta');
  assert.equal(call.location,'Bidaurreta');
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
    ['https://sedeelectronica.bidaurreta.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBidaurretaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBidaurretaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Servicio Agrupado con los Ayuntamientos de Ciriza / Ziritza, Echarri / Etxarri y Etxauri',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Bidaurreta',
    'Ayuntamiento de Etxauri',
    'Ayuntamiento de Bidaurreta de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseBidaurretaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Bidaurreta keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBidaurretaSearch(cardLegacy())[0];
  const mismatched=parseBidaurretaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Bidaurreta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta');
  assert.equal(mismatched.organization,'Ayuntamiento de Bidaurreta');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBidaurretaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBidaurretaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseBidaurretaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE BIDAURRETA (Bidaurreta - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseBidaurretaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseBidaurretaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Bidaurreta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBidaurretaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBidaurretaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Bidaurreta rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeBidaurreta(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Bidaurreta accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BIDAURRETA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBidaurreta(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BIDAURRETA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...BIDAURRETA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBidaurreta(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
