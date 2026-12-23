import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ELGORRIAGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ELGORRIAGA_IVAP_SEARCH,
  ELGORRIAGAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ELGORRIAGA_IVAP_SEARCH,
  ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,
  ELGORRIAGA_IVAP_SEARCHES,
  parseElgorriagaSearch,
  parseElgorriagaDetail,
  dedupeElgorriagaCalls,
  scrapeElgorriaga,
} from '../scripts/scrapers/elgorriaga';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-elgorriaga/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/elgorriaga_aux_adm/es_def/adjuntos/Temario_Elgorriaga.pdf';
const municipalBasesHttp='http://www.elgorriaga.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ELGORRIAGA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Elgorriaga - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga Ofertante: Ayuntamiento de Elgorriaga (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ELGORRIAGA')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.elgorriaga.biaizpe.net/lots/2027/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Elgorriaga'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Elgorriaga IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ELGORRIAGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ELGORRIAGA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ELGORRIAGA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ELGORRIAGA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ELGORRIAGA,rrhhEndDate/);
  assert.match(ELGORRIAGAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ELGORRIAGAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ELGORRIAGA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ELGORRIAGA,rrhhEndDate/);
  assert.match(ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ELGORRIAGA%20%2F%20ELGORRIAGA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ELGORRIAGA%20%2F%20ELGORRIAGA,rrhhEndDate/);
  assert.equal(ELGORRIAGA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('elgorriaga'));
  const source=sources.find(item=>item.id==='elgorriaga');
  assert.equal(source?.url,ELGORRIAGA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Doneztebe, Ituren, Zubieta/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      electronicOfficeUrl?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-087');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('elgorriaga'));
  assert.equal(entry?.officialEmploymentUrl,ELGORRIAGA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,ELGORRIAGA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ELGORRIAGA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['elgorriaga']);
  assert.match(review?.priorReview??'',/2026-11-30T18:10:42Z/);
  assert.match(review?.priorReview??'',/official-office-verified-notice-board-disallowed/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ELGORRIAGA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'f7403c0763d045e4a2fc7323392b41e8bb3a63ec23f2cfcf16af050fd3c7cc77');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ELGORRIAGA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a86bc184cd6e4b690cdca1ee4c0243255cf8fd38037be8029fba18004f757a19');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ELGORRIAGA','AYUNTAMIENTO DE ELGORRIAGA','ELGORRIAGAKO UDALA',
    'UDALA DE ELGORRIAGA','ELGORRIAGA / ELGORRIAGA','AYUNTAMIENTO DE ELGORRIAGA / ELGORRIAGA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'998362751ae551c8a8ce81626e103d8882f33313e7bf66c536d49fab41ea7ddd');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1ea0cb6e48058ebd75fd71e00dbeeeeaeab9d22a002727370af6141eef53df84');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'8cf7756b632a7f8aea60bbdfdc7b0f4b0051ce16f26aa11b249f70f281936241');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'9cab159fb15c1b5bb2c00376e223179989f2d327f79d915b2396f13de22b2be3');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.elgorriaga.es/');
  assert.equal(review?.electronicOfficeSha256,'c69bdb8c9ab162b0a965cc5e6ff2fd4edccb9b583b81b0c86ceca3751f1995b2');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.elgorriaga.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Elgorriaga accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseElgorriagaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseElgorriagaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseElgorriagaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseElgorriagaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ELGORRIAGA',
    'AYUNTAMIENTO DE ELGORRIAGA',
    'ELGORRIAGAKO UDALA',
    'UDALA DE ELGORRIAGA',
    'ELGORRIAGA / ELGORRIAGA',
    'AYUNTAMIENTO DE ELGORRIAGA / ELGORRIAGA',
    'Ayuntamiento de Elgorriaga',
    'Elgorriaga (Navarra)',
    'Ayuntamiento de Elgorriaga (Navarra)',
    'Elgorriagako Udala',
  ])
    assert.equal(parseElgorriagaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Doneztebe',
    'Ituren',
    'Zubieta',
    'Agrupación de Ayuntamientos de Doneztebe, Elgorriaga, Ituren y Zubieta',
    'Mancomunidad de Servicios Sociales de Base de Elgorriaga',
    'Doneztebe / Elgorriaga',
    'Mancomunidad de Servicios Sociales de Base zona Elgorriaga',
    'Concejo de Elgorriaga',
    'Elgorriaga del Campo',
    'Ayuntamiento de Elgorriaga de Otro',
    'Elgorriaga / Otro',
  ])
    assert.throws(()=>parseElgorriagaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Elgorriaga maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseElgorriagaSearch(cardAdmin())[0];
  const call=parseElgorriagaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'elgorriaga');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Elgorriaga');
  assert.equal(call.location,'Elgorriaga');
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
    ['https://www.elgorriaga.es/media/2027/01/bases.pdf','bases'],
    ['https://www.elgorriaga.biaizpe.net/lots/2027/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseElgorriagaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseElgorriagaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Elgorriaga','Mancomunidad de Servicios Sociales de Base de Elgorriaga','Agrupación de Ayuntamientos de Doneztebe, Elgorriaga, Ituren y Zubieta','Ayuntamiento de Doneztebe, Elgorriaga, Ituren y Zubieta','Doneztebe / Elgorriaga','Elgorriaga / Doneztebe','Ayuntamiento de Elgorriaga de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseElgorriagaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Elgorriaga keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseElgorriagaSearch(cardLegacy())[0];
  const mismatched=parseElgorriagaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Elgorriaga'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga');
  assert.equal(mismatched.organization,'Ayuntamiento de Elgorriaga');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseElgorriagaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseElgorriagaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseElgorriagaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ELGORRIAGA (Elgorriaga - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseElgorriagaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseElgorriagaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Elgorriaga',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeElgorriagaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeElgorriagaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Elgorriaga rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeElgorriaga(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Elgorriaga accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ELGORRIAGA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeElgorriaga(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ELGORRIAGA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_ELGORRIAGA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ELGORRIAGAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ELGORRIAGA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ELGORRIAGA_ELGORRIAGA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeElgorriaga(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
