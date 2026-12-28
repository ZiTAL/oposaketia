import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  UCAR_IVAP_SEARCH,
  UCAR_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_UNACCENTED_IVAP_SEARCH,
  UCARKO_UDALA_IVAP_SEARCH,
  UDALA_DE_UCAR_IVAP_SEARCH,
  UDALA_DE_UCAR_UNACCENTED_IVAP_SEARCH,
  UCAR_UCAR_IVAP_SEARCH,
  UCAR_UCAR_UNSPACED_IVAP_SEARCH,
  UCAR_UNACCENTED_UCAR_IVAP_SEARCH,
  UCAR_UNACCENTED_UCAR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_UCAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_UCAR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_UNACCENTED_UCAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UCAR_UNACCENTED_UCAR_UNSPACED_IVAP_SEARCH,
  UCAR_IVAP_SEARCHES,
  parseUcarSearch,
  parseUcarDetail,
  dedupeUcarCalls,
  scrapeUcar,
} from '../scripts/scrapers/ucar';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-ucar/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ucar_peon/es_def/adjuntos/Temario_Ucar.pdf';
const municipalBasesHttp='http://ucar.sedelectronica.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ÚCAR')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Úcar - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar Ofertante: Ayuntamiento de Úcar (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ÚCAR')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Úcar'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  'ÚCAR','UCAR',
  'AYUNTAMIENTO DE ÚCAR','AYUNTAMIENTO DE UCAR',
  'UCARKO UDALA',
  'UDALA DE ÚCAR','UDALA DE UCAR',
  'ÚCAR / UCAR','ÚCAR/UCAR',
  'UCAR / UCAR','UCAR/UCAR',
  'AYUNTAMIENTO DE ÚCAR / UCAR','AYUNTAMIENTO DE ÚCAR/UCAR',
  'AYUNTAMIENTO DE UCAR / UCAR','AYUNTAMIENTO DE UCAR/UCAR',
];
const activeHashes=[
  'ed0a78f56e56db871807f3cca5d69a578647ceaad7fb88e6e2a3f21afad26b19',
  'cbc0dbaf892b17367eeac2dccf94874bba7fe41be62e944c8e95dfe90e183687',
  '94df5e16589af7c70d004ae5e10c8cf73e5e5e98a061483aaebab3576be87794',
  '763959ec08cadeaf42ee2aed78cecf6d8443171b51778400b5be4c7196bae5d8',
  '85d9142e59530a537e84c664fc91465fb65acd2a7c7cf10f8ac17e55839e235f',
  '2d356129ddfe6dc0385d0e1b0a054858352b4e5dae97c3e80ee0fb23c91a0cac',
  '74ab6dec56f70569bfbfe0fbafc20641ad339d734980eded202428c7422ccefd',
  '18b36fffe434565a6d427fc2b3135e1d49a85f65c453d14438c8922fdd953980',
  '16bf6fcf6843cca942f9b8b50290406d62c4ef7a09103ef0abe74dafdf225a1c',
  '18843d1ceda51661b4a4dcff697b7b53370c6fc34bdcd42aa0578cad56470820',
  '608e149c8752759f9b34fc010d73981ef1c9f059477e0691c527cfdcf698702c',
  'f376ab4da69fd6052fd96c13c895a2dcca5b870633e3f9265c2c8ef2d4063283',
  '366678c2bf3f1ed33ace288702256a73366a35c59a3fb6ab9db742b8d700d395',
  'b37cf0abfc384e1a9d6db0e6cd1c9e47c21ff755c524b8a92e8731300eba7e05',
  '27f532b80fa76ebb3b7356bfc0e9ad6849be7d11aeda76d24c17890d07ce6129',
];
const allTimeHashes=[
  '88ccefc4400954c33d7b66199611cfdd05034e646757c9bbb3da90e439b24c31',
  '65f00266f23ea62e445b2a11c29afbfa920ae164fdb048053986fbdaf15ee920',
  '30bb0513ba396eb67f5ff7060027254c70d71a93c3e5c65a84aae207503db1e2',
  '7c3966e9d1ad9b56629787409ab82c9721e746a42485d2b01e9c8d65c5d39e3b',
  '3960cedbbbb1b089b34c5ebeb55226d38886f611a18cbb5b37ed218b4d1e751d',
  '8481f0aef54c811780e35d0efa88e1df7f83f9c69bd701ed3a29636f1313acec',
  '911a60b39d16112d23ba39f9a5ef935058a5616823c77bc0196eebc9321f93c9',
  'cb104034d92d94ee88eaaff4e22f4b6f08e10b0eace7f7b6996fd17b2efc764e',
  '692a9b3e0d79c1fcd45d3f816efab63da431971af7ff2abff45ab64fbc22e273',
  'a3f5cd84a511defbc0581c6c8748e6772290d36b2aadf059f6521bfa712b85dc',
  '5fa8f65680baadc07994b6d57f3989ace261b6920dd0f1820cc3f4646507bcec',
  '63be4dd6a825a403b338d1fedc6b57dd2b2343045cb85fa4d21718479fdb1b4e',
  '3f61b5f7f438dd77086d0bb82e956eca3336aeca783dd447ef54df694619823a',
  'a8d96406b3fb7e45ae1644a49baa91046f0a78f5131ae2d74c1f0746011dfad9',
  'ddfe3e933c9467be0e31c62c51939dbbdfea8515c52f9062f51df71a82fa24e4',
];

test('Úcar IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(UCAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    UCAR_IVAP_SEARCH,UCAR_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UCAR_IVAP_SEARCH,AYUNTAMIENTO_DE_UCAR_UNACCENTED_IVAP_SEARCH,
    UCARKO_UDALA_IVAP_SEARCH,
    UDALA_DE_UCAR_IVAP_SEARCH,UDALA_DE_UCAR_UNACCENTED_IVAP_SEARCH,
    UCAR_UCAR_IVAP_SEARCH,UCAR_UCAR_UNSPACED_IVAP_SEARCH,
    UCAR_UNACCENTED_UCAR_IVAP_SEARCH,UCAR_UNACCENTED_UCAR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UCAR_UCAR_IVAP_SEARCH,AYUNTAMIENTO_DE_UCAR_UCAR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UCAR_UNACCENTED_UCAR_IVAP_SEARCH,AYUNTAMIENTO_DE_UCAR_UNACCENTED_UCAR_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(UCAR_IVAP_SEARCHES.length,15);
  assert.deepEqual([...UCAR_IVAP_SEARCHES],urls);
  const encodedLabels=[
    '%C3%9ACAR','UCAR',
    'AYUNTAMIENTO%20DE%20%C3%9ACAR','AYUNTAMIENTO%20DE%20UCAR',
    'UCARKO%20UDALA',
    'UDALA%20DE%20%C3%9ACAR','UDALA%20DE%20UCAR',
    '%C3%9ACAR%20%2F%20UCAR','%C3%9ACAR%2FUCAR',
    'UCAR%20%2F%20UCAR','UCAR%2FUCAR',
    'AYUNTAMIENTO%20DE%20%C3%9ACAR%20%2F%20UCAR','AYUNTAMIENTO%20DE%20%C3%9ACAR%2FUCAR',
    'AYUNTAMIENTO%20DE%20UCAR%20%2F%20UCAR','AYUNTAMIENTO%20DE%20UCAR%2FUCAR',
  ];
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${encodedLabels[index]},rrhhEndDate.GTE.TODAY`),encodedLabels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('ucar'));
  const source=sources.find(item=>item.id==='ucar');
  assert.equal(source?.url,UCAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.match(source?.coverage??'',/AYUNTAMIENTO DE UCAR\/UCAR/);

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
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices:unknown[];historicalJuezDePazNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];allAnnouncementOrganoResults?:number;allAnnouncementOrganoSearchSha256?:string;allAnnouncementUnaccentedOrganoSearchSha256?:string;historicalJuezDePazSearchSha256?:string;historicalJuezDePazUnaccentedSearchSha256?:string;note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
      municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-234');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['navarra','lanbide','ucar']);
  assert.equal(entry?.officialEmploymentUrl,UCAR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabost babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Bake Epaileen/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,UCAR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,UCAR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ucar']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/official-notice-board-robots-disallowed-no-call-verified/);
  assert.match(review?.note??'',/fifteen exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.match(review?.note??'',/BON 2014\/119\/41/);
  assert.match(review?.note??'',/L1408487/);
  assert.match(review?.note??'',/L2613857/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,UCAR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,activeHashes[0]);
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.%C3%9ACAR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,allTimeHashes[0]);
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,15);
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
  assert.equal(review?.officialDataCatalogMatchCount,2);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2014,'Convocatoria elección Juez Paz titular y sustituto en Úcar','2014-06-20','2014-07-07']);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-en-ucar/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'11e4f3052b3f01481c3bb22a11d0a21446229eed5809812943a2878f5e5b1a06');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_ucar_jdepaz/es_def/data/es_r01dpd0146b2d6ed0b150ca6482db4c31c504d545');
  assert.equal(historical[0]?.dataSha256,'f73e152369196773ece9ca6b1d6f103367886c5b6740119109dbc2d48282ff9b');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/119/41');
  assert.equal(historical[0]?.bulletinSha256,'e0aa9aedba553a432ff0bdff56ee803c79fef45496b6e8844b0d7371b0f3e29d');
  assert.match(historical[0]?.note??'',/L1408487/);
  assert.match(historical[0]?.note??'',/no selection syllabus/);
  assert.deepEqual([historical[1]?.year,historical[1]?.title,historical[1]?.startDate,historical[1]?.endDate],[2014,'Convocatoria elección Juez Paz titular y sustituto de Úcar','2014-06-25','2014-07-11']);
  assert.equal(historical[1]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-de-ucar/webivap00-a2enpleg/es/');
  assert.equal(historical[1]?.detailSha256,'f0b7c9f3d4a76e4d5bf491713f26be7f6e0239da99d36c043550645abc5b84f5');
  assert.equal(historical[1]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/ucar_juez/es_def/data/es_r01dpd146cca6c8d71ac041bdead3785ad13f1242');
  assert.equal(historical[1]?.dataSha256,'a2dc233ae6c70798a5b7944700c383897d7be15a79d5d966a99a8ba9269d72d1');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/122/17');
  assert.equal(historical[1]?.bulletinSha256,'1571b7c75094018c2cfa0252dc882e5358fcc411c16c726b6d51558be144a799');
  assert.match(historical[1]?.note??'',/L1408855/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,8);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'f7dc1886ab54a2eab69d09fda2fd83e4b6b3aba1d26a23319c7c1788c5cb4d5c');
  assert.equal(bon?.titleSearchSha256,'7ff917c0d500c3d0e5b3100208d7828cd85f5d9e24c19a94a8acad9d4c0c01ca');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['ÚCAR',8],['UCAR',8]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['ÚCAR',0],['UCAR',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L0817949','L0815541','L0718293','L0716369','L0619744','L0603657','L0523350','L0510121',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2008/152/63');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'3d45cc6fa5b2639a8a94fe719db0da78936551ab43ac88451f83281642e8bf05');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/not a selection call/);
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'747953bc99778449e3a51dcf9eabf74258e7ed60caf5d6cbb394b5eaf5b4517d');
  assert.equal(bon?.allAnnouncementUnaccentedOrganoSearchSha256,'3ba8771b8a5a44411a4866293e2a239a4e030611c95997e26ec437ef0bfec02a');
  assert.equal(bon?.historicalJuezDePazSearchSha256,'2f43681f49a6ed2b9e1f6ea1762bd4aac81cdf0473a8116108d64e9f1e8bdcb3');
  assert.equal(bon?.historicalJuezDePazUnaccentedSearchSha256,'e150420dce2f79eaa180eca321b3a8b50e8976b3d709fe6dcf9c8eaff1e28879');
  assert.deepEqual(bon?.historicalJuezDePazNotices?.map(row=>row.noticeCode),[
    'L0519166','L1002821','L1408487','L1408855','L1812299','L2302093','L2613857',
  ]);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/L2615374/);
  assert.match(bon?.note??'',/2026\/222\/59/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2340000');
  assert.equal(review?.directorySha256,'4e417836a74a0ecfdaed317e007264bdf7aac6887b36605f044d9717140b7722');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://ucar.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://ucar.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/\/, \/info and \/info\.0/);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable Úcar municipal employment listing/);
});

test('Úcar accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUcarSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUcarSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUcarSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUcarSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ÚCAR','UCAR','ÚCAR / UCAR','ÚCAR/UCAR','UCAR / UCAR','UCAR/UCAR',
    'AYUNTAMIENTO DE ÚCAR','AYUNTAMIENTO DE UCAR',
    'AYUNTAMIENTO DE ÚCAR / UCAR','AYUNTAMIENTO DE ÚCAR/UCAR',
    'AYUNTAMIENTO DE UCAR / UCAR','AYUNTAMIENTO DE UCAR/UCAR',
    'UCARKO UDALA','UDALA DE ÚCAR','UDALA DE UCAR',
    'Ayuntamiento de Úcar','Úcar (Navarra)','Ayuntamiento de Úcar (Navarra)',
    'Ucarko Udala','Ayuntamiento de la Villa de Úcar',
  ])
    assert.equal(parseUcarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Valdizarbe',
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Servicios Arga Valdizarbe S.L. / Arga Izarbeibarko Zerbitzuak S.L.',
    'Mancomunidad de Servicios Sociales de Base y Deportes Valdizarbe',
    'Concejo de Úcar',
    'Agrupación de Ayuntamientos de Úcar y Otro',
    'Úcar del Valle',
    'Ayuntamiento de Úcar de Otro',
    'Úcar / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUcarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Úcar maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUcarSearch(cardAdmin())[0];
  const call=parseUcarDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ucar');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Úcar');
  assert.equal(call.location,'Úcar');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/239/Anuncio-27/','bases'],
    ['https://ucar.sedelectronica.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Mancomunidad de Servicios Administrativos de Valdizarbe/);
  assert.equal(parseUcarDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUcarDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Valdizarbe',
    'Mancomunidad de Valdizarbe / Izarbeibarko Mankomunitatea',
    'Servicios Arga Valdizarbe S.L.',
    'Concejo de Úcar',
    'Ayuntamiento de Úcar de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUcarDetail(detailStructured(offerer),listing,now),offerer);
});

test('Úcar keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUcarSearch(cardLegacy())[0];
  const mismatched=parseUcarDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Úcar'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar');
  assert.equal(mismatched.organization,'Ayuntamiento de Úcar');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUcarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUcarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUcarSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE ÚCAR (Úcar - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUcarDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUcarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Úcar',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUcarCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUcarCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Úcar rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUcar(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Úcar accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(UCAR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUcar(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [UCAR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...UCAR_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUcar(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
