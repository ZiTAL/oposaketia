import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  UNCITI_IVAP_SEARCH,
  UNTZITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNCITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNTZITI_IVAP_SEARCH,
  UNCITI_UNTZITI_IVAP_SEARCH,
  UNCITI_UNTZITI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNCITI_UNTZITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNCITI_UNTZITI_UNSPACED_IVAP_SEARCH,
  UDALA_DE_UNCITI_IVAP_SEARCH,
  UDALA_DE_UNTZITI_IVAP_SEARCH,
  UNTZITIKO_UDALA_IVAP_SEARCH,
  UNCITIKO_UDALA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNTZITI_UNCITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNTZITI_UNCITI_UNSPACED_IVAP_SEARCH,
  UNCITI_IVAP_SEARCHES,
  parseUncitiSearch,
  parseUncitiDetail,
  dedupeUncitiCalls,
  scrapeUnciti,
} from '../scripts/scrapers/unciti';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-unciti/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/unciti_peon/es_def/adjuntos/Temario_Unciti.pdf';
const municipalBasesHttp='http://www.izaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE UNCITI')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Unciti - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti Ofertante: Ayuntamiento de Unciti (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE UNCITI')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Unciti'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const activeHashes=[
  '343bbf91a770d1251e4333849efb1244146b0a73d1f24d19b9dd8eb415af70fa',
  '42387ce84e42a96444b317e4bae1f4d6eb66468cab71878ea75e825e58b68289',
  '0ff2ff15aa07cdc8236997416c4fe4f4e82a871872cecad7bdc06a88c8fca1c6',
  'b3ad6aff29a6bf88ed532513c8639bc8c73cfbcf3d71dfd60a37f06351b9cb48',
  '0e8215c74b9e9b923bacdc49bfae9249841f4df6f49ad950dd2ae2fb9c5a3ae5',
  '0c8923edd1d2fb7899b8b7f0e1618b7bfd2391cc1f51f9cc85add4ebb1f1016c',
  'c7975f0e8074c2964bc3ad00f4e24710d2edbfec93b12e93c69e208d16a66f1e',
  'fe2d1afbfd5e5b7b7043be076c4db7a368b2f55e98e772d9d2a805c81396204a',
  '3a34bfd209c92574b74b0052b383c6866742d9eb309374fbff2a5cd792a0d13c',
  '7b06454086441fa7dbcf3b93e7750048b33d648c29c01f804958cde75eadcb74',
  '247e2685a825379a111550c5a5037625b3bf878b316f610c67102ff285262dd1',
  '4edd32a6754cf10f1010e74385bf78570d81e6da28a23007824b2dd88513cbc6',
  '1924ee871969dac5bfed195bbbf1c96d1092a569e93eb059b5a85b2508c49949',
  '91d4c310b6874dde407125546e9cb5dfe45a04fc703db6b044b857f2b197b8bd',
];
const allTimeHashes=[
  '803f6318f942a95d132c2dc22d5312e87fd0b3543751672d06b36d7407e9d6f8',
  'd20a738a4bb0def4986a48a35a9c3c5d1453046224c6049a540832b02cd64abc',
  '8a38527d88852d3bdf9e4d637071680dcfe64b1dbfa2d4897a2b81434f53d5b0',
  'cb2872abffd6debc863629bb8e82c0b1768f52e4624ab4345181353ca4338171',
  '8f5f372b150c3cd5242b26b5c0c053792fe2aafe353f3ca0290f99d082ae8cb1',
  '1222d5ed1d1c778906475c15ca734c805ad0a550ceab07031a71b9acae23ad0c',
  'c4706729fc75259c02c5e23085898f59d7b098115b4fce3a499bc266fd86689d',
  '1bb651f987c3efb830fe5df6d74501074b954a45dd1cfdbcf7c1dba8646d0306',
  'c99ed90d5cd4f9879c72721db7d5f211e3a05ef054fe92e8163ddef5fdfb4aa4',
  '49a4a7576a38af8007a749ac84b7ee499be33685763cb04ac68a50578bce285a',
  'acb430ae8b89ce7f83e9f28a8465dda50b5d4537c043a115a4301a4eeb353b88',
  'ff7627a87a84b07679cd041c3a2546957671373ee96ef2cd3eeacfaf84207f70',
  '07e9f1fd2ff8138791bc42cb42cefe264ee14e23e0b5262cfcda2739be894b29',
  'e26222c1b5449094d3fe69c67489a78a928432040972b43c5452988f6db63388',
];
const variantLabels=[
  'UNCITI','UNTZITI','AYUNTAMIENTO DE UNCITI','AYUNTAMIENTO DE UNTZITI',
  'UNCITI / UNTZITI','UNCITI/UNTZITI','AYUNTAMIENTO DE UNCITI / UNTZITI','AYUNTAMIENTO DE UNCITI/UNTZITI',
  'UDALA DE UNCITI','UDALA DE UNTZITI','UNTZITIKO UDALA','UNCITIKO UDALA',
  'AYUNTAMIENTO DE UNTZITI / UNCITI','AYUNTAMIENTO DE UNTZITI/UNCITI',
];

test('Unciti IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(UNCITI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const encodedLabels=[
    'UNCITI','UNTZITI','AYUNTAMIENTO%20DE%20UNCITI','AYUNTAMIENTO%20DE%20UNTZITI',
    'UNCITI%20%2F%20UNTZITI','UNCITI%2FUNTZITI',
    'AYUNTAMIENTO%20DE%20UNCITI%20%2F%20UNTZITI','AYUNTAMIENTO%20DE%20UNCITI%2FUNTZITI',
    'UDALA%20DE%20UNCITI','UDALA%20DE%20UNTZITI','UNTZITIKO%20UDALA','UNCITIKO%20UDALA',
    'AYUNTAMIENTO%20DE%20UNTZITI%20%2F%20UNCITI','AYUNTAMIENTO%20DE%20UNTZITI%2FUNCITI',
  ];
  const urls=[
    UNCITI_IVAP_SEARCH,UNTZITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNCITI_IVAP_SEARCH,AYUNTAMIENTO_DE_UNTZITI_IVAP_SEARCH,
    UNCITI_UNTZITI_IVAP_SEARCH,UNCITI_UNTZITI_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNCITI_UNTZITI_IVAP_SEARCH,AYUNTAMIENTO_DE_UNCITI_UNTZITI_UNSPACED_IVAP_SEARCH,
    UDALA_DE_UNCITI_IVAP_SEARCH,UDALA_DE_UNTZITI_IVAP_SEARCH,
    UNTZITIKO_UDALA_IVAP_SEARCH,UNCITIKO_UDALA_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNTZITI_UNCITI_IVAP_SEARCH,AYUNTAMIENTO_DE_UNTZITI_UNCITI_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(UNCITI_IVAP_SEARCHES.length,14);
  assert.deepEqual([...UNCITI_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${encodedLabels[index]},rrhhEndDate.GTE.TODAY`),encodedLabels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('unciti'));
  const source=sources.find(item=>item.id==='unciti');
  assert.equal(source?.url,UNCITI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(source?.coverage??'',/AYUNTAMIENTO DE UNTZITI\/UNCITI/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];historicalJuezDePazNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];separateEntityNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];allAnnouncementOrganoResults?:number;allAnnouncementOrganoSearchSha256?:string;allAnnouncementUntzitiOrganoSearchSha256?:string;historicalJuezDePazSearchSha256?:string;historicalJuezDePazUntzitiSearchSha256?:string;note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      sharedSiteUrl?:string;sharedSiteHomepageSha256?:string;sharedSiteRobotsUrl?:string;sharedSiteRobotsSha256?:string;sharedSiteUncitiTablonSha256?:string;sharedSiteUncitiTablonPostCount?:number;sharedSiteUncitiPostsApiSha256?:string;sharedSiteEmploymentPostSha256?:string;sharedSiteNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-237');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['navarra','lanbide','unciti']);
  assert.equal(entry?.officialEmploymentUrl,UNCITI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamalau babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2026\/258\/105/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,UNCITI_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,UNCITI_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['unciti']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/official-notice-board-robots-disallowed-no-call-verified/);
  assert.match(review?.note??'',/fourteen exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.match(review?.note??'',/2026\/258\/105/);
  assert.match(review?.note??'',/L2615553/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,UNCITI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,activeHashes[0]);
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UNCITI;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,allTimeHashes[0]);
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,14);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),variantLabels);
  review?.ivapSearchVariants?.forEach((variant,index)=>{
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.equal(variant.activeSearchUrl,urls[index]);
    assert.equal(variant.activeSearchSha256,activeHashes[index]);
    assert.equal(variant.allTimeSearchSha256,allTimeHashes[index]);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  });
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,4);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'1bd4d92075d74007bf3764ed9a26fbe9db238be73cdb245d239eb95bbf9d0151');
  assert.equal(bon?.titleSearchSha256,'c50161728538032313da019d7b9a17a7b94d1974484392f8d783bdb2d93b1ea');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['UNCITI',4],['UNTZITI',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['UNCITI',0],['UNTZITI',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,4);
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0819995','L0806941','L0800134','L0707811',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/11/48');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'6d71d7619a9474324f13ee232b4a496fd17d19dbecda93bc6cddc6d7d1de2c2c');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'cbeae3c9fafdae47d4c80ddb9b5ec4f7cf35db47d9f601bc3f12814e4287977b');
  assert.equal(bon?.allAnnouncementUntzitiOrganoSearchSha256,'b3af182f3fca5cdb4fa73fd0cd9b196c0b591e96412b28aa215d809d068902d7');
  assert.equal(bon?.historicalJuezDePazSearchSha256,'681a913f247568a26675ed46323f5d5e0d3d9bae4e8764ae8e323d9f8cf01e4d');
  assert.equal(bon?.historicalJuezDePazUntzitiSearchSha256,'4933add28426a37f16e2d95c71713e85705186b70e4cad2289a8b426615da25f');
  assert.deepEqual(bon?.historicalJuezDePazNotices?.map(row=>row.noticeCode),[
    'L0500294','L0912046','L1314431','L1800634','L2205018','L2615553',
  ]);
  assert.match(bon?.historicalJuezDePazNotices?.[5]?.note??'',/remained open on 28 December 2026/);
  assert.equal(bon?.historicalJuezDePazNotices?.[5]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/258/105');
  assert.equal(bon?.historicalJuezDePazNotices?.[5]?.sha256,'858dabf120245e6536c615028c97c6f768f6bc2f1bbee2392f3c99e5fb727681');
  assert.deepEqual(bon?.separateEntityNotices?.map(row=>row.noticeCode),['L2608672']);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2370000');
  assert.equal(review?.directorySha256,'74944e634ca650c12d4bbb8d6162e37ca566c5f669e641ad6d03e901fda1a935');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.sharedSiteUrl,'http://www.izaga.es/');
  assert.equal(review?.sharedSiteHomepageSha256,'0470b4248c6bf6901d6ec35b9b6caa70ee23eed92b18501cc8bcbdc5c1be2335');
  assert.equal(review?.sharedSiteRobotsUrl,'http://www.izaga.es/robots.txt');
  assert.equal(review?.sharedSiteRobotsSha256,'f1dafafbffd5744e983d7ac8025625e2fae54bea06dc50565e721d982ed86fc0');
  assert.equal(review?.sharedSiteUncitiTablonSha256,'16035a55bdfa1c7606ee844231e117cf7b3fa669732f3f98e4cc828bdb2125a9');
  assert.equal(review?.sharedSiteUncitiTablonPostCount,16);
  assert.equal(review?.sharedSiteUncitiPostsApiSha256,'aade9a16500f037442e4dd523658d2b6010e8634a3166d6214a0cf8bc9e55f05');
  assert.equal(review?.sharedSiteEmploymentPostSha256,'92cc5353d3b4fc3e97a2947c3e79df464dab651b8551747eebe814548c839ced');
  assert.match(review?.sharedSiteNote??'',/OfficialClient enforces HTTPS/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.unciti.es/');
  assert.equal(review?.electronicOfficeOutcome,'permitted-landing-page-accessible-preview-shows-juez-de-paz-title-no-municipal-staff-call');
  assert.equal(review?.electronicOfficeSha256,'061ecf638e9343d3d23e313ded2ee0fba3943d470322386a37acaa8b7b83e6d2');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.unciti.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/\/tablondeanuncios/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Unciti municipal employment listing/);
});

test('Unciti accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUncitiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUncitiSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUncitiSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUncitiSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'UNCITI','UNTZITI','UNCITI / UNTZITI','UNCITI/UNTZITI',
    'AYUNTAMIENTO DE UNCITI','AYUNTAMIENTO DE UNTZITI',
    'AYUNTAMIENTO DE UNCITI / UNTZITI','AYUNTAMIENTO DE UNCITI/UNTZITI',
    'AYUNTAMIENTO DE UNTZITI / UNCITI','AYUNTAMIENTO DE UNTZITI/UNCITI',
    'UNCITIKO UDALA','UNTZITIKO UDALA','UDALA DE UNCITI','UDALA DE UNTZITI',
    'Ayuntamiento de Unciti','Unciti (Navarra)','Ayuntamiento de Unciti (Navarra)',
    'Uncitiko Udala','Untzitiko Udala','Ayuntamiento de la Villa de Unciti',
  ])
    assert.equal(parseUncitiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios Sociales -Izaga-',
    'Mancomunidad de Residuos Sólidos Urbanos Irati',
    'Mancomunidad de la Comarca de Pamplona',
    'Ayuntamiento de Monreal / Elo',
    'Ayuntamiento de Ibargoiti',
    'Ayuntamiento de Lizoain-Arriasgoiti / Lizoainibar-Arriasgoiti',
    'Ayuntamiento de Urroz-Villa',
    'Ayuntamiento de Izagaondoa',
    'Concejo de Unciti',
    'Concejo de Alzórriz',
    'Agrupación de Ayuntamientos de Unciti y Otro',
    'Unciti del Valle',
    'Ayuntamiento de Unciti de Otro',
    'Unciti / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUncitiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Unciti maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUncitiSearch(cardAdmin())[0];
  const call=parseUncitiDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'unciti');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Unciti');
  assert.equal(call.location,'Unciti');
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
  assert.match(call.description,/Mancomunidad de Servicios Administrativos de Izaga/);
  assert.equal(parseUncitiDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUncitiDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de Servicios Sociales -Izaga-',
    'Ayuntamiento de Monreal / Elo',
    'Concejo de Unciti',
    'Ayuntamiento de Unciti de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUncitiDetail(detailStructured(offerer),listing,now),offerer);
});

test('Unciti keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUncitiSearch(cardLegacy())[0];
  const mismatched=parseUncitiDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Unciti'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti');
  assert.equal(mismatched.organization,'Ayuntamiento de Unciti');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUncitiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUncitiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUncitiSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE UNCITI (Unciti - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUncitiDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUncitiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unciti',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUncitiCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUncitiCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Unciti rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUnciti(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Unciti accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(UNCITI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUnciti(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [UNCITI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...UNCITI_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUnciti(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
