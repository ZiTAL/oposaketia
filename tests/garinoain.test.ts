import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GARINOAIN_IVAP_SEARCH,
  GARINOAIN_UNACCENTED_IVAP_SEARCH,
  GARINOAIN_GARINOAIN_IVAP_SEARCH,
  GARINOAIN_GARINOAIN_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARINOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARINOAIN_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARINOAIN_GARINOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARINOAIN_GARINOAIN_UNSPACED_IVAP_SEARCH,
  GARINOAINGO_UDALA_IVAP_SEARCH,
  UDALA_DE_GARINOAIN_IVAP_SEARCH,
  UDALA_DE_GARINOAIN_UNACCENTED_IVAP_SEARCH,
  GARINOAIN_IVAP_SEARCHES,
  parseGarinoainSearch,
  parseGarinoainDetail,
  dedupeGarinoainCalls,
  scrapeGarinoain,
} from '../scripts/scrapers/garinoain';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-garinoain/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/79/18';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/garinoain_aux_adm/es_def/adjuntos/Temario_Garinoain.pdf';
const municipalBasesHttp='http://garinoain.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GARÍNOAIN')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Garínoain - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain Ofertante: Ayuntamiento de Garínoain (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GARÍNOAIN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Garínoain'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Garínoain IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GARINOAIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GARINOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.GAR%C3%8DNOAIN,rrhhEndDate/);
  assert.match(GARINOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARINOAIN,rrhhEndDate/);
  assert.match(GARINOAIN_GARINOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.GAR%C3%8DNOAIN%20%2F%20GARINOAIN,rrhhEndDate/);
  assert.match(GARINOAIN_GARINOAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.GAR%C3%8DNOAIN%2FGARINOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARINOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GAR%C3%8DNOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARINOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARINOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARINOAIN_GARINOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GAR%C3%8DNOAIN%20%2F%20GARINOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARINOAIN_GARINOAIN_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GAR%C3%8DNOAIN%2FGARINOAIN,rrhhEndDate/);
  assert.match(GARINOAINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARINOAINGO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GARINOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GAR%C3%8DNOAIN,rrhhEndDate/);
  assert.match(UDALA_DE_GARINOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GARINOAIN,rrhhEndDate/);
  assert.equal(GARINOAIN_IVAP_SEARCHES.length,11);
  assert.ok(recurringSourceIds.includes('garinoain'));
  const source=sources.find(item=>item.id==='garinoain');
  assert.equal(source?.url,GARINOAIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Mairaga-Zona Media/i);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de la Valdorba/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      directoryUrl?:string;directorySha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalNewsUrl?:string;municipalNewsSha256?:string;municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-114');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('garinoain'));
  assert.equal(entry?.officialEmploymentUrl,GARINOAIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GARINOAIN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GARINOAIN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['garinoain']);
  assert.match(review?.priorReview??'',/2026-12-20T23:23:19Z/);
  assert.match(review?.priorReview??'',/official-site-and-bulletin-calls-bases-limited/);
  assert.match(review?.priorReview??'',/BON 2026\/79\/18/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GARINOAIN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'c8d92cedf3a736b95bd1a5f44c79468ef8c59ca5bc9233c6a77da153c9130e83');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GAR%C3%8DNOAIN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'eb5e7d889178305b8913fd6373554ed980295d02eadc0e08b3ad4c3ee9f5c752');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,11);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GARÍNOAIN','GARINOAIN','GARÍNOAIN / GARINOAIN','GARÍNOAIN/GARINOAIN',
    'AYUNTAMIENTO DE GARÍNOAIN','AYUNTAMIENTO DE GARINOAIN',
    'AYUNTAMIENTO DE GARÍNOAIN / GARINOAIN','AYUNTAMIENTO DE GARÍNOAIN/GARINOAIN',
    'GARINOAINGO UDALA','UDALA DE GARÍNOAIN','UDALA DE GARINOAIN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'79140b78e0cd74171d10a533ffbdef08df67b49cf0cafa7f3bb98adb3a2a64d0');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'f5aefa19aa4986140c6e7f327295622f33d3f2e9db16323bdf0acf4671067553');
  assert.equal(review?.ivapSearchVariants?.[10]?.activeSearchSha256,'4f1a016e009adabdf24520c9d215b5744e8962227480c55b3b5749043b865a5b');
  assert.equal(review?.ivapSearchVariants?.[10]?.allTimeSearchSha256,'735c7ac5e12644a350d1fc79adc022748a7e4e7a92c195feaa144ed17b4cbfb2');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2146');
  assert.equal(review?.directorySha256,'5903be6967acceaa7458de723fcdf775e97a6f98080fed006770b5a689ec6ccf');
  assert.equal(review?.municipalHomepageUrl,'http://www.garinoain.es/');
  assert.equal(review?.municipalHomepageSha256,'867f2885e4d9d59b4db8bd82117d5090fe29b4befa5a088a86f0857f111336d8');
  assert.equal(review?.municipalRobotsUrl,'http://www.garinoain.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'9b4b325cdd4aa9d355d600582b5ef891d420d3ee41b9663ccce89ccfcfe527f7');
  assert.equal(review?.municipalNewsUrl,'http://www.garinoain.es/noticias/');
  assert.equal(review?.municipalNewsSha256,'bac1a4816c7c1c5756c6ede09adbf5d43df8c393b884c8cf6c71ab6fe945bb26');
  assert.equal(review?.municipalPostsApiUrl,'http://www.garinoain.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'12ce83d427ffa80b7e0d00a26f26f56f282ebc52c2d631d7abf4250e8a26803c');
  assert.equal(review?.municipalPagesApiUrl,'http://www.garinoain.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'0e0b466a4eaa17f8ac15a2f9ab7fb02671e60f682432d296b54d5db6c4f2494b');
  assert.equal(review?.electronicOfficeUrl,'https://garinoain.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://garinoain.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a5c5a9a94fdd6879a');
});

test('Garínoain accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGarinoainSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGarinoainSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGarinoainSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGarinoainSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GARÍNOAIN',
    'GARINOAIN',
    'GARÍNOAIN / GARINOAIN',
    'GARÍNOAIN/GARINOAIN',
    'AYUNTAMIENTO DE GARÍNOAIN',
    'AYUNTAMIENTO DE GARINOAIN',
    'AYUNTAMIENTO DE GARÍNOAIN / GARINOAIN',
    'AYUNTAMIENTO DE GARÍNOAIN/GARINOAIN',
    'GARINOAINGO UDALA',
    'UDALA DE GARÍNOAIN',
    'Udala de Garinoain',
    'Ayuntamiento de Garínoain (Navarra)',
    'Garínoain (Navarra)',
  ])
    assert.equal(parseGarinoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Barásoain',
    'Pueyo',
    'Olóriz',
    'Unzué',
    'Leoz',
    'Mancomunidad de Mairaga-Zona Media',
    'Mancomunidad de Servicios Deportivos y Socioculturales de la Zona Media de Navarra',
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Concejo de Garínoain',
    'Garínoain de Otro',
    'Garínoain / Barasoain',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGarinoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Garínoain maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGarinoainSearch(cardAdmin())[0];
  const call=parseGarinoainDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'garinoain');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Garínoain');
  assert.equal(call.location,'Garínoain');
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
    ['https://garinoain.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGarinoainDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGarinoainDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Garínoain','Mancomunidad de Mairaga-Zona Media','Agrupación de Servicios Administrativos de la Valdorba','Ayuntamiento de Garínoain de Otro','Ayuntamiento de Otro','Barásoain','Pueyo'])
    assert.throws(()=>parseGarinoainDetail(detailStructured(offerer),listing,now),offerer);
});

test('Garínoain keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGarinoainSearch(cardLegacy())[0];
  const mismatched=parseGarinoainDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Garínoain'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain');
  assert.equal(mismatched.organization,'Ayuntamiento de Garínoain');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGarinoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGarinoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGarinoainSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GARÍNOAIN (Garínoain - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGarinoainDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGarinoainDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garínoain',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGarinoainCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGarinoainCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Garínoain rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGarinoain(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Garínoain accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GARINOAIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGarinoain(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([[GARINOAIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],...GARINOAIN_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as const),[callUrl,detailStructured()]]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGarinoain(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
