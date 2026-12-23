import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  DESOJO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_DESOJO_IVAP_SEARCH,
  DESOJOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_DESOJO_IVAP_SEARCH,
  DESOJO_DESOJO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_DESOJO_DESOJO_IVAP_SEARCH,
  DESOJO_IVAP_SEARCHES,
  parseDesojoSearch,
  parseDesojoDetail,
  dedupeDesojoCalls,
  scrapeDesojo,
} from '../scripts/scrapers/desojo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-desojo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/desojo_aux_adm/es_def/adjuntos/Temario_Desojo.pdf';
const municipalBasesHttp='http://www.desojo.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE DESOJO')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Desojo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo Ofertante: Ayuntamiento de Desojo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE DESOJO')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Desojo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Desojo IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(DESOJO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(DESOJO_IVAP_SEARCH,/rrhhSponsor\.EQ\.DESOJO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_DESOJO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20DESOJO,rrhhEndDate/);
  assert.match(DESOJOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.DESOJOKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_DESOJO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20DESOJO,rrhhEndDate/);
  assert.match(DESOJO_DESOJO_IVAP_SEARCH,/rrhhSponsor\.EQ\.DESOJO%20%2F%20DESOJO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_DESOJO_DESOJO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20DESOJO%20%2F%20DESOJO,rrhhEndDate/);
  assert.equal(DESOJO_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('desojo'));
  const source=sources.find(item=>item.id==='desojo');
  assert.equal(source?.url,DESOJO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Sansol, El Busto, Agrupación de Ayuntamientos de Sansol, Desojo y El Busto/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsHttpStatus?:number;
      municipalBandoUrl?:string;municipalBandoSha256?:string;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-079');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('desojo'));
  assert.equal(entry?.officialEmploymentUrl,DESOJO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,DESOJO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,DESOJO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['desojo']);
  assert.match(review?.priorReview??'',/2026-11-30T16:28:45Z/);
  assert.match(review?.priorReview??'',/official-office-verified-notice-board-disallowed/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,DESOJO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'335cb7555e834c9febfba6ad8c586f466450676bc32342d0dac0c10b832af4df');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.DESOJO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'79416dd47b1e0139570381f99eab3a325761b7948ef718137cb7324cace8df2f');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'DESOJO','AYUNTAMIENTO DE DESOJO','DESOJOKO UDALA',
    'UDALA DE DESOJO','DESOJO / DESOJO','AYUNTAMIENTO DE DESOJO / DESOJO',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'9e6a0e93ed610aba4f2ab2809e16d28f61153f371cb6d7f858dcb80653113de9');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'8daa1b4bd7b4f0c5cc313c115196e3ab4224c52dcd16d478db1a19b104123fa7');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'b59584a4b2e4335d27b29d194638cd3e94d71b57b3b1b81536f9fc14d2b2e3ef');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'bc7b91db1f293e4a62709f47331be35cbd0dfdd5726dea4f5afc20b80db6a2c7');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.municipalHomepageUrl,'http://www.desojo.es/es/presentacion.php');
  assert.equal(review?.municipalHomepageSha256,'730620a93d8ea81bd262ac0ebf9559aa7f5b4a3159139727a1a38b8868f90f83');
  assert.equal(review?.municipalRobotsUrl,'http://www.desojo.es/robots.txt');
  assert.equal(review?.municipalRobotsHttpStatus,404);
  assert.equal(review?.municipalBandoUrl,'http://www.desojo.es/es/bando-plaza-secretaria.php');
  assert.equal(review?.municipalBandoSha256,'d21aa33a355ffe954c614937e99f2c16074cfb8e3dc814d243960ce934ef7c1f');
  assert.equal(review?.municipalSedeUrl,'https://desojo.sedipualba.es/default.aspx');
  assert.equal(review?.municipalSedeRobotsUrl,'https://desojo.sedipualba.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Desojo accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseDesojoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseDesojoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseDesojoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseDesojoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'DESOJO',
    'AYUNTAMIENTO DE DESOJO',
    'DESOJOKO UDALA',
    'UDALA DE DESOJO',
    'DESOJO / DESOJO',
    'AYUNTAMIENTO DE DESOJO / DESOJO',
    'Ayuntamiento de Desojo',
    'Desojo (Navarra)',
    'Ayuntamiento de Desojo (Navarra)',
    'Desojoko Udala',
  ])
    assert.equal(parseDesojoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Sansol',
    'El Busto',
    'Agrupación de Ayuntamientos de Sansol, Desojo y El Busto',
    'Ayuntamiento de Sansol, Desojo y El Busto',
    'Mancomunidad de Servicios Sociales de Base zona Desojo',
    'Concejo de Desojo',
    'Desojo del Campo',
    'Ayuntamiento de Desojo de Otro',
    'Desojo / Otro',
  ])
    assert.throws(()=>parseDesojoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Desojo maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseDesojoSearch(cardAdmin())[0];
  const call=parseDesojoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'desojo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Desojo');
  assert.equal(call.location,'Desojo');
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
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://www.desojo.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseDesojoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseDesojoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Desojo','Mancomunidad de Servicios Sociales de Base zona Desojo','Agrupación de Ayuntamientos de Sansol, Desojo y El Busto','Ayuntamiento de Sansol, Desojo y El Busto','Ayuntamiento de Desojo de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseDesojoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Desojo keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseDesojoSearch(cardLegacy())[0];
  const mismatched=parseDesojoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Desojo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo');
  assert.equal(mismatched.organization,'Ayuntamiento de Desojo');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseDesojoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseDesojoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseDesojoSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE DESOJO (Desojo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseDesojoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseDesojoDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Desojo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeDesojoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeDesojoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Desojo rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeDesojo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Desojo accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(DESOJO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeDesojo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [DESOJO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_DESOJO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [DESOJOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_DESOJO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [DESOJO_DESOJO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_DESOJO_DESOJO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeDesojo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
