import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  HIRIBERRI_IVAP_SEARCH,
  VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_HIRIBERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  HIRIBERRI_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  HIRIBERRI_VILLANUEVA_DE_AEZKOA_UNSPACED_IVAP_SEARCH,
  VILLANUEVA_DE_AEZKOA_HIRIBERRI_IVAP_SEARCH,
  VILLANUEVA_DE_AEZKOA_HIRIBERRI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_HIRIBERRI_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_HIRIBERRI_VILLANUEVA_DE_AEZKOA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_HIRIBERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_HIRIBERRI_UNSPACED_IVAP_SEARCH,
  HIRIBERRIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_HIRIBERRI_IVAP_SEARCH,
  UDALA_DE_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  HIRIBERRI_IVAP_SEARCHES,
  parseHiriberriSearch,
  parseHiriberriDetail,
  dedupeHiriberriCalls,
  scrapeHiriberri,
} from '../scripts/scrapers/hiriberri';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-hiriberri/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2015/20/86';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/20/Anuncio-86/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/hiriberri_peon/es_def/adjuntos/Temario_Hiriberri.pdf';
const municipalBasesHttp='http://www.hiriberri-villanuevadeaezkoa.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE VILLANUEVA DE AEZKOA')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Hiriberri - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa Ofertante: Ayuntamiento de Hiriberri / Villanueva de Aezkoa (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE VILLANUEVA DE AEZKOA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Hiriberri / Villanueva de Aezkoa'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Hiriberri / Villanueva de Aezkoa IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  const labels=[
    'HIRIBERRI','VILLANUEVA%20DE%20AEZKOA',
    'AYUNTAMIENTO%20DE%20HIRIBERRI','AYUNTAMIENTO%20DE%20VILLANUEVA%20DE%20AEZKOA',
    'HIRIBERRI%20%2F%20VILLANUEVA%20DE%20AEZKOA','HIRIBERRI%2FVILLANUEVA%20DE%20AEZKOA',
    'VILLANUEVA%20DE%20AEZKOA%20%2F%20HIRIBERRI','VILLANUEVA%20DE%20AEZKOA%2FHIRIBERRI',
    'AYUNTAMIENTO%20DE%20HIRIBERRI%20%2F%20VILLANUEVA%20DE%20AEZKOA','AYUNTAMIENTO%20DE%20HIRIBERRI%2FVILLANUEVA%20DE%20AEZKOA',
    'AYUNTAMIENTO%20DE%20VILLANUEVA%20DE%20AEZKOA%20%2F%20HIRIBERRI','AYUNTAMIENTO%20DE%20VILLANUEVA%20DE%20AEZKOA%2FHIRIBERRI',
    'HIRIBERRIKO%20UDALA','UDALA%20DE%20HIRIBERRI','UDALA%20DE%20VILLANUEVA%20DE%20AEZKOA',
  ];
  const urls=[
    HIRIBERRI_IVAP_SEARCH,VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
    AYUNTAMIENTO_DE_HIRIBERRI_IVAP_SEARCH,AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
    HIRIBERRI_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,HIRIBERRI_VILLANUEVA_DE_AEZKOA_UNSPACED_IVAP_SEARCH,
    VILLANUEVA_DE_AEZKOA_HIRIBERRI_IVAP_SEARCH,VILLANUEVA_DE_AEZKOA_HIRIBERRI_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_HIRIBERRI_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,AYUNTAMIENTO_DE_HIRIBERRI_VILLANUEVA_DE_AEZKOA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_HIRIBERRI_IVAP_SEARCH,AYUNTAMIENTO_DE_VILLANUEVA_DE_AEZKOA_HIRIBERRI_UNSPACED_IVAP_SEARCH,
    HIRIBERRIKO_UDALA_IVAP_SEARCH,UDALA_DE_HIRIBERRI_IVAP_SEARCH,UDALA_DE_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH,
  ];
  assert.equal(HIRIBERRI_IVAP_SEARCHES.length,15);
  assert.deepEqual([...HIRIBERRI_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.equal(new URL(url).hostname,'www.ivap.euskadi.eus');
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('hiriberri'));
  const source=sources.find(item=>item.id==='hiriberri');
  assert.equal(source?.url,HIRIBERRI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publiko/);
  assert.match(source?.coverage??'',/Junta General del Valle de Aezkoa/);
  assert.match(source?.coverage??'',/Hiriberri Arakil/);
  assert.match(source?.coverage??'',/HIRIBERRIKO UDALA/);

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
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;organizerQueries?:{query:string;results:number;sha256:string}[];titleQueries?:{query:string;results:number;sha256:string}[];municipalOrganoNotices:unknown[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageOutcome?:string;municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-256');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['navarra','lanbide','hiriberri']);
  assert.equal(entry?.officialEmploymentUrl,HIRIBERRI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabost babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/BON 2015\/20\/86/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,HIRIBERRI_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,HIRIBERRI_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['hiriberri']);
  assert.match(review?.priorReview??'',/2026-12-04/);
  assert.match(review?.priorReview??'',/official-site-reviewed-employment-page-empty-seat-blocked/);
  assert.match(review?.priorReview??'',/891e3ac7625571b4204f4ecf4b9ebc31b54e8198b2fd12aff0ab04fcdbe58804/);
  assert.match(review?.note??'',/fifteen exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Aezkoa/);
  assert.match(review?.note??'',/Hiriberri Arakil/);
  assert.match(review?.note??'',/BON 2015\/20\/86/);
  assert.match(review?.note??'',/L1500961/);
  assert.match(review?.note??'',/Alfredo del Río Bayonés/);
  assert.match(review?.note??'',/not a municipal staff selection call/);
  assert.match(review?.note??'',/0 results for organizer HIRIBERRI/);
  assert.match(review?.note??'',/dynamic tokens/);
  assert.match(review?.note??'',/www\.hiriberri-villanuevadeaezkoa\.es/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,HIRIBERRI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'f5d3b778234f8c3e396098b521b875510cf5f0c902c6f033fe06dfcbb6c45821');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.HIRIBERRI;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'8da557449641afac124170557b628f9adc14d8ee480cf61c9c19fc535e46ed2f');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,15);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'HIRIBERRI','VILLANUEVA DE AEZKOA','AYUNTAMIENTO DE HIRIBERRI','AYUNTAMIENTO DE VILLANUEVA DE AEZKOA',
    'HIRIBERRI / VILLANUEVA DE AEZKOA','HIRIBERRI/VILLANUEVA DE AEZKOA',
    'VILLANUEVA DE AEZKOA / HIRIBERRI','VILLANUEVA DE AEZKOA/HIRIBERRI',
    'AYUNTAMIENTO DE HIRIBERRI / VILLANUEVA DE AEZKOA','AYUNTAMIENTO DE HIRIBERRI/VILLANUEVA DE AEZKOA',
    'AYUNTAMIENTO DE VILLANUEVA DE AEZKOA / HIRIBERRI','AYUNTAMIENTO DE VILLANUEVA DE AEZKOA/HIRIBERRI',
    'HIRIBERRIKO UDALA','UDALA DE HIRIBERRI','UDALA DE VILLANUEVA DE AEZKOA',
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
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'5df8d9b81aa5bee92ab2b597303d199972a55d48cffdf668bc3fa587f9b29090');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'75a7dc7df7197ca14e99231243cba454c755cfa5fa7455b325e9f1798d374c1c');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'d665a5d8573983b0e5b7b628804d2816d39c0819669527b5159723a3a35b6ce5');
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchSha256,'e920f8802d745d5b0ca4c9938535c3932c97beb97b286b887184f99e35da69ef');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'b39acdc44002d17e12bc1be931c2f7b2aaa9c6725f693cbf6909d00d79c2143a');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'05c2f3689e724cf27da9929b1a93f1719654fc7298e0b58861202c79de104a99');
  assert.equal(review?.ivapSearchVariants?.[6]?.activeSearchUrl,VILLANUEVA_DE_AEZKOA_HIRIBERRI_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,VILLANUEVA_DE_AEZKOA_HIRIBERRI_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[8]?.activeSearchSha256,'daa96b2f92de08cbebf73ce1309221302b356987b6770b760c004fee267a276c');
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'f8233ab7fe230c44f86f5481c8a311818b4ec8dc85742feeb7517bfb860c64d2');
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'abf9261b111e60cce2b14741164a380a94f95f8f3feb12597933e3f9413f2020');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'b62ad5e56ec9624237f5c398dece48b86dd1f570c3791199e765829ee48b2bc5');
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchUrl,HIRIBERRIKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchSha256,'ab2506a769ee537882e5630a034a5dd618cd6c6dcf8f4b67df755bc31ca313b5');
  assert.equal(review?.ivapSearchVariants?.[13]?.activeSearchUrl,UDALA_DE_HIRIBERRI_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[13]?.activeSearchSha256,'c65f6bd61ad693321e049b86ed36f210efe7d07cc05b865a86afc440494ce392');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,UDALA_DE_VILLANUEVA_DE_AEZKOA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'36989aa769c30815e02bbfc6217f9076a71735f75e54a83210508d492adc7eee');
  assert.equal(review?.ivapSearchVariants?.[14]?.allTimeSearchSha256,'310be8a1741264413acabd0af2ebf13c8c9171dd2a5b03f8d2ac6b05b68b62a7');

  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Convocatoria para la provisión del cargo de Juez de Paz sustituto en Villanueva de Aezkoa.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-para-la-provision-del-cargo-de-juez-de-paz-sustituto-en-villanueva-de-aezkoa/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'e279bb8ff4d105a377cedc6543ece063d815f7c5b8a4d06dceb4a10cdb64d276');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/villanueva_juez/es_def/data/es_r01d0pd14b3a191be5190bc61e6b97896e7e6c3a10');
  assert.equal(historical[0]?.dataSha256,'bbd7374643cea88e1bb5695aae3f77f7e59a6db0298efb5b52ba16b95ceaf3ba');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/20/86');
  assert.equal(historical[0]?.bulletinSha256,'9185f8256d0f64b73b0660ffcf7a03a12215ddcb68393056478f3056d7799727');
  assert.equal(historical[0]?.noticeCode,'L1500961');
  assert.equal(historical[0]?.publishedAt,'2015-01-30');
  assert.equal(historical[0]?.startDate,'2015-01-31');
  assert.equal(historical[0]?.endDate,'2015-02-18');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,0);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'12984d3baae9379ab5ff68f521066a245cfad5d8e847d1f64750c2291ac12f78');
  assert.equal(bon?.titleSearchSha256,'214f8c50dc697ab8ffb4775af4471906ed18e203191bc27f763cae7e3cb9ae14');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['HIRIBERRI',0],['VILLANUEVA DE AEZKOA',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['HIRIBERRI',0],['VILLANUEVA DE AEZKOA',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,0);
  assert.equal(bon?.municipalTitleNotices.length,0);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.match(bon?.note??'',/2015 Juez de Paz notice/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2560000');
  assert.equal(review?.directorySha256,'5b333fe4a28280e08529f8c21c5da262a33a87f9c1b7aba5a0136e44efd019d5');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.hiriberri-villanuevadeaezkoa.es/');
  assert.match(review?.municipalHomepageOutcome??'',/http-200/);
  assert.match(review?.municipalEmploymentListingNote??'',/38 pages/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-website scraper is added/);
  assert.equal(review?.electronicOfficeUrl,'https://hiriberri.tecsoluciones.es/sede-portal/home');
  assert.equal(review?.electronicOfficeOutcome,'http-403-cloudflare-attention-required');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://hiriberri.tecsoluciones.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'3073d1e371afb3271c7666148766fedc5145f7d8440f7114062db79b7bd58add');
  assert.match(review?.electronicOfficeRobotsNote??'',/allows \/ for User-agent/);
});

test('Hiriberri accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseHiriberriSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseHiriberriSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseHiriberriSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseHiriberriSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'HIRIBERRI','VILLANUEVA DE AEZKOA',
    'AYUNTAMIENTO DE HIRIBERRI','AYUNTAMIENTO DE VILLANUEVA DE AEZKOA',
    'HIRIBERRI / VILLANUEVA DE AEZKOA','HIRIBERRI/VILLANUEVA DE AEZKOA',
    'VILLANUEVA DE AEZKOA / HIRIBERRI','VILLANUEVA DE AEZKOA/HIRIBERRI',
    'AYUNTAMIENTO DE HIRIBERRI / VILLANUEVA DE AEZKOA','AYUNTAMIENTO DE HIRIBERRI/VILLANUEVA DE AEZKOA',
    'AYUNTAMIENTO DE VILLANUEVA DE AEZKOA / HIRIBERRI','AYUNTAMIENTO DE VILLANUEVA DE AEZKOA/HIRIBERRI',
    'HIRIBERRIKO UDALA','UDALA DE HIRIBERRI','UDALA DE VILLANUEVA DE AEZKOA',
    'Ayuntamiento de Hiriberri','Villanueva de Aezkoa (Navarra)','Ayuntamiento de Villanueva de Aezkoa (Navarra)',
    'Hiriberriko Udala','Udala de Hiriberri','Ayuntamiento de la Villa de Hiriberri',
  ])
    assert.equal(parseHiriberriSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Junta General del Valle de Aezkoa','Hiriberri Arakil','Concejo de Hiriberri Arakil',
    'Hiriberri-Artzibar / Villanueva de Arce','Villanueva de Arce / Hiriberri-Artzibar',
    'Hiriberri-Longida / Villanueva de Lónguida','Concejo de Hiriberri',
    'Mancomunidad de Residuos Sólidos Urbanos Bidausi','Mancomunidad de Servicios Sociales Auñamendi',
    'Ayuntamiento de Orbara','Orbara','Ayuntamiento de Orbaizeta','Ayuntamiento de Aribe',
    'Agrupación de Ayuntamientos de Aezkoa','Hiriberri de Otro','Villanueva de Aezkoa de Otro',
    'Ayuntamiento de Otro','Hiriberri / Otro',
  ])
    assert.throws(()=>parseHiriberriSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Hiriberri maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseHiriberriSearch(cardAdmin())[0];
  const call=parseHiriberriDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'hiriberri');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Hiriberri / Villanueva de Aezkoa');
  assert.equal(call.location,'Hiriberri / Villanueva de Aezkoa');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/20/Anuncio-86/','bases'],
    ['https://www.hiriberri-villanuevadeaezkoa.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseHiriberriDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseHiriberriDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Junta General del Valle de Aezkoa','Hiriberri Arakil','Concejo de Hiriberri Arakil',
    'Hiriberri-Artzibar / Villanueva de Arce','Hiriberri-Longida / Villanueva de Lónguida',
    'Concejo de Hiriberri','Ayuntamiento de Orbara','Hiriberri de Otro','Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseHiriberriDetail(detailStructured(offerer),listing,now),offerer);
});

test('Hiriberri keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseHiriberriSearch(cardLegacy())[0];
  const mismatched=parseHiriberriDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa');
  assert.equal(mismatched.organization,'Ayuntamiento de Hiriberri / Villanueva de Aezkoa');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseHiriberriDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseHiriberriDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseHiriberriSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE VILLANUEVA DE AEZKOA (Hiriberri - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseHiriberriDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseHiriberriDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Hiriberri / Villanueva de Aezkoa',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeHiriberriCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeHiriberriCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Hiriberri rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeHiriberri(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Hiriberri accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(HIRIBERRI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeHiriberri(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [HIRIBERRI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...HIRIBERRI_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeHiriberri(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
