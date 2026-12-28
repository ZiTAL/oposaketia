import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ZABALZA_IVAP_SEARCH,
  ZABALTZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALTZA_IVAP_SEARCH,
  UDALA_DE_ZABALZA_IVAP_SEARCH,
  UDALA_DE_ZABALTZA_IVAP_SEARCH,
  ZABALZAKO_UDALA_IVAP_SEARCH,
  ZABALTZAKO_UDALA_IVAP_SEARCH,
  ZABALZA_ZABALTZA_IVAP_SEARCH,
  ZABALZA_ZABALTZA_UNSPACED_IVAP_SEARCH,
  ZABALTZA_ZABALZA_IVAP_SEARCH,
  ZABALTZA_ZABALZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALZA_ZABALTZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALZA_ZABALTZA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_UNSPACED_IVAP_SEARCH,
  ZABALZA_IVAP_SEARCHES,
  parseZabalzaSearch,
  parseZabalzaDetail,
  dedupeZabalzaCalls,
  scrapeZabalza,
} from '../scripts/scrapers/zabalza';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-zabalza/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zabalza_peon/es_def/adjuntos/Temario_Zabalza.pdf';
const municipalBasesHttp='http://sedeelectronica.zabalza.es/media/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ZABALZA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Zabalza - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza Ofertante: Ayuntamiento de Zabalza (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ZABALZA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Zabalza'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Zabalza IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ZABALZA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'ZABALZA','ZABALTZA','AYUNTAMIENTO%20DE%20ZABALZA','AYUNTAMIENTO%20DE%20ZABALTZA',
    'UDALA%20DE%20ZABALZA','UDALA%20DE%20ZABALTZA','ZABALZAKO%20UDALA','ZABALTZAKO%20UDALA',
    'ZABALZA%20%2F%20ZABALTZA','ZABALZA%2FZABALTZA','ZABALTZA%20%2F%20ZABALZA','ZABALTZA%2FZABALZA',
    'AYUNTAMIENTO%20DE%20ZABALZA%20%2F%20ZABALTZA','AYUNTAMIENTO%20DE%20ZABALZA%2FZABALTZA',
    'AYUNTAMIENTO%20DE%20ZABALTZA%20%2F%20ZABALZA','AYUNTAMIENTO%20DE%20ZABALTZA%2FZABALZA',
  ];
  const urls=[
    ZABALZA_IVAP_SEARCH,ZABALTZA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZABALZA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZABALTZA_IVAP_SEARCH,
    UDALA_DE_ZABALZA_IVAP_SEARCH,UDALA_DE_ZABALTZA_IVAP_SEARCH,ZABALZAKO_UDALA_IVAP_SEARCH,ZABALTZAKO_UDALA_IVAP_SEARCH,
    ZABALZA_ZABALTZA_IVAP_SEARCH,ZABALZA_ZABALTZA_UNSPACED_IVAP_SEARCH,ZABALTZA_ZABALZA_IVAP_SEARCH,ZABALTZA_ZABALZA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZABALZA_ZABALTZA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZABALZA_ZABALTZA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(ZABALZA_IVAP_SEARCHES.length,16);
  assert.deepEqual([...ZABALZA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('zabalza'));
  const source=sources.find(item=>item.id==='zabalza');
  assert.equal(source?.url,ZABALZA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Cendea de Olza \/ Oltza Zendea/);
  assert.match(source?.coverage??'',/ZABALTZAKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organizerAyuntamientoResults?:number;organizerZabaltzaResults?:number;titleZabaltzaResults?:number;organoSearchSha256?:string;organizerAyuntamientoSearchSha256?:string;organizerZabaltzaSearchSha256?:string;titleSearchSha256?:string;titleZabaltzaSearchSha256?:string;municipalOrganoNotices:unknown[];municipalTitleNotices:unknown[];ungatedOrganizerResults?:number;ungatedOrganizerSearchSha256?:string;ungatedTitleResults?:number;ungatedTitleSearchSha256?:string;ungatedTitleZabaltzaResults?:number;ungatedTitleZabaltzaSearchSha256?:string;relatedNotices?:{url:string;sha256:string;noticeCode?:string;publishedAt?:string;title?:string;note:string}[];note:string};
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeHomeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-262');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('zabalza'));
  assert.equal(entry?.officialEmploymentUrl,ZABALZA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/2026\/259\/51/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ZABALZA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ZABALZA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['zabalza']);
  assert.match(review?.priorReview??'',/2026-12-04/);
  assert.match(review?.priorReview??'',/municipal-notice-board-robots-blocked-shared-bon-call-verified/);
  assert.match(review?.priorReview??'',/BON 2026\/216\/14/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Cendea de Olza \/ Oltza Zendea, Etxauri/);
  assert.match(review?.note??'',/BON 2014\/120\/28/);
  assert.match(review?.note??'',/L1408809/);
  assert.match(review?.note??'',/BON 2026\/259\/51/);
  assert.match(review?.note??'',/BON 2026\/39\/84/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ZABALZA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'22b527fc95b4a82d93d41d3aaa2d0a4952b0178aae5ee76c801981ad9ce04681');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ZABALZA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'53bd886a1186a47d0718ba789ec19ace458e3cfdba4bcf5f3e7720bcd6ffecd3');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ZABALZA','ZABALTZA','AYUNTAMIENTO DE ZABALZA','AYUNTAMIENTO DE ZABALTZA',
    'UDALA DE ZABALZA','UDALA DE ZABALTZA','ZABALZAKO UDALA','ZABALTZAKO UDALA',
    'ZABALZA / ZABALTZA','ZABALZA/ZABALTZA','ZABALTZA / ZABALZA','ZABALTZA/ZABALZA',
    'AYUNTAMIENTO DE ZABALZA / ZABALTZA','AYUNTAMIENTO DE ZABALZA/ZABALTZA',
    'AYUNTAMIENTO DE ZABALTZA / ZABALZA','AYUNTAMIENTO DE ZABALTZA/ZABALZA',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'22b527fc95b4a82d93d41d3aaa2d0a4952b0178aae5ee76c801981ad9ce04681');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'86bbe1c4d3ee6d0c2cb2d7b1774f1055b49e3a000e125cfee5c65968cb69d6b2');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'4d30bec60b830d6e78aca6fdd309c6f8c19001f082611ffa4982c28504b17571');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,AYUNTAMIENTO_DE_ZABALZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'fc54dc6fe56f3d12e3c26195af9002ef14ebaacf4f2d34f25e5c834c8c94eff9');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'3a28f1c3b5e3f30b7fdbaadc170102d98e8381987e08e0e2e627fa09d6aab608');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'9499ca78afcca30f044fd212dce3259f4175c29cd456bc920e8037de7507106b');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'0bfe14dc5a16303d258e732afba9e77b6bc7e2ef7a191a95d5f15da4e3c86b4c');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'90a13f12e7fd5f5420b9ca57fdaba30cbc0a3d793d8f64e1a825971c5440c3b3');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'a041edf95b28b47386c92332451136ba65930f54362997689c072b19ae3d913c');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'8a81119617905d34b42f38f2dc95a56255a10985f5d530b72b82f7eb1ab90a4a');
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchSha256,'52ab7e6ae662e9db84cef7aa09646559b40fd1ae31612941a2ecb2ce2ec12f77');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[15]?.activeSearchUrl,AYUNTAMIENTO_DE_ZABALTZA_ZABALZA_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz y Juez sustituto de Zabalza');
  assert.equal(historical[0]?.sponsor,'ZABALZA');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-y-juez-sustituto-de-zabalza/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'2c045954887bc0933fc2b76e2c6090dc31011550ebf14936d98409f7e413306e');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/zabalza_juez/es_def/data/es_r01dpd146b8227ee418cd5b9ac648c50b6dacb0b4');
  assert.equal(historical[0]?.dataSha256,'64a4c6f84810235324afab2b845fe07df518cd59fe5d8c1aa1d327b627ec6bba');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/120/28');
  assert.equal(historical[0]?.bulletinSha256,'12be631f2ebdad777b38bf62d83746c6ae274d945e061449b9d1171c5346f2b3');
  assert.equal(historical[0]?.noticeCode,'L1408809');
  assert.equal(historical[0]?.publishedAt,'2014-06-20');
  assert.equal(historical[0]?.startDate,'2014-06-21');
  assert.equal(historical[0]?.endDate,'2014-07-08');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Marina Mejías Jiménez/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organizerAyuntamientoResults,0);
  assert.equal(bon?.organizerZabaltzaResults,0);
  assert.equal(bon?.titleZabaltzaResults,0);
  assert.equal(bon?.organoSearchSha256,'77848e7a22c9301fcb723f6d6870dbb178d3b691ca7557be01f93c913cc7013b');
  assert.equal(bon?.organizerAyuntamientoSearchSha256,'c4028cff4a73c4eb042bccb5d449230d8f95281db17c861707f10b882eb4ab25');
  assert.equal(bon?.organizerZabaltzaSearchSha256,'9136bdfe324a5d7d36b5cd431b98ccd8087926329a93885be52ca20e964c7578');
  assert.equal(bon?.titleSearchSha256,'40d7f1297d9343549a091491bb9143d301d3746d3b4db8949bf2cd1062712e21');
  assert.equal(bon?.titleZabaltzaSearchSha256,'7736b7a72a670f816f12310c1d4b443a5c87a0facdd153ccfb27d91d175613ae');
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.equal(bon?.ungatedOrganizerResults,200);
  assert.equal(bon?.ungatedOrganizerSearchSha256,'9dcfad42c1a75f2d275e3db90b10afd32e6ef55b26d18f32c95204c282d152bc');
  assert.equal(bon?.ungatedTitleResults,145);
  assert.equal(bon?.ungatedTitleSearchSha256,'2b9cfe205cd059a8077e313cb805a7758c7bd5da27e3b4aa38b0e6ba230228da');
  assert.equal(bon?.ungatedTitleZabaltzaResults,15);
  assert.equal(bon?.ungatedTitleZabaltzaSearchSha256,'0f2561e7235a84a98ae80b2d8b2899f5cf62e83ddd33032b01afd7ea753fcda6');
  assert.equal(bon?.relatedNotices?.length,3);
  assert.equal(bon?.relatedNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2014/120/28');
  assert.equal(bon?.relatedNotices?.[0]?.noticeCode,'L1408809');
  assert.equal(bon?.relatedNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/259/51');
  assert.equal(bon?.relatedNotices?.[1]?.noticeCode,'L2616205');
  assert.equal(bon?.relatedNotices?.[1]?.sha256,'f9f0ed882c855154fb63085b2ccd8c6a65d8d735cfc1ad8f592d84f94892a000');
  assert.equal(bon?.relatedNotices?.[2]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/39/84');
  assert.equal(bon?.relatedNotices?.[2]?.sha256,'64f0fcce7861e5b5a6751ae5276547cdfb578d3efe62bcc5f8d6ffcd92c14688');
  assert.match(bon?.note??'',/L1408809/);
  assert.equal(review?.municipalHomepageUrl,'http://www.zabalza.es/');
  assert.equal(review?.municipalHomepageSha256,'1a4485745929be85f87a1ff3d14e9e9ca4b30bf25b2e1f913eabc34c673d8bc2');
  assert.equal(review?.municipalHomepageOutcome,'http-200-over-http-https-resets-connection');
  assert.equal(review?.municipalRobotsUrl,'http://www.zabalza.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'248196789b3efdb1ef74bba5e9417b12c83077b65825073abe100ae98ddc841a');
  assert.equal(review?.municipalSitemapIndexUrl,'http://www.zabalza.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'67eb191e2248863cc972412e97fef1576352223130f5402d0001f3a1e136954f');
  assert.equal(review?.municipalPostSitemapUrl,'http://www.zabalza.es/post-sitemap.xml');
  assert.equal(review?.municipalPostSitemapSha256,'184754d54a7a0fc076bd321944424051a2cafff51e876521af3f6413b847220c');
  assert.equal(review?.municipalPageSitemapUrl,'http://www.zabalza.es/page-sitemap.xml');
  assert.equal(review?.municipalPageSitemapSha256,'e878b730dedaa192a14ace5b9280cd641d471b1456ba769cbc80c839a9b0a8f0');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.zabalza.es/proceso-extraordinario-de-estabilizacion-y-consolidacion-de-empleo-temporal/');
  assert.equal(review?.municipalEmploymentPageSha256,'c593da2a9718823d125af6763a4b5d0567f6585e94fa3d62e1c30c774c144b74');
  assert.match(review?.municipalEmploymentListingNote??'',/no dedicated reusable employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.zabalza.es/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'http-200');
  assert.equal(review?.electronicOfficeHomeSha256,'457f7a9d1f0b61f9993ebc1c619889134d002c1f4726562365aca5d0cb116e32');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.zabalza.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Zabalza accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseZabalzaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseZabalzaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseZabalzaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseZabalzaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ZABALZA',
    'ZABALTZA',
    'ZABALZA / ZABALTZA',
    'ZABALZA/ZABALTZA',
    'ZABALTZA / ZABALZA',
    'ZABALTZA/ZABALZA',
    'AYUNTAMIENTO DE ZABALZA',
    'AYUNTAMIENTO DE ZABALTZA',
    'AYUNTAMIENTO DE ZABALZA / ZABALTZA',
    'AYUNTAMIENTO DE ZABALZA/ZABALTZA',
    'AYUNTAMIENTO DE ZABALTZA / ZABALZA',
    'AYUNTAMIENTO DE ZABALTZA/ZABALZA',
    'ZABALZAKO UDALA',
    'UDALA DE ZABALZA',
    'UDALA DE ZABALTZA',
    'ZABALTZAKO UDALA',
    'Ayuntamiento de Zabalza',
    'Zabalza (Navarra)',
    'Ayuntamiento de Zabalza (Navarra)',
    'Zabalzako Udala',
    'Ayuntamiento de la Villa de Zabalza',
  ])
    assert.equal(parseZabalzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Servicio Agrupado con los Ayuntamientos de Ciriza / Ziritza, Echarri / Etxarri y Etxauri',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Etxauri',
    'Ayuntamiento de Ciriza / Ziritza',
    'Ayuntamiento de Bidaurreta',
    'Concejo de Zabalza',
    'Agrupación de Ayuntamientos de Zabalza y Belascoáin',
    'Cendea de Olza / Oltza Zendea',
    'Zabalza del Campo',
    'Ayuntamiento de Zabalza de Otro',
    'Zabalza / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseZabalzaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Zabalza maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseZabalzaSearch(cardAdmin())[0];
  const call=parseZabalzaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'zabalza');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Zabalza / Zabaltza');
  assert.equal(call.location,'Zabalza / Zabaltza');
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
    ['https://sedeelectronica.zabalza.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseZabalzaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseZabalzaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Servicio Agrupado con los Ayuntamientos de Ciriza / Ziritza, Echarri / Etxarri y Etxauri',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Zabalza',
    'Ayuntamiento de Bidaurreta',
    'Ayuntamiento de Etxauri',
    'Ayuntamiento de Zabalza de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseZabalzaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Zabalza keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseZabalzaSearch(cardLegacy())[0];
  const mismatched=parseZabalzaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Zabalza'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza');
  assert.equal(mismatched.organization,'Ayuntamiento de Zabalza / Zabaltza');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseZabalzaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseZabalzaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseZabalzaSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE ZABALZA (Zabalza - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseZabalzaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseZabalzaDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Zabalza',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeZabalzaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeZabalzaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Zabalza rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeZabalza(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Zabalza accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ZABALZA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeZabalza(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ZABALZA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ZABALZA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeZabalza(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
