import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GUESALAZ_IVAP_SEARCH,
  GUESALAZ_UNACCENTED_IVAP_SEARCH,
  GESALATZ_IVAP_SEARCH,
  GUESALAZ_GESALATZ_IVAP_SEARCH,
  GUESALAZ_GESALATZ_UNSPACED_IVAP_SEARCH,
  GUESALAZ_UNACCENTED_GESALATZ_IVAP_SEARCH,
  GUESALAZ_UNACCENTED_GESALATZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GESALATZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_GESALATZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_GESALATZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_GESALATZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_GESALATZ_UNSPACED_IVAP_SEARCH,
  GUESALAZKO_UDALA_IVAP_SEARCH,
  GESALATZKO_UDALA_IVAP_SEARCH,
  GESALATZKO_UDALA_EUSKARA_IVAP_SEARCH,
  UDALA_DE_GUESALAZ_IVAP_SEARCH,
  UDALA_DE_GUESALAZ_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_GESALATZ_IVAP_SEARCH,
  GUESALAZ_IVAP_SEARCHES,
  parseGuesalazSearch,
  parseGuesalazDetail,
  dedupeGuesalazCalls,
  scrapeGuesalaz,
} from '../scripts/scrapers/guesalaz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-guesalaz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/215/Anuncio-21/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/guesalaz_aux_adm/es_def/adjuntos/Temario_Guesalaz.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GUESÁLAZ')=>card(
  callUrl,
  'Peón/peona de servicios múltiples',
  `Peón/peona de servicios múltiples Ofertante: ${offerer} (Guesálaz/Gesalatz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón/peona en el Ayuntamiento de Guesálaz',
  '1 plaza de peón/peona en el Ayuntamiento de Guesálaz Ofertante: Ayuntamiento de Guesálaz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (08/08/2024 - 07/09/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GUESÁLAZ')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón/peona de servicios múltiples')+
  field('Puesto','Peón/peona de servicios múltiples')+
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
  `<a href="${basesHttp}">Bases</a><a href="https://sedeelectronica.guesalaz.es/media/2027/01/bases.pdf#page=2">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Guesálaz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón/peona de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'07/09/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Guesálaz / Gesalatz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GUESALAZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GUESALAZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUES%C3%81LAZ,rrhhEndDate/);
  assert.match(GUESALAZ_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESALAZ,rrhhEndDate/);
  assert.match(GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.GESALATZ,rrhhEndDate/);
  assert.match(GUESALAZ_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUES%C3%81LAZ%20%2F%20GESALATZ,rrhhEndDate/);
  assert.match(GUESALAZ_GESALATZ_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUES%C3%81LAZ%2FGESALATZ,rrhhEndDate/);
  assert.match(GUESALAZ_UNACCENTED_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESALAZ%20%2F%20GESALATZ,rrhhEndDate/);
  assert.match(GUESALAZ_UNACCENTED_GESALATZ_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESALAZ%2FGESALATZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUES%C3%81LAZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESALAZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GESALATZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUES%C3%81LAZ%20%2F%20GESALATZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_GESALATZ_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUES%C3%81LAZ%2FGESALATZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESALAZ%20%2F%20GESALATZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GUESALAZ_UNACCENTED_GESALATZ_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GUESALAZ%2FGESALATZ,rrhhEndDate/);
  assert.match(GUESALAZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GUESALAZKO%20UDALA,rrhhEndDate/);
  assert.match(GESALATZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GESALATZKO%20UDALA,rrhhEndDate/);
  assert.match(GESALATZKO_UDALA_EUSKARA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GESALATZEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GUESALAZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GUES%C3%81LAZ,rrhhEndDate/);
  assert.match(UDALA_DE_GUESALAZ_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GUESALAZ,rrhhEndDate/);
  assert.match(UDALA_DE_GESALATZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GESALATZ,rrhhEndDate/);
  assert.equal(GUESALAZ_IVAP_SEARCHES.length,20);
  assert.ok(recurringSourceIds.includes('guesalaz'));
  const source=sources.find(item=>item.id==='guesalaz');
  assert.equal(source?.url,GUESALAZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad Andia/);
  assert.match(source?.coverage??'',/Salinas de Oro/);
  assert.match(source?.coverage??'',/GESALATZEKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      directoryUrl?:string;directorySha256?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-120');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('guesalaz'));
  assert.equal(entry?.officialEmploymentUrl,GUESALAZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GUESALAZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GUESALAZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['guesalaz']);
  assert.match(review?.priorReview??'',/2026-12-01T02:06:21Z/);
  assert.match(review?.priorReview??'',/historical-official-call-https-unavailable/);
  assert.match(review?.priorReview??'',/e170d5dc1aa5dfcbc75416391a0dbd724e27c9b29c7c57bf1ac0f34eb2d25ccb/);
  assert.match(review?.priorReview??'',/d4aba4439646e8d977f0517663b904a5ff5c60846f986ef6671d8b08627dc43e/);
  assert.match(review?.priorReview??'',/d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600/);
  assert.match(review?.note??'',/20 exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro/);
  assert.match(review?.note??'',/Mancomunidad Andia/);
  assert.match(review?.note??'',/six rows mentioning Guesálaz\/Gesalatz/);
  assert.match(review?.note??'',/2024\/162\/11/);
  assert.match(review?.note??'',/L2411108/);
  assert.match(review?.note??'',/BON 2024\/90\/28/);
  assert.match(review?.note??'',/P3111900A/);
  assert.match(review?.note??'',/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GUESALAZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'1dfa326c984133b6618fd72083dd445b2b0d625757231313fe5d5d87ce034108');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GUES%C3%81LAZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a8d2349eeac2120d60bb8db4f23a38f57088c17c2bb6ac802b3fe14139bcb8be');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,20);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GUESÁLAZ','GUESALAZ','GESALATZ',
    'GUESÁLAZ / GESALATZ','GUESÁLAZ/GESALATZ','GUESALAZ / GESALATZ','GUESALAZ/GESALATZ',
    'AYUNTAMIENTO DE GUESÁLAZ','AYUNTAMIENTO DE GUESALAZ','AYUNTAMIENTO DE GESALATZ',
    'AYUNTAMIENTO DE GUESÁLAZ / GESALATZ','AYUNTAMIENTO DE GUESÁLAZ/GESALATZ',
    'AYUNTAMIENTO DE GUESALAZ / GESALATZ','AYUNTAMIENTO DE GUESALAZ/GESALATZ',
    'GUESALAZKO UDALA','GESALATZKO UDALA','GESALATZEKO UDALA',
    'UDALA DE GUESÁLAZ','UDALA DE GUESALAZ','UDALA DE GESALATZ',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchUrl,GUESALAZ_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchUrl,review?.ivapAllTimeSearchUrl);
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'f94d09c9bc72430cb94355b987ef008c09e787794a65185e8efedb3571688b89');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'f13920cc94de1ed4c9fa92ccf04cadd8a47906ecdd13810bef689d20c0920a76');
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchSha256,'9d327195959bfe9b1fb4d091f6d326c7a36ab5b1db683fcc02493f0ab1834901');
  assert.equal(review?.ivapSearchVariants?.[19]?.allTimeSearchSha256,'3eddd0bb6957b3158e9c7282db07d89327a9421e3161a76e0086c4e647b0c6f3');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,6);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,5);
  assert.deepEqual(historical.map(row=>[row.year,row.title,row.startDate,row.endDate]),[
    [2013,'Eleccion Sustituto de Juez de Paz','2013-11-07','2013-11-25'],
    [2014,'Vacante Juez de Paz en Guesalaz.','2014-06-13','2014-06-30'],
    [2018,'Juez de Paz del Municipio de Guesálaz','2018-01-22','2018-02-09'],
    [2022,'Puesto de trabajo de peón/peona en el Ayuntamiento de Guesálaz','2022-03-24','2022-04-03'],
    [2024,'1 plaza de peón/peona en el Ayuntamiento de Guesálaz','2024-08-08','2024-09-07'],
  ]);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/eleccion-sustituto-de-juez-de-paz/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'f58a8b29400ea55fe3a7181a37f53516b4355bf1dfe4ac3233c60191562b9a16');
  assert.equal(historical[0]?.dataSha256,'280adcf486ffa9fad8c8ad9654aac3846f54a1b41fb187101e6959a2fc62fe12');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/215/21');
  assert.equal(historical[0]?.bulletinSha256,'6707adedb52425cf4a1435e3ce6b1b274b0201ff3bdaf6fd9e9a45cf7ff215db');
  assert.match(historical[0]?.note??'',/L1315170/);
  assert.match(historical[1]?.note??'',/L1408378/);
  assert.match(historical[2]?.note??'',/L1715159/);
  assert.match(historical[3]?.note??'',/L2203978/);
  assert.match(historical[4]?.note??'',/L2411108/);
  assert.match(historical[4]?.note??'',/thirty-calendar-day/);
  assert.equal(historical[4]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1723132118350/es_def/index.shtml');
  assert.equal(historical[4]?.dataSha256,'49ccfad96c441fc9d830940ea188aaaf46f42619cd9066c303cb337174ffad4a');
  assert.equal(historical[4]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/162/11');
  assert.equal(historical[4]?.bulletinSha256,'fbcc59968c8f441a3874d9fedf6bde223e99cf9ab4a45aca1a45eab24f62aa13');
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2170');
  assert.equal(review?.directorySha256,'d59356e21958690778a05a05090ffa820389c9892a628f720d816563d97ff002');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.guesalaz.es/');
  assert.equal(review?.electronicOfficeOutcome,'municipal-sede-identifies-guesalaz-tablon-disallowed');
  assert.equal(review?.electronicOfficeSha256,'308d37cb2c423cc5a37f1f9fa8b1fbd06dc649c150041dbbc58832ba710b16ea');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.guesalaz.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Guesálaz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGuesalazSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGuesalazSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGuesalazSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGuesalazSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón/peona de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GUESÁLAZ',
    'GUESALAZ',
    'GESALATZ',
    'GUESÁLAZ / GESALATZ',
    'GUESÁLAZ/GESALATZ',
    'GUESALAZ / GESALATZ',
    'GUESALAZ/GESALATZ',
    'AYUNTAMIENTO DE GUESÁLAZ',
    'AYUNTAMIENTO DE GUESALAZ',
    'AYUNTAMIENTO DE GESALATZ',
    'AYUNTAMIENTO DE GUESÁLAZ / GESALATZ',
    'AYUNTAMIENTO DE GUESÁLAZ/GESALATZ',
    'AYUNTAMIENTO DE GUESALAZ / GESALATZ',
    'AYUNTAMIENTO DE GUESALAZ/GESALATZ',
    'GUESALAZKO UDALA',
    'GESALATZKO UDALA',
    'GESALATZEKO UDALA',
    'GESALAZKO UDALA',
    'UDALA DE GUESÁLAZ',
    'UDALA DE GUESALAZ',
    'UDALA DE GESALATZ',
    'Ayuntamiento de Guesálaz',
    'Ayuntamiento de Gesalatz',
    'Ayuntamiento Villa de Guesálaz',
    'Ayuntamiento de la Villa de Guesálaz',
    'Ayuntamiento del Valle de Guesálaz',
    'Ayuntamiento del Valle de Guesálaz / Gesalatz',
    'Guesálaz (Navarra)',
    'Guesálaz / Gesalatz (Navarra)',
    'Gesalatz (Navarra)',
    'Ayuntamiento de Guesálaz (Navarra)',
    'Gesalatzeko Udala',
    'Guesalazko Udala',
    'Gesalazko Udala',
  ])
    assert.equal(parseGuesalazSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro',
    'Agrupación de Ayuntamientos de Guesálaz y Salinas de Oro',
    'Bolsa de empleo: auxiliar administrativo/a: Agrupación de Ayuntamientos de Guesálaz y Salinas de Oro',
    'Salinas de Oro',
    'Mancomunidad Andia',
    'Mancomunidad de Servicios Sociales de Base zona Guesálaz',
    'Mancomunidad de Servicios Sociales de Base',
    'Concejo de Muez',
    'Concejo de Guesálaz',
    'Junta General del Valle de Salazar',
    'Esparza de Salazar',
    'Güesa',
    'Gallués',
    'Guesálaz del Campo',
    'Ayuntamiento de Guesálaz de Otro',
    'Guesálaz / Otro',
    'Ayuntamiento de Otro',
    'Sangüesa',
    'Sangüesa (Navarra)',
    'Ayuntamiento de Sangüesa',
  ])
    assert.throws(()=>parseGuesalazSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Guesálaz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGuesalazSearch(cardAdmin())[0];
  const call=parseGuesalazDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'guesalaz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Guesálaz / Gesalatz');
  assert.equal(call.location,'Guesálaz / Gesalatz');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón/peona de servicios múltiples');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/215/Anuncio-21/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('sedelectronica')||doc.url===callUrl),false);
  assert.equal(parseGuesalazDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGuesalazDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro',
    'Salinas de Oro',
    'Mancomunidad Andia',
    'Mancomunidad de Servicios Sociales de Base',
    'Concejo de Muez',
    'Concejo de Guesálaz',
    'Junta General del Valle de Salazar',
    'Ayuntamiento de Guesálaz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGuesalazDetail(detailStructured(offerer),listing,now),offerer);
});

test('Guesálaz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGuesalazSearch(cardLegacy())[0];
  const mismatched=parseGuesalazDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Guesálaz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón/peona en el Ayuntamiento de Guesálaz');
  assert.equal(mismatched.organization,'Ayuntamiento de Guesálaz / Gesalatz');
  assert.equal(mismatched.deadline,'2024-09-07');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGuesalazDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Guesálaz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGuesalazDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Guesálaz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGuesalazSearch(card(
    callUrl,
    'Peón/peona de servicios múltiples',
    'Peón/peona de servicios múltiples Ofertante: AYUNTAMIENTO DE GUESÁLAZ (Guesálaz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (08/08/2024 - 07/09/2024)',
  ))[0];
  const sameStructured=parseGuesalazDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGuesalazDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Guesálaz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGuesalazCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGuesalazCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Guesálaz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGuesalaz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Guesálaz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GUESALAZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGuesalaz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GUESALAZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...GUESALAZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGuesalaz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón/peona de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
