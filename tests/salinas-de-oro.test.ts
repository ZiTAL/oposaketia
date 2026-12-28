import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  SALINAS_DE_ORO_IVAP_SEARCH,
  JAITZ_IVAP_SEARCH,
  SALINAS_DE_ORO_JAITZ_IVAP_SEARCH,
  SALINAS_DE_ORO_JAITZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALINAS_DE_ORO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_JAITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALINAS_DE_ORO_JAITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_SALINAS_DE_ORO_JAITZ_UNSPACED_IVAP_SEARCH,
  SALINAS_DE_OROKO_UDALA_IVAP_SEARCH,
  JAITZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_SALINAS_DE_ORO_IVAP_SEARCH,
  UDALA_DE_JAITZ_IVAP_SEARCH,
  SALINAS_DE_ORO_IVAP_SEARCHES,
  parseSalinasDeOroSearch,
  parseSalinasDeOroDetail,
  dedupeSalinasDeOroCalls,
  scrapeSalinasDeOro,
} from '../scripts/scrapers/salinas-de-oro';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-salinas-de-oro/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/7/Anuncio-33/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/salinas_de_oro_peon/es_def/adjuntos/Temario_Salinas.pdf';
const municipalBases='https://sedeelectronica.salinasdeoro.es/media/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;
const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE SALINAS DE ORO / JAITZ')=>card(
  callUrl,
  'Peón/peona de servicios múltiples',
  `Peón/peona de servicios múltiples Ofertante: ${offerer} (Salinas De Oro/Jaitz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);
const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro',
  '1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro Ofertante: Ayuntamiento de Salinas de Oro (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (08/08/2024 - 07/09/2024)',
);
const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;
const detailStructured=(offerer='AYUNTAMIENTO DE SALINAS DE ORO / JAITZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBases}#page=2">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;
const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Salinas de Oro'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón/peona de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'07/09/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Salinas de Oro / Jaitz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(SALINAS_DE_ORO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'SALINAS%20DE%20ORO','JAITZ','SALINAS%20DE%20ORO%20%2F%20JAITZ','SALINAS%20DE%20ORO%2FJAITZ',
    'AYUNTAMIENTO%20DE%20SALINAS%20DE%20ORO','AYUNTAMIENTO%20DE%20JAITZ',
    'AYUNTAMIENTO%20DE%20SALINAS%20DE%20ORO%20%2F%20JAITZ','AYUNTAMIENTO%20DE%20SALINAS%20DE%20ORO%2FJAITZ',
    'SALINAS%20DE%20OROKO%20UDALA','JAITZKO%20UDALA','UDALA%20DE%20SALINAS%20DE%20ORO','UDALA%20DE%20JAITZ',
  ];
  const urls=[
    SALINAS_DE_ORO_IVAP_SEARCH,JAITZ_IVAP_SEARCH,SALINAS_DE_ORO_JAITZ_IVAP_SEARCH,SALINAS_DE_ORO_JAITZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SALINAS_DE_ORO_IVAP_SEARCH,AYUNTAMIENTO_DE_JAITZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_SALINAS_DE_ORO_JAITZ_IVAP_SEARCH,AYUNTAMIENTO_DE_SALINAS_DE_ORO_JAITZ_UNSPACED_IVAP_SEARCH,
    SALINAS_DE_OROKO_UDALA_IVAP_SEARCH,JAITZKO_UDALA_IVAP_SEARCH,
    UDALA_DE_SALINAS_DE_ORO_IVAP_SEARCH,UDALA_DE_JAITZ_IVAP_SEARCH,
  ];
  assert.equal(SALINAS_DE_ORO_IVAP_SEARCHES.length,12);
  assert.deepEqual([...SALINAS_DE_ORO_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('salinas-de-oro'));
  const source=sources.find(item=>item.id==='salinas-de-oro');
  assert.equal(source?.url,SALINAS_DE_ORO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro/);
  assert.match(source?.coverage??'',/JAITZKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      directoryUrl?:string;directorySha256?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;municipalEmploymentListingNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-214');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('salinas-de-oro'));
  assert.equal(entry?.officialEmploymentUrl,SALINAS_DE_ORO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamabi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,SALINAS_DE_ORO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,SALINAS_DE_ORO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['salinas-de-oro']);
  assert.match(review?.priorReview??'',/2026-12-21T15:05:36Z/);
  assert.match(review?.priorReview??'',/reusable-official-post-sitemap-http-only/);
  assert.match(review?.note??'',/twelve exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro/);
  assert.match(review?.note??'',/Juez de Paz/);
  assert.match(review?.note??'',/L1417678/);
  assert.match(review?.note??'',/L2406255/);
  assert.match(review?.note??'',/P3121400J/);
  assert.match(review?.note??'',/tablondeanuncios/);
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.equal(review?.ivapSearchOutcome,'explicit-empty-active-queries');
  assert.equal(review?.ivapActiveSearchUrl,SALINAS_DE_ORO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'e42259aca196dea80eb69911e3a527e74a5799b2c8f1f36db3594cb5a9c607a2');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m:documentLanguage.EQ.es,rrhhSponsor.EQ.SALINAS%20DE%20ORO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ba6031ce04cc1cde81e7b0d3c55ad1f26c90e7451f9002c9f70cf0d42dfa4905');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'SALINAS DE ORO','JAITZ','SALINAS DE ORO / JAITZ','SALINAS DE ORO/JAITZ',
    'AYUNTAMIENTO DE SALINAS DE ORO','AYUNTAMIENTO DE JAITZ',
    'AYUNTAMIENTO DE SALINAS DE ORO / JAITZ','AYUNTAMIENTO DE SALINAS DE ORO/JAITZ',
    'SALINAS DE OROKO UDALA','JAITZKO UDALA','UDALA DE SALINAS DE ORO','UDALA DE JAITZ',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'explicit-empty');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeSearchOutcome,'records');
  assert.equal(review?.ivapSearchVariants?.[0]?.allTimeFirstPageRecordCount,1);
  for(const variant of review?.ivapSearchVariants?.slice(1)??[]){
    assert.equal(variant.allTimeSearchOutcome,'explicit-empty');
    assert.equal(variant.allTimeFirstPageRecordCount,0);
  }
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2015,'Vacante de titular y sustituto de Juez de Paz de Salinas de Oro','2015-01-14','2015-01-30']);
  assert.equal(historical[0]?.detailSha256,'c938df229d2c62734c7817f81290701a9c7388d6ef52b892bbc4da24977b1021');
  assert.equal(historical[0]?.dataSha256,'515e12236fe20bb39c00fbbd1a334f3255fea1727c6395a058b209b3a4db3bb1');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/7/33');
  assert.equal(historical[0]?.bulletinSha256,'f985adfd1851155cb3a358326016a6fccdb7ad7013896e1bded65827567bdcee');
  assert.match(historical[0]?.note??'',/L1417678/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2140000');
  assert.equal(review?.directorySha256,'dd928b8dda698bea59794d4a9fe02f7c1b81e8eb9774fae4753f73a4aefad174');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.salinasdeoro.es/');
  assert.equal(review?.electronicOfficeOutcome,'municipal-sede-identifies-salinas-de-oro-jaitz-tablon-disallowed');
  assert.equal(review?.electronicOfficeSha256,'15dc1a7f0c9c8b2525d0e50d7acf8258594a0fecb3af8c8e0d41576943ed5c20');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.salinasdeoro.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Salinas de Oro / Jaitz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseSalinasDeOroSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSalinasDeOroSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseSalinasDeOroSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseSalinasDeOroSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón/peona de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'SALINAS DE ORO',
    'JAITZ',
    'SALINAS DE ORO / JAITZ',
    'SALINAS DE ORO/JAITZ',
    'Salinas de Oro / Jaitz',
    'Salinas De Oro/Jaitz',
    'Ayuntamiento de Salinas de Oro',
    'Ayuntamiento de Jaitz',
    'Ayuntamiento de Salinas de Oro / Jaitz',
    'Ayuntamiento de Salinas de Oro/Jaitz',
    'Ayuntamiento de la Villa de Salinas de Oro',
    'Ayuntamiento de la Villa de Jaitz',
    'Salinas de Oro (Navarra)',
    'Salinas de Oro / Jaitz (Navarra)',
    'Jaitz (Navarra)',
    'Jaitzko Udala',
    'Salinas de Oroko Udala',
    'UDALA DE SALINAS DE ORO',
    'UDALA DE JAITZ',
  ])
    assert.equal(parseSalinasDeOroSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro',
    'Agrupación de Ayuntamientos de Guesálaz y Salinas de Oro',
    'Bolsa de empleo: auxiliar administrativo/a: Agrupación de Ayuntamientos de Guesálaz y Salinas de Oro',
    'Guesálaz / Gesalatz',
    'Ayuntamiento de Guesálaz y Salinas de Oro',
    'Mancomunidad Andia',
    'Mancomunidad de Servicios Sociales de Base',
    'Concejo de Salinas de Oro',
    'Concejo de Jaitz',
    'Salinas de Navarra',
    'Salinas de Oro de Otro',
    'Salinas de Oro / Otro',
    'Ayuntamiento de Salinas de Oro de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSalinasDeOroSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Salinas de Oro / Jaitz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseSalinasDeOroSearch(cardAdmin())[0];
  const call=parseSalinasDeOroDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'salinas-de-oro');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Salinas de Oro / Jaitz');
  assert.equal(call.location,'Salinas de Oro / Jaitz');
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
  assert.deepEqual(new Set(call.documents.map(doc=>`${doc.kind}:${doc.url}`)),new Set([
    `temario:${temario}`,
    `bases:${bases}`,
    'bases:https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/7/Anuncio-33/',
    `bases:${municipalBases}`,
  ]));
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro/);
  assert.equal(parseSalinasDeOroDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSalinasDeOroDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación del Ayuntamiento de Guesálaz y Salinas de Oro',
    'Guesálaz / Gesalatz',
    'Mancomunidad Andia',
    'Mancomunidad de Servicios Sociales de Base',
    'Concejo de Salinas de Oro',
    'Ayuntamiento de Salinas de Oro de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseSalinasDeOroDetail(detailStructured(offerer),listing,now),offerer);
});

test('Salinas de Oro / Jaitz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseSalinasDeOroSearch(cardLegacy())[0];
  const mismatched=parseSalinasDeOroDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Salinas de Oro'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro');
  assert.equal(mismatched.organization,'Ayuntamiento de Salinas de Oro / Jaitz');
  assert.equal(mismatched.deadline,'2024-09-07');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseSalinasDeOroDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseSalinasDeOroDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseSalinasDeOroSearch(card(
    callUrl,
    'Peón/peona de servicios múltiples',
    'Peón/peona de servicios múltiples Ofertante: AYUNTAMIENTO DE SALINAS DE ORO / JAITZ (Salinas De Oro/Jaitz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (08/08/2024 - 07/09/2024)',
  ))[0];
  const sameStructured=parseSalinasDeOroDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseSalinasDeOroDetail(legacyDetail({heading:'1 plaza de peón/peona en el Ayuntamiento de Salinas de Oro',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeSalinasDeOroCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeSalinasDeOroCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Salinas de Oro / Jaitz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeSalinasDeOro(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Salinas de Oro / Jaitz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(SALINAS_DE_ORO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeSalinasDeOro(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [SALINAS_DE_ORO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...SALINAS_DE_ORO_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeSalinasDeOro(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón/peona de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
