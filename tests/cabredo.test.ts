import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CABREDO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CABREDO_IVAP_SEARCH,
  CABREDOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CABREDO_IVAP_SEARCH,
  CABREDO_CABREDO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CABREDO_CABREDO_IVAP_SEARCH,
  CABREDO_IVAP_SEARCHES,
  parseCabredoSearch,
  parseCabredoDetail,
  dedupeCabredoCalls,
  scrapeCabredo,
} from '../scripts/scrapers/cabredo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-cabredo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cabredo_aux_adm/es_def/adjuntos/Bases_Cabredo.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/cabredo_aux_adm/es_def/adjuntos/Bases_Cabredo.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/cabredo_aux_adm/es_def/adjuntos/Temario_Cabredo.pdf';
const municipalBasesHttp='http://www.cabredo.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CABREDO')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Cabredo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo Ofertante: Ayuntamiento de Cabredo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CABREDO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Cabredo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Cabredo IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CABREDO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CABREDO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABREDO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CABREDO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CABREDO,rrhhEndDate/);
  assert.match(CABREDOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABREDOKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CABREDO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CABREDO,rrhhEndDate/);
  assert.match(CABREDO_CABREDO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CABREDO%20%2F%20CABREDO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CABREDO_CABREDO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CABREDO%20%2F%20CABREDO,rrhhEndDate/);
  assert.equal(CABREDO_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('cabredo'));
  const source=sources.find(item=>item.id==='cabredo');
  assert.equal(source?.url,CABREDO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHttpsError?:string;electronicOfficeRobotsSha256?:string;entityRecordSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-063');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('cabredo'));
  assert.equal(entry?.officialEmploymentUrl,CABREDO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['cabredo']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-11-30T12:02:03Z/);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'2cbcf5e2eeb30f41dea83053fbbb02f977065f56b6334754cd21450e50226a06');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'6c605c2559afaf26edb71eb8ae338036f58bc307625d7cd4c445532a44a794ff');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'CABREDO','AYUNTAMIENTO DE CABREDO','CABREDOKO UDALA',
    'UDALA DE CABREDO','CABREDO / CABREDO','AYUNTAMIENTO DE CABREDO / CABREDO',
  ]);
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>
    row.activeRecordCount===0&&row.activeSearchOutcome==='explicit-empty'&&
    row.allTimeFirstPageRecordCount===0&&row.allTimeSearchOutcome==='explicit-empty'&&
    row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHttpsError,'connection reset by peer');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(entry?.employmentPageReview?.entityRecordSha256,'5b8121006a08ca4b42de784d92dc0a5951654b5c509d74fedc105a70a4cbd031');
});

test('Cabredo accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseCabredoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCabredoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCabredoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCabredoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CABREDO',
    'AYUNTAMIENTO DE CABREDO',
    'CABREDOKO UDALA',
    'UDALA DE CABREDO',
    'CABREDO / CABREDO',
    'AYUNTAMIENTO DE CABREDO / CABREDO',
    'Cabredo (Navarra)',
    'Cabredoko Udala',
  ])
    assert.equal(parseCabredoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Cabredo del Campo','Concejo de Cabredo','Mancomunidad de Cabredo','Ayuntamiento de Cabredo de Otro','Cabredo / Otro'])
    assert.throws(()=>parseCabredoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Cabredo maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCabredoSearch(cardAdmin())[0];
  const call=parseCabredoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'cabredo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Cabredo');
  assert.equal(call.location,'Cabredo');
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
    ['https://www.cabredo.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCabredoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCabredoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Cabredo','Mancomunidad de Cabredo','Ayuntamiento de Cabredo de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseCabredoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Cabredo keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCabredoSearch(cardLegacy())[0];
  const mismatched=parseCabredoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Cabredo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo');
  assert.equal(mismatched.organization,'Ayuntamiento de Cabredo');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCabredoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCabredoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseCabredoDetail(detailStructured(),parseCabredoSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseCabredoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Cabredo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCabredoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCabredoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Cabredo rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCabredo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Cabredo accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CABREDO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCabredo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CABREDO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CABREDO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CABREDOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CABREDO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CABREDO_CABREDO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CABREDO_CABREDO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCabredo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
