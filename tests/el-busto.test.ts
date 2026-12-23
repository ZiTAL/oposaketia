import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  EL_BUSTO_IVAP_SEARCH,
  BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EL_BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BUSTO_IVAP_SEARCH,
  UDALA_DE_EL_BUSTO_IVAP_SEARCH,
  UDALA_DE_BUSTO_IVAP_SEARCH,
  EL_BUSTO_EL_BUSTO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_EL_BUSTO_EL_BUSTO_IVAP_SEARCH,
  EL_BUSTO_IVAP_SEARCHES,
  parseElBustoSearch,
  parseElBustoDetail,
  dedupeElBustoCalls,
  scrapeElBusto,
} from '../scripts/scrapers/el-busto';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-el-busto/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/elbusto_aux_adm/es_def/adjuntos/Bases_El_Busto.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/elbusto_aux_adm/es_def/adjuntos/Bases_El_Busto.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/elbusto_aux_adm/es_def/adjuntos/Temario_El_Busto.pdf';
const municipalBasesHttp='http://www.elbusto.es/elbusto/contenido/archivos/file/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE EL BUSTO')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (El Busto - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto Ofertante: Ayuntamiento de El Busto (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE EL BUSTO')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C2')+
  field('Titulación','Título de Graduado en ESO, Graduado Escolar, FP1 o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de El Busto'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('El Busto IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(EL_BUSTO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(EL_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.EL%20BUSTO,rrhhEndDate/);
  assert.match(BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.BUSTO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_EL_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20EL%20BUSTO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BUSTO,rrhhEndDate/);
  assert.match(UDALA_DE_EL_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20EL%20BUSTO,rrhhEndDate/);
  assert.match(UDALA_DE_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BUSTO,rrhhEndDate/);
  assert.match(EL_BUSTO_EL_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.EL%20BUSTO%20%2F%20EL%20BUSTO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_EL_BUSTO_EL_BUSTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20EL%20BUSTO%20%2F%20EL%20BUSTO,rrhhEndDate/);
  assert.equal(EL_BUSTO_IVAP_SEARCHES.length,8);
  assert.ok(recurringSourceIds.includes('el-busto'));
  const source=sources.find(item=>item.id==='el-busto');
  assert.equal(source?.url,EL_BUSTO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeOutcome:string;allTimeOutcome:string}[];
      ivapRobotsSha256?:string;officialDataCatalogSha256?:string;
      officialHistoricalCallSha256?:string;officialHistoricalDataSha256?:string;officialHistoricalNoticeSha256?:string;
      municipalHomepageSha256?:string;municipalRobotsHttpStatus?:number;municipalRobotsSha256?:string;
      municipalNoticePageSha256?:string;municipalNoticePdfSha256?:string;
      electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-061');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('el-busto'));
  assert.equal(entry?.officialEmploymentUrl,EL_BUSTO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['el-busto']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-01T10:38:15Z/);
  assert.equal(entry?.employmentPageReview?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'c020552e22a4440236a2c7612e687814441afe7895b22af6a93355a5cf4d589c');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'5284f18435cbad6547b73e6a833a666d84ecd5e18f1bcffa7ff9e4576fc3a870');
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,8);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'EL BUSTO','BUSTO','AYUNTAMIENTO DE EL BUSTO','AYUNTAMIENTO DE BUSTO',
    'UDALA DE EL BUSTO','UDALA DE BUSTO','EL BUSTO / EL BUSTO','AYUNTAMIENTO DE EL BUSTO / EL BUSTO',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[2]?.activeSearchSha256,'14f0d0e1fa23e83734611fe60f76b9a83566cde8c05cd7b774d1ac917d73e465');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'4bc2db4877fcb2606f0b74589189a41bfe833ddee25861db57eb554954a496ca');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeOutcome==='service-unavailable-generic'&&row.allTimeOutcome==='service-unavailable-generic'));
  assert.equal(entry?.employmentPageReview?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'c632b7b843cadbc1bb40586b10000e74b273dea4fd3088be11a88c813451fe79');
  assert.equal(entry?.employmentPageReview?.officialHistoricalDataSha256,'c2dc46ab0e78af2ed964132f8f7afb65117d6c2f1f4cf201ec99f78b04a54991');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'86a7b03f3e31fed8925d804f74b2027745fbe8eb7fca3efc7b71a5db39e89e10');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'20abff9709a752ee61a101cfd75c710307525fa40f71a80d091d0be0f0f9e288');
  assert.equal(entry?.employmentPageReview?.municipalRobotsHttpStatus,404);
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'d5a89e26beae0bc03ad18a0b0d1d3d75f87c32047879d25da11970cb5c4662a3');
  assert.equal(entry?.employmentPageReview?.municipalNoticePageSha256,'5364b3b092249f6330f4bc14405a897fa5adc6446ab2d3f986d62de3bf1570ef');
  assert.equal(entry?.employmentPageReview?.municipalNoticePdfSha256,'0d69a4fee6adb64bd199c5c0dfaeca941152ab84b190cf114ab6f89fb3f2b7bd');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'8c3b1dca5c366c50246e3b7464664d3a3bc4b76054c8be57764e63f7fd7c8905');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('El Busto accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseElBustoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseElBustoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseElBustoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'EL BUSTO',
    'BUSTO',
    'AYUNTAMIENTO DE EL BUSTO',
    'AYUNTAMIENTO DE BUSTO',
    'UDALA DE EL BUSTO',
    'UDALA DE BUSTO',
    'EL BUSTO / EL BUSTO',
    'AYUNTAMIENTO DE EL BUSTO / EL BUSTO',
    'El Busto (Navarra)',
    'Busto',
  ])
    assert.equal(parseElBustoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Sansol','Desojo','Busturia','Busto de Bureba','Agrupación de Ayuntamientos de Sansol, Desojo y El Busto','Mancomunidad de Montejurra','Concejo de El Busto','Ayuntamiento de El Busto de Otro','El Busto / Otro'])
    assert.throws(()=>parseElBustoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('El Busto maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseElBustoSearch(cardAdmin())[0];
  const call=parseElBustoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'el-busto');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de El Busto');
  assert.equal(call.location,'El Busto');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C2');
  assert.match(call.educationText,/Graduado en ESO/i);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.elbusto.es/elbusto/contenido/archivos/file/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseElBustoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseElBustoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseElBustoDetail(detailStructured('Sansol'),listing,now));
  assert.throws(()=>parseElBustoDetail(detailStructured('Ayuntamiento de Desojo'),listing,now));
  assert.throws(()=>parseElBustoDetail(detailStructured('Agrupación de Ayuntamientos de Sansol, Desojo y El Busto'),listing,now));
  assert.throws(()=>parseElBustoDetail(detailStructured('Ayuntamiento de Busturia'),listing,now));
  assert.throws(()=>parseElBustoDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('El Busto keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseElBustoSearch(cardLegacy())[0];
  const mismatched=parseElBustoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de El Busto'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto');
  assert.equal(mismatched.organization,'Ayuntamiento de El Busto');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseElBustoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseElBustoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseElBustoDetail(detailStructured(),parseElBustoSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseElBustoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de El Busto',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeElBustoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeElBustoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('El Busto accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(EL_BUSTO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeElBusto(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [EL_BUSTO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_EL_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_EL_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [EL_BUSTO_EL_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_EL_BUSTO_EL_BUSTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeElBusto(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
