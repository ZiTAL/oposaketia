import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  DONAMARIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_DONAMARIA_IVAP_SEARCH,
  DONAMARIAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_DONAMARIA_IVAP_SEARCH,
  DONAMARIA_DONAMARIA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_DONAMARIA_DONAMARIA_IVAP_SEARCH,
  DONAMARIA_IVAP_SEARCHES,
  parseDonamariaSearch,
  parseDonamariaDetail,
  dedupeDonamariaCalls,
  scrapeDonamaria,
} from '../scripts/scrapers/donamaria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-donamaria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/donamaria_aux_adm/es_def/adjuntos/Temario_Donamaria.pdf';
const municipalBasesHttp='http://www.donamaria.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE DONAMARIA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Donamaria - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria Ofertante: Ayuntamiento de Donamaria (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE DONAMARIA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Donamaria'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Donamaria IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(DONAMARIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(DONAMARIA_IVAP_SEARCH,/rrhhSponsor\.EQ\.DONAMARIA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_DONAMARIA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20DONAMARIA,rrhhEndDate/);
  assert.match(DONAMARIAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.DONAMARIAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_DONAMARIA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20DONAMARIA,rrhhEndDate/);
  assert.match(DONAMARIA_DONAMARIA_IVAP_SEARCH,/rrhhSponsor\.EQ\.DONAMARIA%20%2F%20DONAMARIA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_DONAMARIA_DONAMARIA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20DONAMARIA%20%2F%20DONAMARIA,rrhhEndDate/);
  assert.equal(DONAMARIA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('donamaria'));
  const source=sources.find(item=>item.id==='donamaria');
  assert.equal(source?.url,DONAMARIA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Base de Malerreka/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;dataUrl:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalPostsUrl?:string;municipalPostsSha256?:string;municipalPostsPage2Url?:string;municipalPostsPage2Sha256?:string;
      municipalPostsRecordCount?:number;municipalLatestPostDate?:string;
      municipalEmploymentSearchUrl?:string;municipalEmploymentSearchSha256?:string;municipalEmploymentSearchRecordCount?:number;
      municipalEmploymentPdfUrl?:string;municipalEmploymentPdfSha256?:string;municipalHttpsError?:string;
      electronicOfficeUrl?:string;electronicOfficeSha256?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-081');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('donamaria'));
  assert.equal(entry?.officialEmploymentUrl,DONAMARIA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,DONAMARIA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,DONAMARIA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['donamaria']);
  assert.match(review?.priorReview??'',/2026-12-20T22:24:10Z/);
  assert.match(review?.priorReview??'',/historical-bon-call-verified-bases-on-disallowed-board/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,DONAMARIA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'ceaef8786c665362ee26bec07b6a15aad925996715df415dcaec0a29ab5c2f22');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.DONAMARIA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'872968e28717b1e8945e1e2c6c9600137369494df483f90da638d120e57e9451');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'DONAMARIA','AYUNTAMIENTO DE DONAMARIA','DONAMARIAKO UDALA',
    'UDALA DE DONAMARIA','DONAMARIA / DONAMARIA','AYUNTAMIENTO DE DONAMARIA / DONAMARIA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'cf499be92ee661bda3be73c78b2aae8cc5c9d5186e54ecd97e1d6d16306c5fd9');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'198691ea6be599f5359124f48b3524ff0b2fd2c910e93f33d87ba2708a3a99b1');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'477fc07f03f5d5765d98c3b2ce495e1d5d886be906915343f8e93ac0c3c06e0d');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'35dcabea146e203ef48d9904c0a1cc528af2fbfabd20a940e904f65e3e6e2272');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,2);

  const historical=review?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>row.year),[2016,2024]);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-donamaria/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'84d20559a556d5ddd390078420aafe5200de06f3dac8cfe54dad6dd3fd57b9f0');
  assert.equal(historical[0]?.dataSha256,'b2776b8c9d4c8af3a8cb8632f1c452e898f652e5986084cca634795aa62726cc');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/159/22');
  assert.equal(historical[0]?.bulletinSha256,'3adf1f79ebd9d3acc6ce0f1634b1a20019decdd87d889906c3979c534be6ccbf');
  assert.equal(historical[0]?.startDate,'2016-08-19');
  assert.equal(historical[0]?.endDate,'2016-09-05');
  assert.equal(historical[1]?.detailUrl,'https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1716529928062/es_def/index.shtml');
  assert.equal(historical[1]?.detailSha256,'89f0b45f7d96020f4607527acd3cfb10ea854730033e4f58ab40d4a46ee844ed');
  assert.equal(historical[1]?.dataSha256,'362824783473ed29fc15c815a43bb0185e435c674f71fb349cd5ed2175f53c41');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2024/106/19');
  assert.equal(historical[1]?.bulletinSha256,'ae5a1ba8be404868673940431a88e52a1a787d58ba66a855b219619d7c781c0d');
  assert.equal(historical[1]?.startDate,'2024-05-24');
  assert.equal(historical[1]?.endDate,'2024-06-13');
  assert.match(historical[1]?.note??'',/fixed-labour/i);

  assert.equal(review?.municipalHomepageUrl,'http://www.donamaria.eus/');
  assert.equal(review?.municipalHomepageSha256,'76abe41f82ce98884b9cd2c4380d2c96159736de841506911b28083ddba64667');
  assert.equal(review?.municipalRobotsUrl,'http://www.donamaria.eus/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'b17983923c9dc3abfcc1492a0c6e5e92c82432503ea1f809da4cb8a6181f9df9');
  assert.equal(review?.municipalPostsUrl,'http://www.donamaria.eus/wp-json/wp/v2/posts?per_page=100&_fields=id,date,link,title,categories');
  assert.equal(review?.municipalPostsSha256,'f1b0ede4be8e34cf18c15ac0778866ad241fc64fa77810f5a54798f014f41a97');
  assert.equal(review?.municipalPostsPage2Url,'http://www.donamaria.eus/wp-json/wp/v2/posts?per_page=100&page=2&_fields=id,date,link,title,categories');
  assert.equal(review?.municipalPostsPage2Sha256,'11ca1e1a54c7e7bba9ba919e15ada4da851eac764d908a4c354d637313f7fc63');
  assert.equal(review?.municipalPostsRecordCount,120);
  assert.equal(review?.municipalLatestPostDate,'2026-09-07');
  assert.equal(review?.municipalEmploymentSearchUrl,'http://www.donamaria.eus/wp-json/wp/v2/posts?search=empleo&per_page=100&_fields=id,date,link,title,categories');
  assert.equal(review?.municipalEmploymentSearchSha256,'3541e3e98438a932bd85039d37a4630fc0822363d5ea9008928a0b8aa5592018');
  assert.equal(review?.municipalEmploymentSearchRecordCount,1);
  assert.equal(review?.municipalEmploymentPdfUrl,'http://www.donamaria.eus/wp-content/uploads/sites/17/2025/02/Donamaria-EMPLEO-PUBLICO.pdf');
  assert.equal(review?.municipalEmploymentPdfSha256,'73953c99e933b95f6189854fb917fe0838f4653ea6f9bf46b8752b3e4a35234b');
  assert.match(review?.municipalHttpsError??'',/TLS connection reset/i);
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.donamaria.eus/');
  assert.equal(review?.electronicOfficeSha256,'fcca72f287813f36198af1bbead2477c97fdec26c7c006d43fde4ab223812d75');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.donamaria.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Donamaria accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseDonamariaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseDonamariaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseDonamariaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseDonamariaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'DONAMARIA',
    'AYUNTAMIENTO DE DONAMARIA',
    'DONAMARIAKO UDALA',
    'UDALA DE DONAMARIA',
    'DONAMARIA / DONAMARIA',
    'AYUNTAMIENTO DE DONAMARIA / DONAMARIA',
    'Ayuntamiento de Donamaria',
    'Donamaria (Navarra)',
    'Ayuntamiento de Donamaria (Navarra)',
    'Donamariako Udala',
  ])
    assert.equal(parseDonamariaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de Base de Malerreka',
    'Mancomunidad de Servicios Sociales de Base zona Donamaria',
    'Concejo de Donamaria',
    'Donamaria del Campo',
    'Ayuntamiento de Donamaria de Otro',
    'Donamaria / Otro',
  ])
    assert.throws(()=>parseDonamariaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Donamaria maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseDonamariaSearch(cardAdmin())[0];
  const call=parseDonamariaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'donamaria');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Donamaria');
  assert.equal(call.location,'Donamaria');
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
    ['https://www.donamaria.eus/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseDonamariaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseDonamariaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Donamaria','Mancomunidad de Servicios Sociales de Base de Malerreka','Mancomunidad de Servicios Sociales de Base zona Donamaria','Ayuntamiento de Donamaria de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseDonamariaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Donamaria keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseDonamariaSearch(cardLegacy())[0];
  const mismatched=parseDonamariaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Donamaria'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria');
  assert.equal(mismatched.organization,'Ayuntamiento de Donamaria');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseDonamariaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseDonamariaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseDonamariaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE DONAMARIA (Donamaria - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseDonamariaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseDonamariaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Donamaria',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeDonamariaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeDonamariaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Donamaria rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeDonamaria(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Donamaria accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(DONAMARIA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeDonamaria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [DONAMARIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_DONAMARIA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [DONAMARIAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_DONAMARIA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [DONAMARIA_DONAMARIA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_DONAMARIA_DONAMARIA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeDonamaria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
