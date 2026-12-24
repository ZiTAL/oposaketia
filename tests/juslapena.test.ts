import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  JUSLAPENA_IVAP_SEARCH,
  JUSLAPENA_UNACCENTED_IVAP_SEARCH,
  TXULAPAIN_IVAP_SEARCH,
  JUSLAPENA_TXULAPAIN_IVAP_SEARCH,
  JUSLAPENA_TXULAPAIN_UNSPACED_IVAP_SEARCH,
  JUSLAPENA_UNACCENTED_TXULAPAIN_IVAP_SEARCH,
  JUSLAPENA_UNACCENTED_TXULAPAIN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_TXULAPAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_TXULAPAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_TXULAPAIN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_TXULAPAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_TXULAPAIN_UNSPACED_IVAP_SEARCH,
  TXULAPAINGO_UDALA_IVAP_SEARCH,
  JUSLAPENAKO_UDALA_IVAP_SEARCH,
  JUSLAPENAKO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_JUSLAPENA_IVAP_SEARCH,
  UDALA_DE_JUSLAPENA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_TXULAPAIN_IVAP_SEARCH,
  JUSLAPENA_IVAP_SEARCHES,
  parseJuslapenaSearch,
  parseJuslapenaDetail,
  dedupeJuslapenaCalls,
  scrapeJuslapena,
} from '../scripts/scrapers/juslapena';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/empleado-servicios-multiples-juslapena/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.juslapena.es/wp-content/uploads/bases.pdf';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/juslapena_aux_adm/es_def/adjuntos/Temario_Juslapena.pdf';
const municipalBases='https://www.juslapena.es/transparencia/bases.pdf#page=2';
const transparencyBasesHttp='http://transparencia.animsa.es/P3113500G/documento.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE JUSLAPEÑA / TXULAPAIN')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Juslapeña - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña Ofertante: Ayuntamiento de Juslapeña (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE JUSLAPEÑA / TXULAPAIN')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBases}">Bases</a><a href="${transparencyBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Juslapeña'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Juslapeña / Txulapain IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(JUSLAPENA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(JUSLAPENA_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPE%C3%91A,rrhhEndDate/);
  assert.match(JUSLAPENA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPENA,rrhhEndDate/);
  assert.match(TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.TXULAPAIN,rrhhEndDate/);
  assert.match(JUSLAPENA_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPE%C3%91A%20%2F%20TXULAPAIN,rrhhEndDate/);
  assert.match(JUSLAPENA_TXULAPAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPE%C3%91A%2FTXULAPAIN,rrhhEndDate/);
  assert.match(JUSLAPENA_UNACCENTED_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPENA%20%2F%20TXULAPAIN,rrhhEndDate/);
  assert.match(JUSLAPENA_UNACCENTED_TXULAPAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPENA%2FTXULAPAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPE%C3%91A,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPENA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20TXULAPAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPE%C3%91A%20%2F%20TXULAPAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_TXULAPAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPE%C3%91A%2FTXULAPAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPENA%20%2F%20TXULAPAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_JUSLAPENA_UNACCENTED_TXULAPAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20JUSLAPENA%2FTXULAPAIN,rrhhEndDate/);
  assert.match(TXULAPAINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.TXULAPAINGO%20UDALA,rrhhEndDate/);
  assert.match(JUSLAPENAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPE%C3%91AKO%20UDALA,rrhhEndDate/);
  assert.match(JUSLAPENAKO_UDALA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.JUSLAPENAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_JUSLAPENA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20JUSLAPE%C3%91A,rrhhEndDate/);
  assert.match(UDALA_DE_JUSLAPENA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20JUSLAPENA,rrhhEndDate/);
  assert.match(UDALA_DE_TXULAPAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20TXULAPAIN,rrhhEndDate/);
  assert.equal(JUSLAPENA_IVAP_SEARCHES.length,20);
  assert.ok(recurringSourceIds.includes('juslapena'));
  const source=sources.find(item=>item.id==='juslapena');
  assert.equal(source?.url,JUSLAPENA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña/);
  assert.match(source?.coverage??'',/TXULAPAINGO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalTransparencyUrl?:string;municipalTransparencySha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalSitemapUrl?:string;municipalSitemapIndexSha256?:string;
      municipalEdictosUrl?:string;municipalEdictosSha256?:string;
      municipalNoticiasUrl?:string;municipalNoticiasSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      bonSearch?:{
        url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;
        organoQueries:{label:string;results:number;sha256:string}[];
        titleQueries:{label:string;results:number;sha256:string}[];
        municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];
        municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];
        note:string;
      };
      officialHistoricalCalls?:{year:number;title:string;bulletinUrl:string;bulletinSha256:string;noticeCode:string;publishedAt?:string;applicationPeriodNote?:string;note:string}[];
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-136');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('juslapena'));
  assert.equal(entry?.officialEmploymentUrl,JUSLAPENA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  assert.match(entry?.note??'',/hogei babesle-izenez/);
  assert.match(entry?.note??'',/Mancomunidad de Servicios Sociales de Base de Ansoain, Berrioplano, Berriozar, Iza y Juslapeña/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,JUSLAPENA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,JUSLAPENA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['juslapena']);
  assert.match(review?.priorReview??'',/2026-12-21T04:12:03Z/);
  assert.match(review?.priorReview??'',/direct-employment-section-accessible-no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/2026\/224\/21/);
  assert.match(review?.note??'',/twenty exact sponsor labels/);
  assert.match(review?.note??'',/No dedicated municipal employment listing/);
  assert.match(review?.note??'',/BON 2007\/141\/43/);
  assert.match(review?.note??'',/BON 2010\/28\/5/);
  assert.match(review?.note??'',/L1002805/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,JUSLAPENA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1bb8caf94f5e8ff5fd5cd57018fcc07a061639c32bab2a750a49195c09be9e4a');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.JUSLAPE%C3%91A;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'87910e72b064addc94049fcb9f5bd1f5a9c61e2732606a8b6fce1aa88fe40104');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,20);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'JUSLAPEÑA','JUSLAPENA','TXULAPAIN','JUSLAPEÑA / TXULAPAIN','JUSLAPEÑA/TXULAPAIN',
    'JUSLAPENA / TXULAPAIN','JUSLAPENA/TXULAPAIN','AYUNTAMIENTO DE JUSLAPEÑA','AYUNTAMIENTO DE JUSLAPENA',
    'AYUNTAMIENTO DE TXULAPAIN','AYUNTAMIENTO DE JUSLAPEÑA / TXULAPAIN','AYUNTAMIENTO DE JUSLAPEÑA/TXULAPAIN',
    'AYUNTAMIENTO DE JUSLAPENA / TXULAPAIN','AYUNTAMIENTO DE JUSLAPENA/TXULAPAIN','TXULAPAINGO UDALA',
    'JUSLAPEÑAKO UDALA','JUSLAPENAKO UDALA','UDALA DE JUSLAPEÑA','UDALA DE JUSLAPENA','UDALA DE TXULAPAIN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'3c766496e900f4a235854790e5fa0b2f38c7a2c9ba456f6a86b1f6510e0b4efb');
  assert.equal(review?.ivapSearchVariants?.[18]?.allTimeSearchSha256,'0ef9c252f79c8e26d994fe6cad6609a5e6d39b0bd69dfb866bb19b3107b19142');
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchSha256,'f6e1dbdd91c7222353bbfcbe2caf2d84e450b08996665b6d03a99d2b9d408d84');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialDataCatalogSeparateMatches,6);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2282');
  assert.equal(review?.directorySha256,'c6f03dd3ba8e7246391ccf46d0d9043126e965ffdf6e776264b7db1fa7944d76');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.juslapena.es/');
  assert.equal(review?.municipalHomepageSha256,'05e0d739af72b3758192e209055585cdfe6082f0c878925f94eadaf0919539fe');
  assert.equal(review?.municipalTransparencyUrl,'http://www.juslapena.es/transparencia/2-informacion-institucional-organizativa-y-de-planificacion/');
  assert.equal(review?.municipalTransparencySha256,'f5267b77fd2f0618f53b9e3e24ae02ba5a4b37971aa70075a3738fb912d737c6');
  assert.equal(review?.municipalRobotsUrl,'http://www.juslapena.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'2116e5f3eb6fae4825978ea857475c53db1d4e6127912a66a96e42f5147381c5');
  assert.equal(review?.municipalSitemapUrl,'http://www.juslapena.es/sitemap_index.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'1ee96e15a4764530da6f80deaf4eb547bf11a821c5b7676f4bb2da64e05d0f7e');
  assert.equal(review?.municipalEdictosUrl,'http://www.juslapena.es/ayuntamiento/edictos/');
  assert.equal(review?.municipalEdictosSha256,'99b920dbb0e88d12ce224c8c05967141f93be51583a2cfa4cb32f48a7ba76224');
  assert.equal(review?.municipalNoticiasUrl,'http://www.juslapena.es/noticias/');
  assert.equal(review?.municipalNoticiasSha256,'a9b5122351c32c0a09ca7b4f29a12a80139b776e00fc144f647b1098f9a7f6dd');
  assert.equal(review?.municipalPostsApiUrl,'http://www.juslapena.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'43499885f5f790ba4fa991d2cfb3c4985285a0a4021870a2a3aeb204b448076a');
  assert.equal(review?.municipalPagesApiUrl,'http://www.juslapena.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'63c6aeb125427c6d6d7206bfc10ef0d06835858983ddb9529c2e51766e852302');
  assert.match(review?.municipalEmploymentListingNote??'',/empty href/);
  assert.match(review?.municipalEmploymentListingNote??'',/No current municipal selection call/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.juslapena.es/default.aspx');
  assert.equal(review?.electronicOfficeOutcome,'homepage-http-200-dynamic-tokens-notice-board-disallowed');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.juslapena.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,81);
  assert.equal(bon?.municipalTitleResults,13);
  assert.deepEqual(bon?.organoQueries?.map(row=>[row.label,row.results]),[['JUSLAPEÑA',81],['JUSLAPENA',81],['TXULAPAIN',0],['TXULAPAINGO',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.label,row.results]),[['JUSLAPEÑA',13],['JUSLAPENA',13],['TXULAPAIN',0],['TXULAPAINGO',0]]);
  assert.equal(bon?.organoQueries?.[0]?.sha256,'097a81b193a8dc4c5316c0f43e0c830cd790790d21ba3ad56cf1836dcb32dfbb');
  assert.equal(bon?.titleQueries?.[0]?.sha256,'b747f947e845a381344b78ea156ed7a6f69c6ed5b2dd7c82ec9dcffde611f9e8');
  assert.equal(bon?.municipalOrganoNotices?.length,15);
  assert.deepEqual(bon?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L1101416','L1100985','L1009754','L1002805','L0916280','L0910449','L0811513','L0808901',
    'L0802096','L0719823','L0717648','L0716355','L0716356','L0710727','L0706231',
  ]);
  assert.equal(bon?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2011/24/16');
  assert.equal(bon?.municipalOrganoNotices?.[0]?.sha256,'d948ee053303afc4a969bd4bf5f6efe120761d5f75d2e15c6459d201c94301cb');
  assert.match(bon?.municipalOrganoNotices?.[0]?.note??'',/Definitive admission list/);
  assert.equal(bon?.municipalOrganoNotices?.[11]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2007/141/43');
  assert.equal(bon?.municipalOrganoNotices?.[11]?.sha256,'2a4c89ce2e07a7bee7f095f6eae69e07fc35cd1666ca97ccb8b732c4a580a978');
  assert.match(bon?.municipalOrganoNotices?.[14]?.note??'',/not a selection call/);
  assert.equal(bon?.municipalTitleNotices?.length,3);
  assert.deepEqual(bon?.municipalTitleNotices?.map(row=>row.noticeCode),['L1002805','L0802096','L0719823']);
  assert.match(bon?.note??'',/81 raw results/);
  assert.match(bon?.note??'',/66 notices/);
  assert.match(bon?.note??'',/TXULAPAIN and TXULAPAINGO returned zero/);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.deepEqual(historical.map(row=>row.noticeCode),['L0716355','L1002805']);
  assert.equal(historical[0]?.year,2007);
  assert.equal(historical[0]?.publishedAt,'2007-11-12');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2007/141/43');
  assert.equal(historical[0]?.bulletinSha256,'2a4c89ce2e07a7bee7f095f6eae69e07fc35cd1666ca97ccb8b732c4a580a978');
  assert.match(historical[0]?.note??'',/B-1 driving licence/);
  assert.match(historical[0]?.applicationPeriodNote??'',/Thirty natural days/);
  assert.equal(historical[1]?.year,2010);
  assert.equal(historical[1]?.publishedAt,'2010-03-03');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2010/28/5');
  assert.equal(historical[1]?.bulletinSha256,'63e8cb31a3202f908d63721b69a6250094f1775c516f3b4c846b98e1cbc03a47');
  assert.match(historical[1]?.applicationPeriodNote??'',/Law 30\/1992/);
  assert.match(historical[1]?.note??'',/L1009754/);
});

test('Juslapeña / Txulapain accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseJuslapenaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseJuslapenaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseJuslapenaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseJuslapenaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'JUSLAPEÑA',
    'JUSLAPENA',
    'TXULAPAIN',
    'JUSLAPEÑA / TXULAPAIN',
    'JUSLAPEÑA/TXULAPAIN',
    'AYUNTAMIENTO DE JUSLAPEÑA',
    'AYUNTAMIENTO DE JUSLAPENA',
    'AYUNTAMIENTO DE TXULAPAIN',
    'AYUNTAMIENTO DE JUSLAPEÑA / TXULAPAIN',
    'AYUNTAMIENTO DE JUSLAPEÑA/TXULAPAIN',
    'TXULAPAINGO UDALA',
    'JUSLAPEÑAKO UDALA',
    'JUSLAPENAKO UDALA',
    'UDALA DE JUSLAPEÑA',
    'UDALA DE JUSLAPENA',
    'UDALA DE TXULAPAIN',
    'Ayuntamiento de Juslapeña / Txulapaingo Udala',
    'Ayuntamiento del Valle de Juslapeña',
    'Juslapeña / Txulapain (Navarra)',
    'Ayuntamiento de Juslapeña / Txulapain (Navarra)',
    'Txulapaingo Udala',
  ])
    assert.equal(parseJuslapenaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Iza / Itza',
    'Ayuntamiento de Berrioplano / Berriozar',
    'Concejo de Beorburu',
    'Concejo de Unzu',
    'Junta General del Valle de Salazar',
    'Agrupación de Servicios Administrativos Valdemañeru',
    'Belzunce / Beltzuntze',
    'Usi',
    'Ayuntamiento de Juslapeña de Otro',
    'Juslapeña / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseJuslapenaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Juslapeña / Txulapain maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseJuslapenaSearch(cardAdmin())[0];
  const call=parseJuslapenaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'juslapena');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Juslapeña / Txulapain');
  assert.equal(call.location,'Juslapeña / Txulapain');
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
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]).sort(),[
    ['https://bon.navarra.es/es/anuncio/-/texto/2026/52/20','bases'],
    ['https://www.ivap.euskadi.eus/contenidos/empleo_publico/juslapena_aux_adm/es_def/adjuntos/Temario_Juslapena.pdf','temario'],
    ['https://www.juslapena.es/transparencia/bases.pdf','bases'],
    ['https://www.juslapena.es/wp-content/uploads/bases.pdf','bases'],
    ['https://transparencia.animsa.es/P3113500G/documento.pdf','bases'],
  ].sort());
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseJuslapenaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseJuslapenaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Ansoáin, Berrioplano, Berriozar, Iza y Juslapeña',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Iza / Itza',
    'Concejo de Beorburu',
    'Ayuntamiento de Juslapeña de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseJuslapenaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Juslapeña / Txulapain keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseJuslapenaSearch(cardLegacy())[0];
  const mismatched=parseJuslapenaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Juslapeña'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña');
  assert.equal(mismatched.organization,'Ayuntamiento de Juslapeña / Txulapain');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseJuslapenaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseJuslapenaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseJuslapenaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE JUSLAPEÑA (Juslapeña - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseJuslapenaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseJuslapenaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Juslapeña',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeJuslapenaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeJuslapenaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Juslapeña / Txulapain rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeJuslapena(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Juslapeña / Txulapain accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(JUSLAPENA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeJuslapena(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [JUSLAPENA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...JUSLAPENA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeJuslapena(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
