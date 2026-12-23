import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CARCASTILLO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CARCASTILLO_IVAP_SEARCH,
  CARCASTILLOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CARCASTILLO_IVAP_SEARCH,
  CARCASTILLO_CARCASTILLO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CARCASTILLO_CARCASTILLO_IVAP_SEARCH,
  CARCASTILLO_IVAP_SEARCHES,
  parseCarcastilloSearch,
  parseCarcastilloDetail,
  dedupeCarcastilloCalls,
  scrapeCarcastillo,
} from '../scripts/scrapers/carcastillo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-carcastillo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2024/116/31';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/carcastillo_aux_adm/es_def/adjuntos/Temario_Carcastillo.pdf';
const municipalBasesHttp='http://st1.carcastillo.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CARCASTILLO')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Carcastillo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo Ofertante: Ayuntamiento de Carcastillo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CARCASTILLO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Carcastillo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Carcastillo IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CARCASTILLO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CARCASTILLO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CARCASTILLO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CARCASTILLO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CARCASTILLO,rrhhEndDate/);
  assert.match(CARCASTILLOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CARCASTILLOKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CARCASTILLO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CARCASTILLO,rrhhEndDate/);
  assert.match(CARCASTILLO_CARCASTILLO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CARCASTILLO%20%2F%20CARCASTILLO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CARCASTILLO_CARCASTILLO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CARCASTILLO%20%2F%20CARCASTILLO,rrhhEndDate/);
  assert.equal(CARCASTILLO_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('carcastillo'));
  const source=sources.find(item=>item.id==='carcastillo');
  assert.equal(source?.url,CARCASTILLO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base zona Carcastillo/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;cancellationUrl?:string;cancellationSha256?:string;startDate:string;endDate:string;note:string}[];
      municipalCallUrl?:string;municipalBasesUrl?:string;municipalBasesSha256?:string;
      additionalMunicipalCallUrl?:string;additionalMunicipalBasesUrl?:string;additionalMunicipalBasesSha256?:string;
      lifeguardNoticeUrl?:string;documentHostRobotsUrl?:string;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-067');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('carcastillo'));
  assert.equal(entry?.officialEmploymentUrl,CARCASTILLO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,CARCASTILLO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,CARCASTILLO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['carcastillo']);
  assert.match(review?.priorReview??'',/2026-12-20T18:05:00Z/);
  assert.match(review?.priorReview??'',/robots\.txt still returns HTTP 400/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CARCASTILLO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'8d909ff09629c9bcddd1d63bb77dfee4b259a51bb71f900f21459f9521657b10');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CARCASTILLO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'4ba4c4ce12ba4c9790142645b9fee5d8194e1ea04a72dd021c273fff4289112b');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CARCASTILLO','AYUNTAMIENTO DE CARCASTILLO','CARCASTILLOKO UDALA',
    'UDALA DE CARCASTILLO','CARCASTILLO / CARCASTILLO','AYUNTAMIENTO DE CARCASTILLO / CARCASTILLO',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'fe621207867e4a2a3edf958e28a9e495edbcad7b7299f212c07d3cb622b44e1d');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'d6debe9674ef91525a4bc60a748ad3960dc04f0ec327e687b644fc38b1d1b203');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'a23956ce05585369867818f6681eeed5f6c5c04dcc276a69ef8e44c7c7efe0fb');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'caaeabda567672e4c8eaebdcdcc1e4b476ef3f1390adc6d8993154c71f9020f9');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');

  const historical=review?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>[row.year,row.startDate,row.endDate]),[
    [2013,'2013-09-21','2013-10-21'],
    [2021,'2021-01-14','2021-02-13'],
    [2024,'2024-06-07','2024-07-06'],
  ]);
  assert.equal(historical[0]?.detailSha256,'fd3d66dabd330e97c174381c7e082554971d4f3dd9e6a01a0e6efd593b298d02');
  assert.equal(historical[0]?.dataSha256,'4a134d2055990010ae27a29ae143ee786719e49b7c2af7840c1969e9c88a9424');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/182/6');
  assert.equal(historical[0]?.bulletinSha256,'f14511f95313be11de890e4d022d52852d4706e951184cf8c3d832fe166dc4ad');
  assert.equal(historical[0]?.cancellationUrl,'https://bon.navarra.es/es/anuncio/-/texto/2013/198/14');
  assert.equal(historical[0]?.cancellationSha256,'a80a54fabf37a7df28558062690fb1314255a95091af55c2076f1e6c63676bc6');
  assert.equal(historical[1]?.detailSha256,'c97449a5343bd3f50a3c09c92297435dcde9b43910ac890a2a822cc7cb56b0e4');
  assert.equal(historical[1]?.dataSha256,'484176b95232fef76455ceecda26295a2182d4c2c8a3faf73ca7f491750888fa');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2021/8/6');
  assert.equal(historical[1]?.bulletinSha256,'0d0c860ec6f942f9fab251294ae560640860d3b3b8b42186074b9ac125414b44');
  assert.equal(historical[2]?.detailSha256,'f666a351d794694147534e4e70599dd1fb75e7670cbce7d98fe871f8c3cc7ff1');
  assert.equal(historical[2]?.dataSha256,'bebd9410cdab3cb0e0f0c5e9395dfa5d23eb3afeac96bbe4f9e83a8a8fea2b1d');
  assert.equal(historical[2]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/116/31');
  assert.equal(historical[2]?.bulletinSha256,'d6d84e07480daf972d8f7bead47db1a1514a83a88e3d689f6e39c6b1b5e135c8');

  assert.equal(review?.municipalCallUrl,'https://www.carcastillo.es/convocatoria-oficial-administrativo-2-3/');
  assert.equal(review?.municipalBasesUrl,'https://st1.carcastillo.es/media/2024/12/Bases-oficial-administrativo-baja-maternal.pdf');
  assert.equal(review?.municipalBasesSha256,'23885abdca27e6ca3eb8864e1858e8b7465b13d33bc45d2c09b3b8ffd06358f9');
  assert.equal(review?.additionalMunicipalCallUrl,'https://www.carcastillo.es/convocatoria-servicios-multiples/');
  assert.equal(review?.additionalMunicipalBasesUrl,'https://st1.carcastillo.es/media/2024/06/Convocatoria-servicios-multiples.pdf');
  assert.equal(review?.additionalMunicipalBasesSha256,'1e71d90bb1dc3b1ef652e8b403de91eddb49108873ec77d6dac59c22fda1cf8d');
  assert.equal(review?.lifeguardNoticeUrl,'https://www.carcastillo.es/socorristas-piscinas-2026/');
  assert.equal(review?.documentHostRobotsUrl,'https://st1.carcastillo.es/robots.txt');
  assert.equal(review?.municipalSedeUrl,'https://carcastillo.sedelectronica.es/');
  assert.equal(review?.municipalSedeRobotsUrl,'https://carcastillo.sedelectronica.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Carcastillo accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCarcastilloSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCarcastilloSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCarcastilloSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCarcastilloSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CARCASTILLO',
    'AYUNTAMIENTO DE CARCASTILLO',
    'CARCASTILLOKO UDALA',
    'UDALA DE CARCASTILLO',
    'CARCASTILLO / CARCASTILLO',
    'AYUNTAMIENTO DE CARCASTILLO / CARCASTILLO',
    'Ayuntamiento de Carcastillo',
    'Carcastillo (Navarra)',
    'Ayuntamiento de Carcastillo (Navarra)',
    'Carcastilloko Udala',
  ])
    assert.equal(parseCarcastilloSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base zona Carcastillo',
    'Concejo de Carcastillo',
    'Carcastillo del Campo',
    'Ayuntamiento de Carcastillo de Otro',
    'Carcastillo / Otro',
  ])
    assert.throws(()=>parseCarcastilloSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Carcastillo maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCarcastilloSearch(cardAdmin())[0];
  const call=parseCarcastilloDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'carcastillo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Carcastillo');
  assert.equal(call.location,'Carcastillo');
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
    ['https://st1.carcastillo.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCarcastilloDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCarcastilloDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Carcastillo','Mancomunidad de Servicios Sociales de Base zona Carcastillo','Ayuntamiento de Carcastillo de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseCarcastilloDetail(detailStructured(offerer),listing,now),offerer);
});

test('Carcastillo keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCarcastilloSearch(cardLegacy())[0];
  const mismatched=parseCarcastilloDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Carcastillo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo');
  assert.equal(mismatched.organization,'Ayuntamiento de Carcastillo');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCarcastilloDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCarcastilloDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCarcastilloSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE CARCASTILLO (Carcastillo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCarcastilloDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCarcastilloDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Carcastillo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCarcastilloCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCarcastilloCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Carcastillo rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCarcastillo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Carcastillo accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CARCASTILLO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCarcastillo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CARCASTILLO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CARCASTILLO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CARCASTILLOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CARCASTILLO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CARCASTILLO_CARCASTILLO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CARCASTILLO_CARCASTILLO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCarcastillo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
