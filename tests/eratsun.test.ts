import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ERATSUN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ERATSUN_IVAP_SEARCH,
  ERATSUNGO_UDALA_IVAP_SEARCH,
  UDALA_DE_ERATSUN_IVAP_SEARCH,
  ERATSUN_ERATSUN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ERATSUN_ERATSUN_IVAP_SEARCH,
  ERATSUN_IVAP_SEARCHES,
  parseEratsunSearch,
  parseEratsunDetail,
  dedupeEratsunCalls,
  scrapeEratsun,
} from '../scripts/scrapers/eratsun';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-eratsun/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/eratsun_aux_adm/es_def/adjuntos/Temario_Eratsun.pdf';
const municipalBasesHttp='http://eratsun.egoitzaelektronikoa.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ERATSUN')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Eratsun - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun Ofertante: Ayuntamiento de Eratsun (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ERATSUN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Eratsun'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Eratsun IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ERATSUN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ERATSUN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ERATSUN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ERATSUN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ERATSUN,rrhhEndDate/);
  assert.match(ERATSUNGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ERATSUNGO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ERATSUN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ERATSUN,rrhhEndDate/);
  assert.match(ERATSUN_ERATSUN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ERATSUN%20%2F%20ERATSUN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ERATSUN_ERATSUN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ERATSUN%20%2F%20ERATSUN,rrhhEndDate/);
  assert.equal(ERATSUN_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('eratsun'));
  const source=sources.find(item=>item.id==='eratsun');
  assert.equal(source?.url,ERATSUN_IVAP_SEARCH);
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
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate:string;endDate:string;note:string}[];
      directoryUrl?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      municipalNoticeUrl?:string;municipalNoticeSha256?:string;jointNoticeUrl?:string;jointNoticeSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-090');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('eratsun'));
  assert.equal(entry?.officialEmploymentUrl,ERATSUN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,ERATSUN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ERATSUN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['eratsun']);
  assert.match(review?.priorReview??'',/2026-11-30T18:39:17Z/);
  assert.match(review?.priorReview??'',/official-seat-redirect-loop-selection-bases-unavailable/);
  assert.match(review?.priorReview??'',/BON 2024\/217\/36/);
  assert.match(review?.priorReview??'',/Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldas|Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías/i);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ERATSUN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'70e48f38fee804dc830a4f5ecd5f7428283074ce921f9f1bab11fdcc266204c9');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ERATSUN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'b72d23423ff251db1606477e445d980113f9d9aa3567dff7704aa34bff22262f');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ERATSUN','AYUNTAMIENTO DE ERATSUN','ERATSUNGO UDALA',
    'UDALA DE ERATSUN','ERATSUN / ERATSUN','AYUNTAMIENTO DE ERATSUN / ERATSUN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'06512888063456c45877d6196f552d94bce650dfaee8818e327867ec389733f4');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'61077d4563f24090d87248e9d0934e80f07668f779f7b2d7f72f6e2ea4ad35cd');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'ed94f5f544debbe1db9fd5a0cab344de62e0e9c15c43fd2dfe98a6d43284076b');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'a501b38af8d89540c845de624bfe0c5b275e4c64ad5e6b8b76adb3089428f5bd');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialHistoricalCalls?.length,1);
  assert.equal(review?.officialHistoricalCalls?.[0]?.year,2024);
  assert.equal(review?.officialHistoricalCalls?.[0]?.detailSha256,'3cd996c38df5d821835eda5d48a5dd94e1d755b448c8b7c59e6df3f7055f609e');
  assert.equal(review?.officialHistoricalCalls?.[0]?.dataSha256,'ba9df59e250ba2367ba22b2e4dd34f0f54a4a46e27f1d70138280baad7e62c2c');
  assert.equal(review?.officialHistoricalCalls?.[0]?.bulletinSha256,'5ab8bfd5fbc3f90e112947c21a6984bf387441d34fd7d8a24aaabdea3d86a9e4');
  assert.equal(review?.officialHistoricalCalls?.[0]?.startDate,'2024-10-31');
  assert.equal(review?.officialHistoricalCalls?.[0]?.endDate,'2024-11-04');
  assert.match(review?.officialHistoricalCalls?.[0]?.note??'',/L2414978/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2005');
  assert.equal(review?.electronicOfficeUrl,'https://eratsun.egoitzaelektronikoa.eus/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://eratsun.egoitzaelektronikoa.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(review?.municipalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/217/36');
  assert.equal(review?.jointNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/169/20');
});

test('Eratsun accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEratsunSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEratsunSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEratsunSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEratsunSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ERATSUN',
    'AYUNTAMIENTO DE ERATSUN',
    'ERATSUNGO UDALA',
    'UDALA DE ERATSUN',
    'ERATSUN / ERATSUN',
    'AYUNTAMIENTO DE ERATSUN / ERATSUN',
    'Ayuntamiento de Eratsun',
    'Eratsun (Navarra)',
    'Ayuntamiento de Eratsun (Navarra)',
    'Eratsungo Udala',
  ])
    assert.equal(parseEratsunSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Ezkurra',
    'Saldías',
    'Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías',
    'Agrupación de Municipios de Ezkurra, Eratsun y Saldías',
    'Ayuntamiento de Ezkurra, Eratsun y Saldías',
    'Mancomunidad de Servicios Sociales de Base zona Eratsun',
    'Concejo de Eratsun',
    'Eratsun del Campo',
    'Ayuntamiento de Eratsun de Otro',
    'Eratsun / Otro',
  ])
    assert.throws(()=>parseEratsunSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Eratsun maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEratsunSearch(cardAdmin())[0];
  const call=parseEratsunDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'eratsun');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Eratsun');
  assert.equal(call.location,'Eratsun');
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
    ['https://eratsun.egoitzaelektronikoa.eus/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEratsunDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEratsunDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Eratsun','Mancomunidad de Servicios Sociales de Base zona Eratsun','Agrupación de Ayuntamientos de Ezkurra, Eratsun y Saldías','Ayuntamiento de Ezkurra, Eratsun y Saldías','Ayuntamiento de Eratsun de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEratsunDetail(detailStructured(offerer),listing,now),offerer);
});

test('Eratsun keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEratsunSearch(cardLegacy())[0];
  const mismatched=parseEratsunDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Eratsun'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun');
  assert.equal(mismatched.organization,'Ayuntamiento de Eratsun');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEratsunDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEratsunDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEratsunSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ERATSUN (Eratsun - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEratsunDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEratsunDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eratsun',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEratsunCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEratsunCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Eratsun rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEratsun(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Eratsun accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ERATSUN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEratsun(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ERATSUN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_ERATSUN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ERATSUNGO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ERATSUN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ERATSUN_ERATSUN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ERATSUN_ERATSUN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEratsun(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
