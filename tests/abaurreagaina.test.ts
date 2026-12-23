import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ABAURREGAINA_IVAP_SEARCH,
  ABAURREA_ALTA_IVAP_SEARCH,
  ABAURREGAINA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREA_ALTA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREAGAINA_IVAP_SEARCH,
  ABAURREAGAINA_AYUNTAMIENTO_IVAP_SEARCH,
  ABAURREGAINA_IVAP_SEARCHES,
  parseAbaurregainaSearch,
  parseAbaurregainaDetail,
  dedupeAbaurregainaCalls,
  scrapeAbaurregaina,
} from '../scripts/scrapers/abaurreagaina';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-abaurregaina/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurregaina_aux_adm/es_def/adjuntos/Bases_Abaurregaina.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurregaina_aux_adm/es_def/adjuntos/Bases_Abaurregaina.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/abaurregaina_aux_adm/es_def/adjuntos/Temario_Abaurregaina.pdf';
const municipalBasesHttp='http://www.abaurreagaina.com/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='ABAURREGAINA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta Ofertante: Ayuntamiento de Abaurrea Alta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ABAURREGAINA / ABAURREA ALTA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Abaurregaina / Abaurrea Alta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Abaurregaina IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ABAURREGAINA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ABAURREGAINA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREGAINA/);
  assert.match(ABAURREA_ALTA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREA%20ALTA/);
  assert.match(ABAURREGAINA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREGAINA/);
  assert.match(ABAURREA_ALTA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREA%20ALTA/);
  assert.match(ABAURREAGAINA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ABAURREAGAINA/);
  assert.match(ABAURREAGAINA_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAURREAGAINA/);
  assert.equal(ABAURREGAINA_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('abaurreagaina'));
  const source=sources.find(item=>item.id==='abaurreagaina');
  assert.equal(source?.url,ABAURREGAINA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalPostsFeedRecordCount?:number;
      municipalPagesFeedRecordCount?:number;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-003');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('abaurreagaina'));
  assert.equal(entry?.officialEmploymentUrl,ABAURREGAINA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['abaurreagaina']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'893d8fd65cb1e45a29dd183b0b893352b9deed696240ede6f1a0ea1b71c9a7f3');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'4e0a854d2be406f1e9182aa3b2f3acb67529e8fc045f8b7dfd65880b5947c03b');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),['ABAURREGAINA','ABAURREA ALTA','AYUNTAMIENTO DE ABAURREGAINA','AYUNTAMIENTO DE ABAURREA ALTA','ABAURREAGAINA','AYUNTAMIENTO DE ABAURREAGAINA']);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.activeSearchSha256,'b1a9ed4f6808077e052ff52752dc9acd08eb9b82d4349c3ac1e0d15f1431b5b1');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'b7d4cd2886e246ae625f3bac52cfed0e8dcdf2e5bdc1c12e785e139996ea0572');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'3b5b0f717cc81f1d4fa9f3cfa49ae74b6f5afde1c199797f2760ad00750da789');
  assert.equal(entry?.employmentPageReview?.municipalPostsFeedRecordCount,3);
  assert.equal(entry?.employmentPageReview?.municipalPagesFeedRecordCount,8);
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Abaurregaina accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseAbaurregainaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAbaurregainaSearch('<body>Menú de empleo</body>'));
  const listings=parseAbaurregainaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ABAURREA ALTA','AYUNTAMIENTO DE ABAURREGAINA','AYUNTAMIENTO DE ABAURREA ALTA','ABAURREAGAINA','Abaurregaina / Abaurrea Alta','Abaurreagaina / Abaurrea Alta','Abaurregainako Udala','Abaurreagainako Udala'])
    assert.equal(parseAbaurregainaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Abaurrea Baja','Abaurrepea','Concejo de Abaurregaina','Junta General del Valle de Aezkoa','Ayuntamiento de Abaurrea Alta de Otro'])
    assert.throws(()=>parseAbaurregainaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Abaurregaina maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAbaurregainaSearch(cardAdmin())[0];
  const call=parseAbaurregainaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'abaurreagaina');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Abaurregaina / Abaurrea Alta');
  assert.equal(call.location,'Abaurregaina / Abaurrea Alta');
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
    ['https://www.abaurreagaina.com/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAbaurregainaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAbaurregainaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAbaurregainaDetail(detailStructured('Concejo de Abaurregaina'),listing,now));
  assert.throws(()=>parseAbaurregainaDetail(detailStructured('Ayuntamiento de Abaurrea Baja'),listing,now));
  assert.throws(()=>parseAbaurregainaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Abaurregaina keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAbaurregainaSearch(cardLegacy())[0];
  const mismatched=parseAbaurregainaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Abaurregaina / Abaurrea Alta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta');
  assert.equal(mismatched.organization,'Ayuntamiento de Abaurregaina / Abaurrea Alta');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAbaurregainaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAbaurregainaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAbaurregainaDetail(detailStructured(),parseAbaurregainaSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAbaurregainaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Abaurregaina / Abaurrea Alta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAbaurregainaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAbaurregainaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Abaurregaina accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ABAURREGAINA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAbaurregaina(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ABAURREGAINA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ABAURREA_ALTA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREGAINA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREA_ALTA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREAGAINA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAURREAGAINA_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAbaurregaina(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
