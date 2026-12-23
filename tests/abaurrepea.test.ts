import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ABAURREPEA_IVAP_SEARCH,
  ABAURREA_BAJA_IVAP_SEARCH,
  ABAURREPEA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREPEAKO_UDALA_IVAP_SEARCH,
  ABAURREPEA_ABAURREA_BAJA_IVAP_SEARCH,
  ABAURREPEA_ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREPEA_IVAP_SEARCHES,
  parseAbaurrepeaSearch,
  parseAbaurrepeaDetail,
  dedupeAbaurrepeaCalls,
  scrapeAbaurrepea,
} from '../scripts/scrapers/abaurrepea';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-abaurrepea/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurrepea_aux_adm/es_def/adjuntos/Bases_Abaurrepea.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurrepea_aux_adm/es_def/adjuntos/Bases_Abaurrepea.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurrepea_aux_adm/es_def/adjuntos/Temario_Abaurrepea.pdf';
const municipalBasesHttp='http://www.abaurrepea.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='ABAURREPEA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja Ofertante: Ayuntamiento de Abaurrea Baja (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ABAURREPEA / ABAURREA BAJA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Abaurrepea / Abaurrea Baja'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Abaurrepea IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ABAURREPEA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ABAURREPEA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREPEA,rrhhEndDate/);
  assert.match(ABAURREA_BAJA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREA%20BAJA/);
  assert.match(ABAURREPEA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREPEA/);
  assert.match(ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREA%20BAJA/);
  assert.match(ABAURREPEAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREPEAKO%20UDALA/);
  assert.match(ABAURREPEA_ABAURREA_BAJA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREPEA%20%2F%20ABAURREA%20BAJA/);
  assert.match(ABAURREPEA_ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREPEA%20%2F%20ABAURREA%20BAJA/);
  assert.equal(ABAURREPEA_IVAP_SEARCHES.length,7);
  assert.ok(recurringSourceIds.includes('abaurrepea'));
  const source=sources.find(item=>item.id==='abaurrepea');
  assert.equal(source?.url,ABAURREPEA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;electronicOfficeUrl?:string;electronicOfficeRobotsSha256?:string;
      electronicOfficeSha256?:string;electronicOfficeOutcome?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-004');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('abaurrepea'));
  assert.equal(entry?.officialEmploymentUrl,ABAURREPEA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['abaurrepea']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'0e6d43b60151fe8c864dfe23e22b6fc8f8267cf47676d2937c197503bb5f5833');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'37788a7b0cf785f8b7cd34d8c2ee54fc772f8b73688d9306e2b8403fdb62fa69');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,7);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),['ABAURREPEA','ABAURREA BAJA','AYUNTAMIENTO DE ABAURREPEA','AYUNTAMIENTO DE ABAURREA BAJA','ABAURREPEAKO UDALA','ABAURREPEA / ABAURREA BAJA','AYUNTAMIENTO DE ABAURREPEA / ABAURREA BAJA']);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[5]?.activeSearchSha256,'34364790fda32243d1a53d3c37da6aef428de75d61819fa3ba8b18ea1cac14fa');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[6]?.allTimeSearchSha256,'be65e966d17c30779e034ebe36ddb73d86fe584af68c1687161a1d5f05f15514');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'3b5b0f717cc81f1d4fa9f3cfa49ae74b6f5afde1c199797f2760ad00750da789');
  assert.equal(entry?.employmentPageReview?.electronicOfficeUrl,'https://abaurrepea.sedelectronica.es/info.0');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'d97aad9cf0d17e362084a4c8d98efcc8da81ce323e30ca7ab7561e0a3e2c926f');
});

test('Abaurrepea accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseAbaurrepeaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAbaurrepeaSearch('<body>Menú de empleo</body>'));
  const listings=parseAbaurrepeaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ABAURREA BAJA','AYUNTAMIENTO DE ABAURREPEA','AYUNTAMIENTO DE ABAURREA BAJA','ABAURREPEAKO UDALA','Abaurrepea / Abaurrea Baja','Abaurrea Baja','Abaurrepeako Udala','Abaurrea Bajako Udala'])
    assert.equal(parseAbaurrepeaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Abaurrea Alta','Abaurregaina','Abaurregaina / Abaurrea Alta','Concejo de Abaurrepea','Junta General del Valle de Aezkoa','Ayuntamiento de Abaurrea Baja de Otro'])
    assert.throws(()=>parseAbaurrepeaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Abaurrepea maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAbaurrepeaSearch(cardAdmin())[0];
  const call=parseAbaurrepeaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'abaurrepea');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Abaurrepea / Abaurrea Baja');
  assert.equal(call.location,'Abaurrepea / Abaurrea Baja');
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
    ['https://www.abaurrepea.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAbaurrepeaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAbaurrepeaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAbaurrepeaDetail(detailStructured('Concejo de Abaurrepea'),listing,now));
  assert.throws(()=>parseAbaurrepeaDetail(detailStructured('Ayuntamiento de Abaurregaina / Abaurrea Alta'),listing,now));
  assert.throws(()=>parseAbaurrepeaDetail(detailStructured('Ayuntamiento de Abaurrea Alta'),listing,now));
  assert.throws(()=>parseAbaurrepeaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Abaurrepea keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAbaurrepeaSearch(cardLegacy())[0];
  const mismatched=parseAbaurrepeaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Abaurrepea / Abaurrea Baja'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja');
  assert.equal(mismatched.organization,'Ayuntamiento de Abaurrepea / Abaurrea Baja');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAbaurrepeaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAbaurrepeaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAbaurrepeaDetail(detailStructured(),parseAbaurrepeaSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAbaurrepeaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurrepea / Abaurrea Baja',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAbaurrepeaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAbaurrepeaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Abaurrepea accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ABAURREPEA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAbaurrepea(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ABAURREPEA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ABAURREA_BAJA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREPEA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREPEAKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREPEA_ABAURREA_BAJA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREPEA_ABAURREA_BAJA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAbaurrepea(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
