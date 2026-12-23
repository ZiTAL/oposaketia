import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CABANILLAS_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CABANILLAS_IVAP_SEARCH,
  CABANILLASKO_UDALA_IVAP_SEARCH,
  CABANILLAS_CABANILLAS_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CABANILLAS_CABANILLAS_IVAP_SEARCH,
  UDALA_DE_CABANILLAS_IVAP_SEARCH,
  CABANILLAS_IVAP_SEARCHES,
  parseCabanillasSearch,
  parseCabanillasDetail,
  dedupeCabanillasCalls,
  scrapeCabanillas,
} from '../scripts/scrapers/cabanillas';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-cabanillas/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cabanillas_aux_adm/es_def/adjuntos/Bases_Cabanillas.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/cabanillas_aux_adm/es_def/adjuntos/Bases_Cabanillas.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cabanillas_aux_adm/es_def/adjuntos/Temario_Cabanillas.pdf';
const municipalBasesHttp='http://www.cabanillas.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CABANILLAS')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Cabanillas - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas Ofertante: Ayuntamiento de Cabanillas (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CABANILLAS')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Cabanillas'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Cabanillas IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CABANILLAS_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CABANILLAS_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABANILLAS,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CABANILLAS_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CABANILLAS,rrhhEndDate/);
  assert.match(CABANILLASKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABANILLASKO%20UDALA,rrhhEndDate/);
  assert.match(CABANILLAS_CABANILLAS_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABANILLAS%20%2F%20CABANILLAS,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CABANILLAS_CABANILLAS_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CABANILLAS%20%2F%20CABANILLAS,rrhhEndDate/);
  assert.match(UDALA_DE_CABANILLAS_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CABANILLAS,rrhhEndDate/);
  assert.equal(CABANILLAS_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('cabanillas'));
  const source=sources.find(item=>item.id==='cabanillas');
  assert.equal(source?.url,CABANILLAS_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialDataCatalogSha256?:string;
      officialHistoricalCallSha256?:string;officialHistoricalDataSha256?:string;officialHistoricalNoticeSha256?:string;
      municipalHomepageSha256?:string;municipalRobotsHttpStatus?:number;municipalRobotsSha256?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-062');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('cabanillas'));
  assert.equal(entry?.officialEmploymentUrl,CABANILLAS_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['cabanillas']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-20T17:33:22Z/);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'6989bc066c292a602477309c764057080e4f5fc1fd484998425715d7973ad532');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'bd6de63a856178e5681467a7984b90eb4f4f8d12b4b627aa2111872c87b6ad28');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'CABANILLAS','AYUNTAMIENTO DE CABANILLAS','CABANILLASKO UDALA',
    'CABANILLAS / CABANILLAS','AYUNTAMIENTO DE CABANILLAS / CABANILLAS','UDALA DE CABANILLAS',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.activeSearchSha256,'56536b69b988f80f5b06132697f98679d146f3b374e7856fb0c56400a684b32d');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'3759bc384b2a59938b855f599b81b7330722d36351904cf252b434f2fc2900e5');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.allTimeFirstPageRecordCount,6);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.allTimeSearchOutcome,'records');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.activeSearchOutcome==='explicit-empty'&&row.allTimePaginationPresent===false));
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.slice(2).every(row=>row.allTimeFirstPageRecordCount===0&&row.allTimeSearchOutcome==='explicit-empty'));
  assert.equal(entry?.employmentPageReview?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'77412065368b4a9b0a3a7e265c2845437707ea0e3c875fc236f211a2a6dadb2f');
  assert.equal(entry?.employmentPageReview?.officialHistoricalDataSha256,'25f1b5ce0315c6aa2357cab03d7043544b2a510cd302c3d515d8945d26901b24');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'577b0169b7a70a20957a22d71f6e3170b6359e6ad6c3791276ffcc24434de039');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'e33163b5407069cd521736e791278cf3e2741e17a1dcd26c7fdd1fa84d3bce58');
  assert.equal(entry?.employmentPageReview?.municipalRobotsHttpStatus,200);
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'4054601403da390ff959325768c179a73ec8618a6e820e859b2506b0b1832fcc');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Cabanillas accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseCabanillasSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCabanillasSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCabanillasSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCabanillasSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['CABANILLAS','AYUNTAMIENTO DE CABANILLAS','CABANILLASKO UDALA','CABANILLAS / CABANILLAS','AYUNTAMIENTO DE CABANILLAS / CABANILLAS','UDALA DE CABANILLAS','Cabanillas (Navarra)','Cabanillasko Udala'])
    assert.equal(parseCabanillasSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Cabanillas del Campo','Cabanillas de la Sierra','Mancomunidad de Cabanillas','Concejo de Cabanillas','Ayuntamiento de Cabanillas del Campo','Ayuntamiento de Cabanillas de Otro','Cabanillas / Otro'])
    assert.throws(()=>parseCabanillasSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Cabanillas maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCabanillasSearch(cardAdmin())[0];
  const call=parseCabanillasDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'cabanillas');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Cabanillas');
  assert.equal(call.location,'Cabanillas');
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
    ['https://www.cabanillas.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCabanillasDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCabanillasDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Cabanillas','Cabanillas del Campo','Cabanillas de la Sierra','Mancomunidad de Cabanillas','Ayuntamiento de Otro'])
    assert.throws(()=>parseCabanillasDetail(detailStructured(offerer),listing,now),offerer);
});

test('Cabanillas keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCabanillasSearch(cardLegacy())[0];
  const mismatched=parseCabanillasDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Cabanillas'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas');
  assert.equal(mismatched.organization,'Ayuntamiento de Cabanillas');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCabanillasDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCabanillasDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseCabanillasDetail(detailStructured(),parseCabanillasSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseCabanillasDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabanillas',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCabanillasCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCabanillasCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Cabanillas rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCabanillas(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Cabanillas accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CABANILLAS_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCabanillas(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CABANILLAS_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CABANILLAS_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CABANILLASKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CABANILLAS_CABANILLAS_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CABANILLAS_CABANILLAS_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CABANILLAS_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCabanillas(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
