import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ENERIZ_IVAP_SEARCH,
  ENERIZ_UNACCENTED_IVAP_SEARCH,
  ENERITZ_IVAP_SEARCH,
  ENERIZ_ENERITZ_IVAP_SEARCH,
  ENERIZ_ENERITZ_UNSPACED_IVAP_SEARCH,
  ENERIZ_UNACCENTED_ENERITZ_IVAP_SEARCH,
  ENERIZ_UNACCENTED_ENERITZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_ENERITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_ENERITZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_ENERITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_ENERITZ_UNSPACED_IVAP_SEARCH,
  ENERITZKO_UDALA_IVAP_SEARCH,
  ENERIZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ENERIZ_IVAP_SEARCH,
  UDALA_DE_ENERIZ_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_ENERITZ_IVAP_SEARCH,
  ENERIZ_IVAP_SEARCHES,
  parseEnerizSearch,
  parseEnerizDetail,
  dedupeEnerizCalls,
  scrapeEneriz,
} from '../scripts/scrapers/eneriz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-eneriz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/eneriz_aux_adm/es_def/adjuntos/Temario_Eneriz.pdf';
const municipalBasesHttp='http://eneriz.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ENÉRIZ')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Enériz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz Ofertante: Ayuntamiento de Enériz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ENÉRIZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://eneriz.sedelectronica.es/lots/2027/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Enériz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Enériz / Eneritz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  const searches=[
    ENERIZ_IVAP_SEARCH,
    ENERIZ_UNACCENTED_IVAP_SEARCH,
    ENERITZ_IVAP_SEARCH,
    ENERIZ_ENERITZ_IVAP_SEARCH,
    ENERIZ_ENERITZ_UNSPACED_IVAP_SEARCH,
    ENERIZ_UNACCENTED_ENERITZ_IVAP_SEARCH,
    ENERIZ_UNACCENTED_ENERITZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERITZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_ENERITZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_ENERITZ_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_ENERITZ_IVAP_SEARCH,
    AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_ENERITZ_UNSPACED_IVAP_SEARCH,
    ENERITZKO_UDALA_IVAP_SEARCH,
    ENERIZKO_UDALA_IVAP_SEARCH,
    UDALA_DE_ENERIZ_IVAP_SEARCH,
    UDALA_DE_ENERIZ_UNACCENTED_IVAP_SEARCH,
    UDALA_DE_ENERITZ_IVAP_SEARCH,
  ];
  assert.deepEqual([...ENERIZ_IVAP_SEARCHES],searches);
  assert.equal(ENERIZ_IVAP_SEARCHES.length,19);
  assert.equal(new URL(ENERIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ENERIZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.EN%C3%89RIZ,rrhhEndDate/);
  assert.match(ENERITZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.ENERITZ,rrhhEndDate/);
  assert.match(ENERIZ_ENERITZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.EN%C3%89RIZ%20%2F%20ENERITZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ENERIZ_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ENERIZ,rrhhEndDate/);
  assert.match(ENERIZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.EN%C3%89RIZKO%20UDALA,rrhhEndDate/);
  assert.ok(recurringSourceIds.includes('eneriz'));
  const source=sources.find(item=>item.id==='eneriz');
  assert.equal(source?.url,ENERIZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Valdizarbe/i);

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
      supplementaryUrl?:string;supplementarySha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-089');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('eneriz'));
  assert.equal(entry?.officialEmploymentUrl,ENERIZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,ENERIZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ENERIZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['eneriz']);
  assert.match(review?.priorReview??'',/2026-11-30T18:25:09Z/);
  assert.match(review?.priorReview??'',/directory-listed-office-redirect-loop/);
  assert.match(review?.priorReview??'',/50 redirects/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ENERIZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'31fe1e654a771c510a5e157a91f47418a9fc639303d49e8d4116be7fca94f981');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.EN%C3%89RIZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'31bcb5e850a182fffd5164a5a15dcc46230b40a66a28180c8bf04aebf2a30cb3');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,19);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ENÉRIZ','ENERIZ','ENERITZ','ENÉRIZ / ENERITZ','ENÉRIZ/ENERITZ','ENERIZ / ENERITZ','ENERIZ/ENERITZ',
    'AYUNTAMIENTO DE ENÉRIZ','AYUNTAMIENTO DE ENERIZ','AYUNTAMIENTO DE ENERITZ',
    'AYUNTAMIENTO DE ENÉRIZ / ENERITZ','AYUNTAMIENTO DE ENÉRIZ/ENERITZ',
    'AYUNTAMIENTO DE ENERIZ / ENERITZ','AYUNTAMIENTO DE ENERIZ/ENERITZ',
    'ENERITZKO UDALA','ENÉRIZKO UDALA','UDALA DE ENÉRIZ','UDALA DE ENERIZ','UDALA DE ENERITZ',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[0]?.activeSearchSha256,'31fe1e654a771c510a5e157a91f47418a9fc639303d49e8d4116be7fca94f981');
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'7e876dfcbb35d715ea0ac63eb7beddee3930704fc5761a6739808a12fdaf2cd7');
  assert.equal(review?.ivapSearchVariants?.[18]?.activeSearchSha256,'4aaf73235174eacea14d2d613d67226317ac058418965a3758b1463156bd798e');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialHistoricalCalls?.length,1);
  assert.equal(review?.officialHistoricalCalls?.[0]?.year,2014);
  assert.equal(review?.officialHistoricalCalls?.[0]?.detailSha256,'b90c015df0ce21d06f2a76955ac5d0c969f66ed746d7e208709fc51325b98641');
  assert.equal(review?.officialHistoricalCalls?.[0]?.dataSha256,'a43d6690f5e83c0c7d9fa958e0bf90bd0fadf4b4fee0d7a53ba24cfab05242d3');
  assert.equal(review?.officialHistoricalCalls?.[0]?.bulletinSha256,'61a7179f78a38ff2d72bd04fa99ea517ac496583b2e8eb011eb3d33e02b501e1');
  assert.equal(review?.officialHistoricalCalls?.[0]?.startDate,'2014-06-20');
  assert.equal(review?.officialHistoricalCalls?.[0]?.endDate,'2014-07-07');
  assert.match(review?.officialHistoricalCalls?.[0]?.note??'',/L1408486/);
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2003');
  assert.equal(review?.electronicOfficeUrl,'https://eneriz.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://eneriz.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(review?.supplementaryUrl,'https://www.bandomovil.com/eneriz');
  assert.equal(review?.supplementarySha256,'8a97c856bb75f3329d3ed0d2a49ca036e482e7e1660c24fddae068a5d5abf00b');
});

test('Enériz / Eneritz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEnerizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEnerizSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEnerizSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEnerizSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ENÉRIZ',
    'ENERIZ',
    'ENERITZ',
    'ENÉRIZ / ENERITZ',
    'ENÉRIZ/ENERITZ',
    'ENERIZ / ENERITZ',
    'AYUNTAMIENTO DE ENÉRIZ',
    'AYUNTAMIENTO DE ENERIZ',
    'AYUNTAMIENTO DE ENERITZ',
    'AYUNTAMIENTO DE ENÉRIZ / ENERITZ',
    'ENERITZKO UDALA',
    'ENÉRIZKO UDALA',
    'UDALA DE ENÉRIZ',
    'Ayuntamiento de Enériz',
    'Enériz (Navarra)',
    'Ayuntamiento de Enériz (Navarra)',
    'Eneritzko Udala',
  ])
    assert.equal(parseEnerizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Valdizarbe',
    'Mancomunidad de Servicios Sociales de Base y Deportes Valdizarbe',
    'Mancomunidad de Servicios Administrativos de Valdizarbe',
    'Mancomunidad de Servicios Sociales de Base zona Enériz',
    'Concejo de Eneritz',
    'Eneritz de Otro',
    'Enériz / Otro',
    'Ayuntamiento de Enériz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEnerizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Enériz / Eneritz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEnerizSearch(cardAdmin())[0];
  const call=parseEnerizDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'eneriz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Enériz / Eneritz');
  assert.equal(call.location,'Enériz / Eneritz');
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
    ['https://eneriz.sedelectronica.es/lots/2027/bases.pdf','bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://eneriz.sedelectronica.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEnerizDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEnerizDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Eneritz','Mancomunidad de Servicios Sociales de Base y Deportes Valdizarbe','Mancomunidad de Servicios Administrativos de Valdizarbe','Ayuntamiento de Enériz de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEnerizDetail(detailStructured(offerer),listing,now),offerer);
});

test('Enériz / Eneritz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEnerizSearch(cardLegacy())[0];
  const mismatched=parseEnerizDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Enériz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz');
  assert.equal(mismatched.organization,'Ayuntamiento de Enériz / Eneritz');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEnerizDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEnerizDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEnerizSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ENÉRIZ (Enériz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEnerizDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEnerizDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Enériz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEnerizCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEnerizCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Enériz / Eneritz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEneriz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Enériz / Eneritz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ENERIZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEneriz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ENERIZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ENERIZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEneriz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
