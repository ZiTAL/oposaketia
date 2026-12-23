import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  EZKURRA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZKURRA_IVAP_SEARCH,
  EZKURRAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_EZKURRA_IVAP_SEARCH,
  EZKURRA_EZKURRA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EZKURRA_EZKURRA_IVAP_SEARCH,
  EZKURRA_IVAP_SEARCHES,
  parseEzkurraSearch,
  parseEzkurraDetail,
  dedupeEzkurraCalls,
  scrapeEzkurra,
} from '../scripts/scrapers/ezkurra';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-ezkurra/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ezkurra_aux_adm/es_def/adjuntos/Temario_Ezkurra.pdf';
const municipalBasesHttp='http://ezkurra.egoitzaelektronikoa.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE EZKURRA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Ezkurra - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra Ofertante: Ayuntamiento de Ezkurra (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE EZKURRA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ezkurra'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ezkurra IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(EZKURRA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(EZKURRA_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZKURRA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_EZKURRA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20EZKURRA,rrhhEndDate/);
  assert.match(EZKURRAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZKURRAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_EZKURRA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20EZKURRA,rrhhEndDate/);
  assert.match(EZKURRA_EZKURRA_IVAP_SEARCH,/rrhhSponsor\.EQ\.EZKURRA%20%2F%20EZKURRA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_EZKURRA_EZKURRA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20EZKURRA%20%2F%20EZKURRA,rrhhEndDate/);
  assert.equal(EZKURRA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('ezkurra'));
  const source=sources.find(item=>item.id==='ezkurra');
  assert.equal(source?.url,EZKURRA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      directoryUrl?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      jointNoticeUrl?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-102');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ezkurra'));
  assert.equal(entry?.officialEmploymentUrl,EZKURRA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,EZKURRA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,EZKURRA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ezkurra']);
  assert.match(review?.priorReview??'',/2026-11-30T19:38:48Z/);
  assert.match(review?.priorReview??'',/official-bases-inaccessible-and-joint-call-not-municipal/);
  assert.match(review?.priorReview??'',/BON 2026\/169\/20/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,EZKURRA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'62371109467faec2915eb60d1bd13e6a1d9d09f3bdfe55b439203e31a601cbe2');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.EZKURRA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'12f8e255a3341c42cfa8d753408e71c3125e69580f90c7dbcb85f94904a8bb0d');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'EZKURRA','AYUNTAMIENTO DE EZKURRA','EZKURRAKO UDALA',
    'UDALA DE EZKURRA','EZKURRA / EZKURRA','AYUNTAMIENTO DE EZKURRA / EZKURRA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'7c9533293956923e9733d8ae35f3b23043282180d5c1fdb428cced26f9e7a72b');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'b77bf863243ee1e2c3965c1b62ac4084ee0fbd895aa82eb4642bd8f08cc1648f');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'05b2b55009bc9d7827512032a9c3c82bc464e6519a41663f57e47ee24a203ac0');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'1927a9ec8895bddc8dc6452cfb00ca5d5c08b101f6ba78c3f188811c51959c18');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2104');
  assert.equal(review?.electronicOfficeUrl,'https://ezkurra.egoitzaelektronikoa.eus/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://ezkurra.egoitzaelektronikoa.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(review?.jointNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/169/20');
});

test('Ezkurra accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEzkurraSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEzkurraSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEzkurraSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEzkurraSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'EZKURRA',
    'AYUNTAMIENTO DE EZKURRA',
    'EZKURRAKO UDALA',
    'UDALA DE EZKURRA',
    'EZKURRA / EZKURRA',
    'AYUNTAMIENTO DE EZKURRA / EZKURRA',
    'Ayuntamiento de Ezkurra',
    'Ezkurra (Navarra)',
    'Ayuntamiento de Ezkurra (Navarra)',
    'Ezkurrako Udala',
  ])
    assert.equal(parseEzkurraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Eratsun',
    'Saldías',
    'Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías',
    'Agrupación de Municipios de Ezkurra, Eratsun y Saldías',
    'Ayuntamiento de Ezkurra, Eratsun y Saldías',
    'Mancomunidad de Servicios Generales de Malerreka',
    'Mancomunidad de Servicios Sociales de Base',
    'Concejo de Ezkurra',
    'Ezkurra del Campo',
    'Ayuntamiento de Ezkurra de Otro',
    'Ezkurra / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEzkurraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Ezkurra maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEzkurraSearch(cardAdmin())[0];
  const call=parseEzkurraDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ezkurra');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ezkurra');
  assert.equal(call.location,'Ezkurra');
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
    ['https://ezkurra.egoitzaelektronikoa.eus/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEzkurraDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEzkurraDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Ezkurra','Mancomunidad de Servicios Generales de Malerreka','Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías','Ayuntamiento de Ezkurra, Eratsun y Saldías','Ayuntamiento de Ezkurra de Otro','Ayuntamiento de Otro','Eratsun','Saldías'])
    assert.throws(()=>parseEzkurraDetail(detailStructured(offerer),listing,now),offerer);
});

test('Ezkurra keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEzkurraSearch(cardLegacy())[0];
  const mismatched=parseEzkurraDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ezkurra'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra');
  assert.equal(mismatched.organization,'Ayuntamiento de Ezkurra');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEzkurraDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEzkurraDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEzkurraSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE EZKURRA (Ezkurra - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEzkurraDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEzkurraDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ezkurra',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEzkurraCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEzkurraCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ezkurra rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEzkurra(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Ezkurra accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(EZKURRA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEzkurra(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [EZKURRA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_EZKURRA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [EZKURRAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_EZKURRA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [EZKURRA_EZKURRA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_EZKURRA_EZKURRA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEzkurra(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
