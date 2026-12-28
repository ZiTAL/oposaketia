import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OLAIBAR_IVAP_SEARCH,
  OLAIBAR_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_IVAP_SEARCH,
  OLAIBARKO_UDALA_IVAP_SEARCH,
  UDALA_DE_OLAIBAR_IVAP_SEARCH,
  UDALA_DE_OLAIBAR_UNACCENTED_IVAP_SEARCH,
  OLAIBAR_MIXED_SLASH_IVAP_SEARCH,
  OLAIBAR_MIXED_UNSPACED_IVAP_SEARCH,
  OLAIBAR_UNACCENTED_SLASH_IVAP_SEARCH,
  OLAIBAR_UNACCENTED_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_MIXED_SLASH_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_MIXED_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_SLASH_IVAP_SEARCH,
  AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_UNSPACED_IVAP_SEARCH,
  OLAIBAR_IVAP_SEARCHES,
  parseOlaibarSearch,
  parseOlaibarDetail,
  dedupeOlaibarCalls,
  scrapeOlaibar,
} from '../scripts/scrapers/olaibar';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-olaibar/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/olaibar_peon/es_def/adjuntos/Temario_Olaibar.pdf';
const municipalBasesHttp='http://www.olaibar.es/wp-content/uploads/sites/144/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE OLÁIBAR')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Oláibar - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar Ofertante: Ayuntamiento de Oláibar (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE OLÁIBAR')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Oláibar'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const rejectedOfferers=[
  'Agrupación de Ayuntamientos de Ezcabarte y Olaibar',
  'Agrupación de Ayuntamientos de Ezcabarte y Oláibar',
  'Ayuntamiento de Ezcabarte',
  'Mancomunidad de la Comarca de Pamplona',
  'Concejo de Endériz',
  'Concejo de Olaiz',
  'Concejo de Olave / Olabe',
  'Concejo de Osacáin',
  'Olaibar de Otro',
  'Ayuntamiento de Olaibar de Otro',
  'Olaibar / Otro',
  'Ayuntamiento de Otro',
];

test('Oláibar IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OLAIBAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'OL%C3%81IBAR','OLAIBAR',
    'AYUNTAMIENTO%20DE%20OL%C3%81IBAR','AYUNTAMIENTO%20DE%20OLAIBAR',
    'OLAIBARKO%20UDALA',
    'UDALA%20DE%20OL%C3%81IBAR','UDALA%20DE%20OLAIBAR',
    'OL%C3%81IBAR%20%2F%20OLAIBAR','OL%C3%81IBAR%2FOLAIBAR',
    'OLAIBAR%20%2F%20OLAIBAR','OLAIBAR%2FOLAIBAR',
    'AYUNTAMIENTO%20DE%20OL%C3%81IBAR%20%2F%20OLAIBAR','AYUNTAMIENTO%20DE%20OL%C3%81IBAR%2FOLAIBAR',
    'AYUNTAMIENTO%20DE%20OLAIBAR%20%2F%20OLAIBAR','AYUNTAMIENTO%20DE%20OLAIBAR%2FOLAIBAR',
  ];
  const urls=[
    OLAIBAR_IVAP_SEARCH,OLAIBAR_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OLAIBAR_IVAP_SEARCH,AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_IVAP_SEARCH,
    OLAIBARKO_UDALA_IVAP_SEARCH,
    UDALA_DE_OLAIBAR_IVAP_SEARCH,UDALA_DE_OLAIBAR_UNACCENTED_IVAP_SEARCH,
    OLAIBAR_MIXED_SLASH_IVAP_SEARCH,OLAIBAR_MIXED_UNSPACED_IVAP_SEARCH,
    OLAIBAR_UNACCENTED_SLASH_IVAP_SEARCH,OLAIBAR_UNACCENTED_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OLAIBAR_MIXED_SLASH_IVAP_SEARCH,AYUNTAMIENTO_DE_OLAIBAR_MIXED_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_SLASH_IVAP_SEARCH,AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(OLAIBAR_IVAP_SEARCHES.length,15);
  assert.deepEqual([...OLAIBAR_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('olaibar'));
  const source=sources.find(item=>item.id==='olaibar');
  assert.equal(source?.url,OLAIBAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Ezcabarte y Oláibar/);
  assert.match(source?.coverage??'',/OLAIBARKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];municipalTitleNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsCount?:number;municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;municipalEmploymentListingNote?:string;
      municipalHistoricalCalls?:{year:number;title:string;sourcePageUrl?:string;sourcePageSha256?:string;documentUrl?:string;documentSha256?:string;note:string}[];
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-188');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('olaibar'));
  assert.equal(entry?.officialEmploymentUrl,OLAIBAR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabost babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2016ko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,OLAIBAR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,OLAIBAR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['olaibar']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/official-notice-board-robots-excluded-municipal-site-unavailable/);
  assert.match(review?.note??'',/fifteen exact sponsor labels/);
  assert.match(review?.note??'',/Ayuntamiento de Oláibar/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Ezcabarte y Oláibar/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/BON 2022\/237\/22/);
  assert.match(review?.note??'',/L2215460/);
  assert.match(review?.note??'',/BON 2022\/95\/24/);
  assert.match(review?.note??'',/L2206923/);
  assert.match(review?.note??'',/BON 2023\/258\/25/);
  assert.match(review?.note??'',/L2317047/);
  assert.match(review?.note??'',/3 historical notices for organizer OLÁIBAR/);
  assert.match(review?.note??'',/http:\/\/www\.olaibar\.es\//);
  assert.match(review?.note??'',/Noticias/);
  assert.match(review?.note??'',/Secretaría-Intervención/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,OLAIBAR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'39f0826fedb401c936a042643e7e68d0fcb9ef8f2f149ce9426cd18a970dc6da');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.OL%C3%81IBAR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'342dda5d9619d8b2e24ee90aa191dd78d3d51a658092a770640fcc1649f2c454');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,15);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'OLÁIBAR','OLAIBAR','AYUNTAMIENTO DE OLÁIBAR','AYUNTAMIENTO DE OLAIBAR','OLAIBARKO UDALA',
    'UDALA DE OLÁIBAR','UDALA DE OLAIBAR','OLÁIBAR / OLAIBAR','OLÁIBAR/OLAIBAR',
    'OLAIBAR / OLAIBAR','OLAIBAR/OLAIBAR','AYUNTAMIENTO DE OLÁIBAR / OLAIBAR',
    'AYUNTAMIENTO DE OLÁIBAR/OLAIBAR','AYUNTAMIENTO DE OLAIBAR / OLAIBAR','AYUNTAMIENTO DE OLAIBAR/OLAIBAR',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'39f0826fedb401c936a042643e7e68d0fcb9ef8f2f149ce9426cd18a970dc6da');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'8d551bb9eb818888e44cd37bb216224cb62b9be7a3bbefe7755ffeaaed390120');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,AYUNTAMIENTO_DE_OLAIBAR_UNACCENTED_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'4637e9a1e4b075a3a01c6b7345b43137632de93763c6384e09077616cf5e7f25');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2016);
  assert.equal(historical[0]?.title,'Juez de Paz titular en Oláibar');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-en-olaibar/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'a5c44ae7934ee5d7bc99624faf2a009b0755ca7bf105a5b74988a0db23ae017e');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/juez_paz_titula_aloibar/es_def/data/es_r01dtpd154e18ccfd81b9a9b065f55708bb349c0a2');
  assert.equal(historical[0]?.dataSha256,'2359156f12d54ea914adf295420234d5c88d033223f1529238f59d671a520ca9');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/98/43');
  assert.equal(historical[0]?.bulletinSha256,'fa03d2369d27d0b472f9043184c6d47ce8be2ceb695426a547dfaebe0271f4a6');
  assert.equal(historical[0]?.noticeCode,'L1605920');
  assert.equal(historical[0]?.publishedAt,'2016-05-23');
  assert.equal(historical[0]?.startDate,'2016-05-24');
  assert.equal(historical[0]?.endDate,'2016-06-09');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,3);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'a056113393e7bf7c247c0849c74206667000f2ce6db1d745d71fff82031ec843');
  assert.equal(bon?.titleSearchSha256,'1365b72f047704f211e5d459f6f275171a7efc16cf145496cceb0e96cc6635d0');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['OLÁIBAR',3],['OLAIBAR',3]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['OLÁIBAR',1]]);
  assert.equal(bon?.municipalOrganoNotices.length,3);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),['L2317047','L2215460','L2206923']);
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'1c19180d4d998978084701077da0a1936b2fb1df2768a2451944342c40a0524a');
  assert.equal(bon?.municipalOrganoNotices[1]?.sha256,'e8f51f851592aa47430e806975b012405c3e2f9d11a560e8e5c1723ff5287961');
  assert.equal(bon?.municipalOrganoNotices[2]?.sha256,'d386d838fddbf95a11b8d82f7a3dfa31b5c20e73a17cefc3b33e4d6211a2b31c');
  assert.equal(bon?.municipalTitleNotices.length,1);
  assert.equal(bon?.municipalTitleNotices[0]?.noticeCode,'L2215460');
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1880000');
  assert.equal(review?.directorySha256,'90bc2a7488e8d151e92d4b79a57060e4dbb0ce5a74321f1615d90abb65fef95a');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.olaibar.es/');
  assert.equal(review?.municipalHomepageOutcome,'http-200-no-dedicated-reusable-employment-listing-general-news-only');
  assert.equal(review?.municipalHomepageSha256,'53489e2fedb10b28b27f6dedd2300c92e1316e489e2a9e515722b870b616ece5');
  assert.equal(review?.municipalRobotsUrl,'http://www.olaibar.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'fab33e76bfd18904101d87da91a27d16a7163950fa2e20a48204dbfd113e564f');
  assert.equal(review?.municipalPostsApiUrl,'http://www.olaibar.es/wp-json/wp/v2/posts');
  assert.equal(review?.municipalPostsApiSha256,'51f2ab4abe5674c713b4bfbaf3308bb0cfdc580be952f82b0fa4995c74afa080');
  assert.equal(review?.municipalPostsCount,100);
  assert.equal(review?.municipalCategoriesApiUrl,'http://www.olaibar.es/wp-json/wp/v2/categories');
  assert.equal(review?.municipalCategoriesApiSha256,'efcaae43ffba62b536e16e217baf13a6e4e6bd8a12b5469bb8083dfd76ccab1e');
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable municipal employment listing/);
  assert.match(review?.municipalEmploymentListingNote??'',/Secretaría-Intervención/);
  assert.match(review?.municipalEmploymentListingNote??'',/Noticias/);
  assert.equal(review?.municipalHistoricalCalls?.length,1);
  assert.equal(review?.municipalHistoricalCalls?.[0]?.year,2025);
  assert.equal(review?.municipalHistoricalCalls?.[0]?.sourcePageSha256,'ebd90685f5942eeb633ed68b3cd8fb5febc189d970379fbbf50830cbe6200701');
  assert.equal(review?.municipalHistoricalCalls?.[0]?.documentSha256,'bafa70f32017c3e35985f2617674b27bdf64eee33193224b99271421e0d72c56');
  assert.match(review?.municipalHistoricalCalls?.[0]?.note??'',/separate Agrupación/);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.olaibar.es/');
  assert.equal(review?.electronicOfficeOutcome,'sede-electronica-de-olaibar-root-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeSha256,'322bc321f697f6194b2c18000d68541a6f1d430cc10bd6b352a368821ea6e5db');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.olaibar.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/\/tablondeanuncios/);
});

test('Oláibar accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseOlaibarSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOlaibarSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseOlaibarSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseOlaibarSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'OLÁIBAR',
    'OLAIBAR',
    'AYUNTAMIENTO DE OLÁIBAR',
    'AYUNTAMIENTO DE OLAIBAR',
    'OLAIBARKO UDALA',
    'UDALA DE OLÁIBAR',
    'UDALA DE OLAIBAR',
    'OLÁIBAR / OLAIBAR',
    'OLÁIBAR/OLAIBAR',
    'OLAIBAR / OLAIBAR',
    'OLAIBAR/OLAIBAR',
    'AYUNTAMIENTO DE OLÁIBAR / OLAIBAR',
    'AYUNTAMIENTO DE OLÁIBAR/OLAIBAR',
    'AYUNTAMIENTO DE OLAIBAR / OLAIBAR',
    'AYUNTAMIENTO DE OLAIBAR/OLAIBAR',
    'Ayuntamiento de Oláibar',
    'Oláibar (Navarra)',
    'Ayuntamiento de Oláibar (Navarra)',
    'Olaibarko Udala',
    'Ayuntamiento de la Villa de Oláibar',
  ])
    assert.equal(parseOlaibarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of rejectedOfferers)
    assert.throws(()=>parseOlaibarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Oláibar maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOlaibarSearch(cardAdmin())[0];
  const call=parseOlaibarDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'olaibar');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Oláibar');
  assert.equal(call.location,'Oláibar');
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
    ['https://www.olaibar.es/wp-content/uploads/sites/144/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOlaibarDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOlaibarDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Ayuntamientos de Ezcabarte y Olaibar',
    'Agrupación de Ayuntamientos de Ezcabarte y Oláibar',
    'Ayuntamiento de Ezcabarte',
    'Concejo de Olaiz',
    'Concejo de Olave / Olabe',
    'Concejo de Osacáin',
    'Olaibar de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseOlaibarDetail(detailStructured(offerer),listing,now),offerer);
});

test('Oláibar keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOlaibarSearch(cardLegacy())[0];
  const mismatched=parseOlaibarDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Oláibar'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar');
  assert.equal(mismatched.organization,'Ayuntamiento de Oláibar');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOlaibarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOlaibarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseOlaibarSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE OLÁIBAR (Oláibar - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseOlaibarDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseOlaibarDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Oláibar',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOlaibarCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOlaibarCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Oláibar rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeOlaibar(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Oláibar accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OLAIBAR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOlaibar(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OLAIBAR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...OLAIBAR_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOlaibar(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
