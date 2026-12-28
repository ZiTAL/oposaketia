import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ZIZUR_MAYOR_IVAP_SEARCH,
  ZIZUR_NAGUSIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_MAYOR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_IVAP_SEARCH,
  ZIZUR_MAYOR_ZIZUR_NAGUSIA_IVAP_SEARCH,
  ZIZUR_MAYOR_ZIZUR_NAGUSIA_UNSPACED_IVAP_SEARCH,
  ZIZUR_NAGUSIA_ZIZUR_MAYOR_IVAP_SEARCH,
  ZIZUR_NAGUSIA_ZIZUR_MAYOR_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_MAYOR_ZIZUR_NAGUSIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_MAYOR_ZIZUR_NAGUSIA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_ZIZUR_MAYOR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_ZIZUR_MAYOR_UNSPACED_IVAP_SEARCH,
  ZIZUR_NAGUSIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ZIZUR_MAYOR_IVAP_SEARCH,
  UDALA_DE_ZIZUR_NAGUSIA_IVAP_SEARCH,
  ZIZUR_MAYOR_IVAP_SEARCHES,
  parseZizurMayorSearch,
  parseZizurMayorDetail,
  dedupeZizurMayorCalls,
  scrapeZizurMayor,
} from '../scripts/scrapers/zizur-mayor';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnico-juventud-zizur-mayor/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/251/22';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2024/231/Anuncio-15/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/zizur_juventud/es_def/adjuntos/Temario_Zizur.pdf';
const municipalBasesHttp='http://sedeelectronica.zizurmayor.es/media/2027/01/bases.pdf#page=2';
const municipalBasesHttp2='http://www.zizurmayor.es/wp-content/uploads/2026/12/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='17/12/2026 - 06/01/2027',offerer='AYUNTAMIENTO DE ZIZUR MAYOR')=>card(
  callUrl,
  '1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor',
  `1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor Ofertante: ${offerer} (Zizur Mayor - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor',
  '1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor Ofertante: Ayuntamiento de Zizur Mayor (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ZIZUR MAYOR')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor')+
  field('Puesto','Técnico/a de juventud y participación ciudadana')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','B')+
  field('Titulación','Título de Graduado en ESO o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: C1, preceptivo.')+
  field('Otros requisitos','Solicitud telemática en la sede electrónica municipal.')+
  field('Presencial','Las instancias se presentarán telemáticamente durante 20 días naturales desde la publicación en el BON.')+
  field('Plazo','06/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${municipalBasesHttp2}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Zizur Mayor'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Título de Graduado en ESO o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Técnico/a de Juventud por concurso-oposición.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Zizur Mayor IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  const urls=[
    ZIZUR_MAYOR_IVAP_SEARCH,ZIZUR_NAGUSIA_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZIZUR_MAYOR_IVAP_SEARCH,AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_IVAP_SEARCH,
    ZIZUR_MAYOR_ZIZUR_NAGUSIA_IVAP_SEARCH,ZIZUR_MAYOR_ZIZUR_NAGUSIA_UNSPACED_IVAP_SEARCH,
    ZIZUR_NAGUSIA_ZIZUR_MAYOR_IVAP_SEARCH,ZIZUR_NAGUSIA_ZIZUR_MAYOR_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZIZUR_MAYOR_ZIZUR_NAGUSIA_IVAP_SEARCH,AYUNTAMIENTO_DE_ZIZUR_MAYOR_ZIZUR_NAGUSIA_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_ZIZUR_MAYOR_IVAP_SEARCH,AYUNTAMIENTO_DE_ZIZUR_NAGUSIA_ZIZUR_MAYOR_UNSPACED_IVAP_SEARCH,
    ZIZUR_NAGUSIKO_UDALA_IVAP_SEARCH,UDALA_DE_ZIZUR_MAYOR_IVAP_SEARCH,UDALA_DE_ZIZUR_NAGUSIA_IVAP_SEARCH,
  ];
  const labels=[
    'ZIZUR%20MAYOR','ZIZUR%20NAGUSIA',
    'AYUNTAMIENTO%20DE%20ZIZUR%20MAYOR','AYUNTAMIENTO%20DE%20ZIZUR%20NAGUSIA',
    'ZIZUR%20MAYOR%20%2F%20ZIZUR%20NAGUSIA','ZIZUR%20MAYOR%2FZIZUR%20NAGUSIA',
    'ZIZUR%20NAGUSIA%20%2F%20ZIZUR%20MAYOR','ZIZUR%20NAGUSIA%2FZIZUR%20MAYOR',
    'AYUNTAMIENTO%20DE%20ZIZUR%20MAYOR%20%2F%20ZIZUR%20NAGUSIA','AYUNTAMIENTO%20DE%20ZIZUR%20MAYOR%2FZIZUR%20NAGUSIA',
    'AYUNTAMIENTO%20DE%20ZIZUR%20NAGUSIA%20%2F%20ZIZUR%20MAYOR','AYUNTAMIENTO%20DE%20ZIZUR%20NAGUSIA%2FZIZUR%20MAYOR',
    'ZIZUR%20NAGUSIKO%20UDALA','UDALA%20DE%20ZIZUR%20MAYOR','UDALA%20DE%20ZIZUR%20NAGUSIA',
  ];
  assert.equal(ZIZUR_MAYOR_IVAP_SEARCHES.length,15);
  assert.deepEqual([...ZIZUR_MAYOR_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.equal(new URL(url).hostname,'www.ivap.euskadi.eus');
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('zizur-mayor'));
  const source=sources.find(item=>item.id==='zizur-mayor');
  assert.equal(source?.url,ZIZUR_MAYOR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publiko bilaketa/);
  assert.match(source?.coverage??'',/Cizur \/ Zizur Zendea.*Zizurkil/);
  assert.match(source?.coverage??'',/ZIZUR NAGUSIKO UDALA/);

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
      officialVerifiedCalls?:{title:string;status:string;deadline?:string;detailUrl?:string;detailSha256?:string;dataUrl?:string;dataSha256?:string;bulletinUrl?:string;bulletinSha256?:string;noticeCode?:string;publishedAt?:string;note:string}[];
      municipalListingReview?:{ofertaCategoryFeedLastBuildDate?:string;bolsaCategoryFeedLastBuildDate?:string;outcome?:string;note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-907');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['navarra','lanbide','zizur-mayor']);
  assert.equal(entry?.officialEmploymentUrl,ZIZUR_MAYOR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabost babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/t[eé]cnico\/a de juventud/);
  assert.match(entry?.note??'',/2027ko urtarrilaren 6a|6 January 2027/);
  assert.match(entry?.note??'',/connected-partial/);

  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,ZIZUR_MAYOR_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ZIZUR_MAYOR_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['zizur-mayor']);
  assert.match(review?.priorReview??'',/2026-12-04T01:09:06Z/);
  assert.match(review?.priorReview??'',/official-notice-board-robots-disallowed/);
  assert.match(review?.priorReview??'',/2026-12-21T14:06:00Z/);
  assert.match(review?.priorReview??'',/historical-call-verified-no-recurring-scraper/);
  assert.match(review?.priorReview??'',/2022\/119\/17/);
  assert.match(review?.note??'',/fifteen exact sponsor labels/);
  assert.match(review?.note??'',/Cizur \/ Zizur Zendea.*Zizurkil/);
  assert.match(review?.note??'',/BON 2026\/251\/22/);
  assert.match(review?.note??'',/L2615130/);
  assert.match(review?.note??'',/BON 2026\/231\/22/);
  assert.match(review?.note??'',/L2614088/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ZIZUR_MAYOR_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'a9fc5c68f2854147c2a82bb36e84df4955c724cace46e14b2974af9be3a358c9');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ZIZUR%20MAYOR;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'550cafa2396739a9580f49e3ede16e67d8fc4a1e9665720180c61c79e1b81d30');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,15);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ZIZUR MAYOR','ZIZUR NAGUSIA','AYUNTAMIENTO DE ZIZUR MAYOR','AYUNTAMIENTO DE ZIZUR NAGUSIA',
    'ZIZUR MAYOR / ZIZUR NAGUSIA','ZIZUR MAYOR/ZIZUR NAGUSIA','ZIZUR NAGUSIA / ZIZUR MAYOR','ZIZUR NAGUSIA/ZIZUR MAYOR',
    'AYUNTAMIENTO DE ZIZUR MAYOR / ZIZUR NAGUSIA','AYUNTAMIENTO DE ZIZUR MAYOR/ZIZUR NAGUSIA',
    'AYUNTAMIENTO DE ZIZUR NAGUSIA / ZIZUR MAYOR','AYUNTAMIENTO DE ZIZUR NAGUSIA/ZIZUR MAYOR',
    'ZIZUR NAGUSIKO UDALA','UDALA DE ZIZUR MAYOR','UDALA DE ZIZUR NAGUSIA',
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
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'a9fc5c68f2854147c2a82bb36e84df4955c724cace46e14b2974af9be3a358c9');
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchSha256,'550cafa2396739a9580f49e3ede16e67d8fc4a1e9665720180c61c79e1b81d30');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'b2dd553a851b9afcb33f5d959f238245c49c700d16f8aa9c4dcb1da661e2605c');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1056528d66a6f8324e40be14b8836d135329245f69d365c4242889c0b9cff2c8');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'9d065b33405092f7161ae9878c13a234fc404e8c60a36686a49cca11e89ee525');
  assert.equal(review?.ivapSearchVariants?.[2]?.allTimeSearchSha256,'7bb4c78a48ab6bfc877892b33df40f590581fc57e4eb4d093079050e6d925764');
  assert.equal(review?.ivapSearchVariants?.[4]?.activeSearchSha256,'f4a8bff7a7d6507cfa5a8f7924e692d5a5c7243172a40a01874096d203187523');
  assert.equal(review?.ivapSearchVariants?.[9]?.activeSearchSha256,'1f41a1670e04a73fe8c1fdbe187dd5a8fdd8b3cd5e8ca481ebd275e78f86de76');
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'fd22d874a582e82c03063d0276298a8650d4214096632109736079dad1aadd10');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'3dda346b11efd820054f4a01406ff2c91d04ecba1569327c75017ba43f63b949');
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchUrl,ZIZUR_NAGUSIKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[12]?.activeSearchSha256,'100ccee034b9c59b3a38a2493abb5c64f53e5e1dea3178de0ead4555ff2604f3');
  assert.equal(review?.ivapSearchVariants?.[13]?.activeSearchSha256,'e36c9d305e0f114177e163a9298011489416e51600d8e379f29d2b7f8c08faf5');
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchUrl,UDALA_DE_ZIZUR_NAGUSIA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[14]?.activeSearchSha256,'c2f4981ea565e1453e088d6e89fdbbe20535537c4645c7189e19bff502855324');
  assert.equal(review?.ivapSearchVariants?.[14]?.allTimeSearchSha256,'4446192e5ab1e4b2b398a0e178906b300ea158c4783c53b83aee77012aabab14');

  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,20);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const verified=review?.officialVerifiedCalls??[];
  assert.equal(verified.length,2);
  assert.equal(verified[0]?.title,'1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor');
  assert.equal(verified[0]?.status,'Abierta');
  assert.equal(verified[0]?.deadline,'2027-01-06');
  assert.equal(verified[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/251/22');
  assert.equal(verified[0]?.bulletinSha256,'099e3537879331c7aed7de8c8b7566ae005530cb308b9813f9bc8a16be263c65');
  assert.equal(verified[0]?.noticeCode,'L2615130');
  assert.equal(verified[0]?.publishedAt,'2026-12-17');
  assert.equal(verified[0]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1797495495453/es_def/index.shtml');
  assert.equal(verified[0]?.detailSha256,'56e63a971760b491133717161afda57dc00cf9720530a7b17e361aadd132deff');
  assert.equal(verified[0]?.dataUrl,'https://www.gazteaukera.euskadi.eus/contenidos/empleo_publico/empleo_publico_1797495495453/es_def/data/es_r01dtpd1a283149b3c1cd0f4684231f07dd56b8651');
  assert.equal(verified[0]?.dataSha256,'2d52be3268cd36346520238f5b4df449dcaf3c05238d7687530c0e3f2d4ee0cf');
  assert.match(verified[0]?.note??'',/profesor\/a de Violín/i);
  assert.match(verified[0]?.note??'',/level B/);
  assert.match(verified[0]?.note??'',/euskera C1/i);
  assert.match(verified[0]?.note??'',/twenty natural days/);
  assert.equal(verified[1]?.title,'Concurso-oposición de un puesto de trabajo de profesor/a de Violín en régimen laboral fijo mediante contrato de relevo');
  assert.equal(verified[1]?.status,'Cerrada');
  assert.equal(verified[1]?.deadline,'2026-12-09');
  assert.equal(verified[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/231/22');
  assert.equal(verified[1]?.bulletinSha256,'f7ad8ad2359ca35b8965a62dff6a217b6fb61b4302afd0cf2a97505553bd4e9a');
  assert.equal(verified[1]?.noticeCode,'L2614088');
  assert.equal(verified[1]?.publishedAt,'2026-11-19');
  assert.match(verified[1]?.note??'',/profesor\/a de Piano/i);

  const municipal=review?.municipalListingReview;
  assert.equal(municipal?.ofertaCategoryFeedLastBuildDate,'2023-12-21T10:00:51Z');
  assert.equal(municipal?.bolsaCategoryFeedLastBuildDate,'2024-10-11T10:54:13Z');
  assert.equal(municipal?.outcome,'no-accessible-current-selection-documents');
  assert.match(municipal?.note??'',/Bolsa de Empleo category/);
  assert.match(municipal?.note??'',/title-only/);
  assert.match(municipal?.note??'',/robots\.txt disallows/);
});

test('Zizur Mayor accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseZizurMayorSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseZizurMayorSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseZizurMayorSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseZizurMayorSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor',1,'2026-12-17','2027-01-06']);
  for(const offerer of [
    'ZIZUR MAYOR','ZIZUR NAGUSIA','AYUNTAMIENTO DE ZIZUR MAYOR','AYUNTAMIENTO DE ZIZUR NAGUSIA',
    'ZIZUR MAYOR / ZIZUR NAGUSIA','ZIZUR MAYOR/ZIZUR NAGUSIA','ZIZUR NAGUSIA / ZIZUR MAYOR','ZIZUR NAGUSIA/ZIZUR MAYOR',
    'AYUNTAMIENTO DE ZIZUR MAYOR / ZIZUR NAGUSIA','AYUNTAMIENTO DE ZIZUR MAYOR/ZIZUR NAGUSIA',
    'AYUNTAMIENTO DE ZIZUR NAGUSIA / ZIZUR MAYOR','AYUNTAMIENTO DE ZIZUR NAGUSIA/ZIZUR MAYOR',
    'Ayuntamiento de Zizur Mayor','Zizur Mayor (Navarra)','Ayuntamiento de Zizur Mayor (Navarra)',
    'Zizur Nagusiko Udala','Udala de Zizur Mayor','Udala de Zizur Nagusia','Ayuntamiento de la Villa de Zizur Mayor',
  ])
    assert.equal(parseZizurMayorSearch(cardAdmin('abierto','17/12/2026 - 06/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Cizur','Zizur Zendea','Cendea de Cizur','Ayuntamiento de Cizur','Zizurkil','Ayuntamiento de Zizurkil',
    'Concejo de Zizur Mayor','Mancomunidad de la Comarca de Pamplona','Mancomunidad de Servicios Sociales',
    'Agrupación de Ayuntamientos de Zizur','Valle de Zizur','Zizur Mayor de Otro','Ayuntamiento de Otro','Zizur / Otro',
  ])
    assert.throws(()=>parseZizurMayorSearch(cardAdmin('abierto','17/12/2026 - 06/01/2027',offerer)),offerer);
});

test('Zizur Mayor maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseZizurMayorSearch(cardAdmin())[0];
  const call=parseZizurMayorDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'zizur-mayor');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Zizur Mayor / Zizur Nagusia');
  assert.equal(call.location,'Zizur Mayor / Zizur Nagusia');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-06');
  assert.equal(call.status,'Abierta');
  assert.equal(call.group,'B');
  assert.match(call.educationText,/ESO/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/C1/i);
  assert.match(call.requirements.join(' '),/telemáticamente/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2024/231/Anuncio-15/','bases'],
    ['https://sedeelectronica.zizurmayor.es/media/2027/01/bases.pdf','bases'],
    ['https://www.zizurmayor.es/wp-content/uploads/2026/12/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseZizurMayorDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Cerrada');
  assert.equal(parseZizurMayorDetail(detailStructured(),listing,'2026-10-10T00:00:00Z').status,'Próximamente');
  for(const offerer of [
    'Cizur','Zizur Zendea','Cendea de Cizur','Ayuntamiento de Cizur','Zizurkil','Ayuntamiento de Zizurkil',
    'Concejo de Zizur Mayor','Mancomunidad de la Comarca de Pamplona','Agrupación de Ayuntamientos de Zizur',
    'Zizur Mayor de Otro','Ayuntamiento de Otro','Zizur / Otro',
  ])
    assert.throws(()=>parseZizurMayorDetail(detailStructured(offerer),listing,now),offerer);
});

test('Zizur Mayor keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseZizurMayorSearch(cardLegacy())[0];
  const mismatched=parseZizurMayorDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Zizur Mayor'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor');
  assert.equal(mismatched.organization,'Ayuntamiento de Zizur Mayor / Zizur Nagusia');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseZizurMayorDetail(legacyDetail({heading:'1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseZizurMayorDetail(legacyDetail({heading:'1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseZizurMayorSearch(card(
    callUrl,
    '1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor',
    '1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor Ofertante: AYUNTAMIENTO DE ZIZUR MAYOR (Zizur Mayor - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseZizurMayorDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseZizurMayorDetail(legacyDetail({heading:'1 plaza de técnico/a de juventud en el Ayuntamiento de Zizur Mayor',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeZizurMayorCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeZizurMayorCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Zizur Mayor rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeZizurMayor(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Zizur Mayor accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ZIZUR_MAYOR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeZizurMayor(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ZIZUR_MAYOR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ZIZUR_MAYOR_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeZizurMayor(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['1 plaza de técnico/a de juventud, en el Ayuntamiento de Zizur Mayor',1,'Abierta']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
