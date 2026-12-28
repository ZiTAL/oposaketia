import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDINGO_UDALA_IVAP_SEARCH,
  UDALA_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,
  UDALA_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES,
  parseVillamayorDeMonjardinSearch,
  parseVillamayorDeMonjardinDetail,
  dedupeVillamayorDeMonjardinCalls,
  scrapeVillamayorDeMonjardin,
} from '../scripts/scrapers/villamayor-de-monjardin';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-villamayor-de-monjardin/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/villamayor_peon/es_def/adjuntos/Temario_Villamayor.pdf';
const municipalBasesHttp='http://villamayordemonjardin.sedelectronica.es/media/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Villamayor de Monjardín - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín Ofertante: Ayuntamiento de Villamayor de Monjardín (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Villamayor de Monjardín'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Villamayor de Monjardín IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'VILLAMAYOR%20DE%20MONJARD%C3%8DN','VILLAMAYOR%20DE%20MONJARDIN',
    'AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN','AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN',
    'VILLAMAYOR%20DE%20MONJARD%C3%8DN%20%2F%20VILLAMAYOR%20DE%20MONJARD%C3%8DN','VILLAMAYOR%20DE%20MONJARD%C3%8DN%2FVILLAMAYOR%20DE%20MONJARD%C3%8DN',
    'VILLAMAYOR%20DE%20MONJARDIN%20%2F%20VILLAMAYOR%20DE%20MONJARDIN','VILLAMAYOR%20DE%20MONJARDIN%2FVILLAMAYOR%20DE%20MONJARDIN',
    'AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN%20%2F%20VILLAMAYOR%20DE%20MONJARD%C3%8DN','AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN%2FVILLAMAYOR%20DE%20MONJARD%C3%8DN',
    'AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN%20%2F%20VILLAMAYOR%20DE%20MONJARDIN','AYUNTAMIENTO%20DE%20VILLAMAYOR%20DE%20MONJARDIN%2FVILLAMAYOR%20DE%20MONJARDIN',
    'VILLAMAYOR%20DE%20MONJARDINGO%20UDALA','UDALA%20DE%20VILLAMAYOR%20DE%20MONJARD%C3%8DN','UDALA%20DE%20VILLAMAYOR%20DE%20MONJARDIN',
  ];
  const urls=[
    VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
    VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
    VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_IVAP_SEARCH,AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_PAIR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_IVAP_SEARCH,AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_PAIR_UNSPACED_IVAP_SEARCH,
    VILLAMAYOR_DE_MONJARDINGO_UDALA_IVAP_SEARCH,UDALA_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,UDALA_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH,
  ];
  assert.equal(VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES.length,15);
  assert.deepEqual([...VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('villamayor-de-monjardin'));
  const source=sources.find(item=>item.id==='villamayor-de-monjardin');
  assert.equal(source?.url,VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publiko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín/);
  assert.match(source?.coverage??'',/VILLAMAYOR DE MONJARDINGO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];ungatedOrganizerResults?:number;ungatedOrganizerSearchSha256?:string;ungatedTitleResults?:number;ungatedTitleSearchSha256?:string;relatedNotices?:{url:string;sha256:string;noticeCode?:string;publishedAt?:string;title?:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;municipalSitemapIndexUrl?:string;municipalSitemapIndexSha256?:string;municipalPostSitemapUrl?:string;municipalPostSitemapSha256?:string;municipalPageSitemapUrl?:string;municipalPageSitemapSha256?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-255');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('villamayor-de-monjardin'));
  assert.equal(entry?.officialEmploymentUrl,VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabost babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz/);
  assert.match(entry?.note??'',/2023\/66\/40/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['villamayor-de-monjardin']);
  assert.match(review?.priorReview??'',/2026-12-03/);
  assert.match(review?.priorReview??'',/official-site-reviewed-notice-board-robots-blocked/);
  assert.match(review?.priorReview??'',/2026-12-21/);
  assert.match(review?.priorReview??'',/2021 resolution and selection bases/);
  assert.match(review?.note??'',/fifteen exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín/);
  assert.match(review?.note??'',/BON 2014\/112\/40/);
  assert.match(review?.note??'',/L1408015/);
  assert.match(review?.note??'',/BON 2023\/66\/40/);
  assert.match(review?.note??'',/L2304643/);
  assert.match(review?.note??'',/BON 2023\/148\/82/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'93360e50f3804c0344ab3b06f8dfc8d8f4c0a3bfec199ed49c3380e9177e08e1');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VILLAMAYOR%20DE%20MONJARD%C3%8DN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'b92904d0d221376e451a98a8f1d9a6b83b689f4b87db49288c58f068dd33bedb');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,15);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'VILLAMAYOR DE MONJARDÍN','VILLAMAYOR DE MONJARDIN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDÍN','AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN',
    'VILLAMAYOR DE MONJARDÍN / VILLAMAYOR DE MONJARDÍN','VILLAMAYOR DE MONJARDÍN/VILLAMAYOR DE MONJARDÍN',
    'VILLAMAYOR DE MONJARDIN / VILLAMAYOR DE MONJARDIN','VILLAMAYOR DE MONJARDIN/VILLAMAYOR DE MONJARDIN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDÍN / VILLAMAYOR DE MONJARDÍN','AYUNTAMIENTO DE VILLAMAYOR DE MONJARDÍN/VILLAMAYOR DE MONJARDÍN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN / VILLAMAYOR DE MONJARDIN','AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN/VILLAMAYOR DE MONJARDIN',
    'VILLAMAYOR DE MONJARDINGO UDALA','UDALA DE VILLAMAYOR DE MONJARDÍN','UDALA DE VILLAMAYOR DE MONJARDIN',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'93360e50f3804c0344ab3b06f8dfc8d8f4c0a3bfec199ed49c3380e9177e08e1');
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchSha256,'b92904d0d221376e451a98a8f1d9a6b83b689f4b87db49288c58f068dd33bedb');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'2f5d34b2a9f1680a59d19bd125c3b6d3feb26b71af9089e25d77679cd2cfddef');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'6bb3d97162225399ce05ea5efa6a9aca2faa8a180c87d0c79e9c64962d692b6a');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,AYUNTAMIENTO_DE_VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'8e6d0dd0e91f6627b7c2fc18129a22ae4660703010d75021e4df58a8764fe105');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'f36e727841985a23356c3512fc25c3df9d8f668a24fcf0093e786fd116d3683a');
  assert.equal(review?.ivapSearchVariants?.[3]?.allTimeSearchSha256,'89333eeb3fadf934beff83e742ea2911cba6a8927e193ba8cecf5296dd02c4e4');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'38c48b756dc8769dfa6044113bb33518b574de1b6005891a143b99e55b81847e');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'7f70f28893447ea8309ee86c3fbefd1587c07bcad7b3d0b25f5a0c071f6d5abc');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchSha256,'c0ba61f9b40d168d72299f7adb52486a32ff54b9b38268c9a5ff5602cbea9b78');
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'8c85ec0d5f935945c445414d9392ff454fd2656c885c59374f130781246c45d0');
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchSha256,'e853f1164c23641da6c3f241b7b8dfe539ae0ea783dbd12806ee68f4381e5fe4');
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'4faa314ed362733dc410bf1294c46a54c0bb0c65e4c0d5be5941c84f207f6d31');
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'478eb40d6fd4ab82492c545661de7144dd09047674785a5aba361958c87b1838');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'9c27b32083dbfaf21ca938fa647f5d71b0f8686e8d42cc5ee4fa325ffd01b002');
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchUrl,VILLAMAYOR_DE_MONJARDINGO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchSha256,'f5ee569c9a8ea4e464409d0800ab811fba2e84a9beef90113b1b1ef34bdc2d68');
  assert.equal(review?.ivapSearchVariants?.[13]?.activeSearchSha256,'d97e0c3e3ecdd8907c60d5a0a6de9b12858c3c9772bf8190e60c8b449ed8d81b');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,UDALA_DE_VILLAMAYOR_DE_MONJARDIN_UNACCENTED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'cd518119810bce49579f7259b8e76ef356abb11b7994f0db1cbe956399996777');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz en Monjardin.');
  assert.equal(historical[0]?.sponsor,'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-monjardin/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'1564e575fcd402ddccf9b50feff11a5ff6af511082d60e613c81de3fad212e65');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_monjardin_juezpaz/es_def/data/es_r01dpd01468475643518051aacf77c1363f21f46a');
  assert.equal(historical[0]?.dataSha256,'b3c2f92e4b719daa8e5e44c83f4a8d17bbd00d635999e4505c0fe8a7311efe88');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/112/40');
  assert.equal(historical[0]?.bulletinSha256,'5eb65b2590d22610b08ab7517c488596b27c3cb301e6c82d128fe3b9108bfcf0');
  assert.equal(historical[0]?.noticeCode,'L1408015');
  assert.equal(historical[0]?.publishedAt,'2014-06-10');
  assert.equal(historical[0]?.startDate,'2014-06-10');
  assert.equal(historical[0]?.endDate,'2014-06-25');
  assert.match(historical[0]?.note??'',/fifteen business days/);
  assert.match(historical[0]?.note??'',/Eugenio Fernando Barbarin Luquin/);
  assert.equal(historical[1]?.year,2023);
  assert.equal(historical[1]?.title,'Vacante de juez/a de paz y su sustituto/a');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2023/66/40');
  assert.equal(historical[1]?.bulletinSha256,'86bb70390d207a40d1220fa97701205c30abcb5a1bd757b4b1bfea4d9f0f0668');
  assert.equal(historical[1]?.noticeCode,'L2304643');
  assert.equal(historical[1]?.publishedAt,'2023-04-03');
  assert.match(historical[1]?.note??'',/fifteen business days/);
  assert.match(historical[1]?.note??'',/Eugenio Fernando Barbarin Luquin/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,5);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'19047840810b25b5d6440924dd53f62f74c377b453c63177072a0e9b1e1dcd51');
  assert.equal(bon?.titleSearchSha256,'aa071560d6c9704e3bee3f31304146d047f3bc012c49056882e4f775f064612d');
  assert.equal(bon?.organizerQueries?.length,2);
  assert.deepEqual(bon?.organizerQueries?.map(row=>row.query),['VILLAMAYOR DE MONJARDIN','VILLAMAYOR DE MONJARDÍN']);
  assert.equal(bon?.organizerQueries?.[1]?.sha256,'0f549b68261f68e3347bc0fc4ade1f5b336cdee39b30af6d170ec18a1adf0f78');
  assert.equal(bon?.titleQueries?.[1]?.sha256,'993ff6b93059609ae28a86ae6f3cad3d44be49f153e16ecec5d021daed7c8ab9');
  assert.equal(bon?.municipalOrganoNotices.length,5);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L0811268','L0805420','L0708169','L0513894','L0412067']);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/101/25');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'769af341e86085354908549d0a99d9dcb3f8deeed3144575002f82da678c08e6');
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.equal(bon?.municipalTitleNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/72/7');
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'F2304948');
  assert.equal(bon?.ungatedOrganizerResults,200);
  assert.equal(bon?.ungatedOrganizerSearchSha256,'24336edbfde926b6d31c015c570354488d1c531daf37e5e61b1c666f7a15b60a');
  assert.equal(bon?.ungatedTitleResults,48);
  assert.equal(bon?.ungatedTitleSearchSha256,'5d57424197782e3d117bb52cb03573192caa93aba87c16d7c062211dfbcda114');
  assert.equal(bon?.relatedNotices?.length,3);
  assert.equal(bon?.relatedNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2014/112/40');
  assert.equal(bon?.relatedNotices?.[0]?.noticeCode,'L1408015');
  assert.equal(bon?.relatedNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/66/40');
  assert.equal(bon?.relatedNotices?.[1]?.noticeCode,'L2304643');
  assert.equal(bon?.relatedNotices?.[2]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/148/82');
  assert.equal(bon?.relatedNotices?.[2]?.noticeCode,'J2309882');
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2550000');
  assert.equal(review?.directorySha256,'83b61f6ba3b62dbbdde805e79b1d6811f8b888c00fb14691d57cbf420c91d8aa');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'https://villamayordemonjardin.es/');
  assert.equal(review?.municipalHomepageSha256,'6b84a0227b5d07b3dcdc1871d8d04e130e1998c2e1f3b7050687673deb355d4d');
  assert.equal(review?.municipalHomepageOutcome,'http-200');
  assert.equal(review?.municipalRobotsUrl,'https://villamayordemonjardin.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'3c6283fb949ae8e00b8b3672254792ed470c86ff3084a53a52c05f1513d48802');
  assert.equal(review?.municipalSitemapIndexUrl,'https://villamayordemonjardin.es/wp-sitemap.xml');
  assert.equal(review?.municipalSitemapIndexSha256,'90baa52470c499bf14e8076ecd2c50de29e6680faf4cba48871ab3b4703d19aa');
  assert.equal(review?.municipalPostSitemapUrl,'https://villamayordemonjardin.es/wp-sitemap-posts-post-1.xml');
  assert.equal(review?.municipalPostSitemapSha256,'6dee4bc864583934ac69f7540ea337ce5202ffe22599f9111551735ead1b04a9');
  assert.equal(review?.municipalPageSitemapUrl,'https://villamayordemonjardin.es/wp-sitemap-posts-page-1.xml');
  assert.equal(review?.municipalPageSitemapSha256,'adf85bf29446611a00c66363ba3ca7425077e95aadeae22e077fd01a48d68275');
  assert.match(review?.municipalEmploymentListingNote??'',/dedicated reusable municipal employment listing/);
  assert.equal(review?.electronicOfficeUrl,'https://villamayordemonjardin.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'robots-disallows-board-info-redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://villamayordemonjardin.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Villamayor de Monjardín accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseVillamayorDeMonjardinSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseVillamayorDeMonjardinSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseVillamayorDeMonjardinSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseVillamayorDeMonjardinSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'VILLAMAYOR DE MONJARDÍN',
    'VILLAMAYOR DE MONJARDIN',
    'VILLAMAYOR DE MONJARDÍN / VILLAMAYOR DE MONJARDÍN',
    'VILLAMAYOR DE MONJARDIN/VILLAMAYOR DE MONJARDIN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDÍN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN / VILLAMAYOR DE MONJARDIN',
    'AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN/VILLAMAYOR DE MONJARDIN',
    'VILLAMAYOR DE MONJARDINGO UDALA',
    'UDALA DE VILLAMAYOR DE MONJARDÍN',
    'UDALA DE VILLAMAYOR DE MONJARDIN',
    'Ayuntamiento de Villamayor de Monjardín',
    'Villamayor de Monjardín (Navarra)',
    'Ayuntamiento de Villamayor de Monjardín (Navarra)',
    'Villamayor de Monjardingo Udala',
    'Ayuntamiento de la Villa de Villamayor de Monjardín',
  ])
    assert.equal(parseVillamayorDeMonjardinSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Servicios Sociales de Base de Allo, Arellano, Arróniz, Dicastillo y Lerín',
    'Ayuntamiento de Igúzquiza',
    'Ayuntamiento de Barbarin',
    'Ayuntamiento de Luquin',
    'Concejo de Villamayor de Monjardín',
    'Agrupación de Ayuntamientos de Villamayor de Monjardín y Luquin',
    'Villamayor de Monjardín de Otro',
    'Villamayor de Monjardín / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseVillamayorDeMonjardinSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Villamayor de Monjardín maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseVillamayorDeMonjardinSearch(cardAdmin())[0];
  const call=parseVillamayorDeMonjardinDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'villamayor-de-monjardin');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Villamayor de Monjardín');
  assert.equal(call.location,'Villamayor de Monjardín');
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
    ['https://villamayordemonjardin.sedelectronica.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseVillamayorDeMonjardinDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseVillamayorDeMonjardinDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Igúzquiza, Barbarin, Luquin y Villamayor de Monjardín',
    'Mancomunidad de Montejurra',
    'Concejo de Villamayor de Monjardín',
    'Ayuntamiento de Igúzquiza',
    'Ayuntamiento de Villamayor de Monjardín de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseVillamayorDeMonjardinDetail(detailStructured(offerer),listing,now),offerer);
});

test('Villamayor de Monjardín keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseVillamayorDeMonjardinSearch(cardLegacy())[0];
  const mismatched=parseVillamayorDeMonjardinDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Villamayor de Monjardín'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín');
  assert.equal(mismatched.organization,'Ayuntamiento de Villamayor de Monjardín');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseVillamayorDeMonjardinDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseVillamayorDeMonjardinDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseVillamayorDeMonjardinSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE VILLAMAYOR DE MONJARDIN (Villamayor de Monjardín - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseVillamayorDeMonjardinDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseVillamayorDeMonjardinDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Villamayor de Monjardín',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeVillamayorDeMonjardinCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeVillamayorDeMonjardinCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Villamayor de Monjardín rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeVillamayorDeMonjardin(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Villamayor de Monjardín accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeVillamayorDeMonjardin(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...VILLAMAYOR_DE_MONJARDIN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeVillamayorDeMonjardin(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
