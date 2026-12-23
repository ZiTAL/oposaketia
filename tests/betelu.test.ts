import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BETELU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BETELU_IVAP_SEARCH,
  BETELUKO_UDALA_IVAP_SEARCH,
  BETELU_BETELU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BETELU_BETELU_IVAP_SEARCH,
  UDALA_DE_BETELU_IVAP_SEARCH,
  BETELU_IVAP_SEARCHES,
  parseBeteluSearch,
  parseBeteluDetail,
  dedupeBeteluCalls,
  scrapeBetelu,
} from '../scripts/scrapers/betelu';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-betelu/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/betelu_aux_adm/es_def/adjuntos/Bases_Betelu.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/betelu_aux_adm/es_def/adjuntos/Bases_Betelu.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/betelu_aux_adm/es_def/adjuntos/Temario_Betelu.pdf';
const municipalBasesHttp='http://www.betelu.eus/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BETELU')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Betelu - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu Ofertante: Ayuntamiento de Betelu (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BETELU')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Betelu'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Betelu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BETELU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BETELU,rrhhEndDate/);
  assert.match(BETELUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BETELUKO%20UDALA,rrhhEndDate/);
  assert.match(BETELU_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.BETELU%20%2F%20BETELU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BETELU_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BETELU%20%2F%20BETELU,rrhhEndDate/);
  assert.match(UDALA_DE_BETELU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BETELU,rrhhEndDate/);
  assert.equal(BETELU_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('betelu'));
  const source=sources.find(item=>item.id==='betelu');
  assert.equal(source?.url,BETELU_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialHistoricalCallSha256?:string;officialHistoricalNoticeUrl?:string;
      officialHistoricalNoticeSha256?:string;
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;
      municipalPagesApiCount?:number;municipalPostsApiCount?:number;
      municipalPagesApiSha256?:string;municipalPostsApiSha256?:string;
      municipalStabilizationPageSha256?:string;officialHistoricalNoticeSha2562022?:string;
      historicalMunicipalDocuments2022?:{url:string;sha256:string}[];
      electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
      priorReview?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-055');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('betelu'));
  assert.equal(entry?.officialEmploymentUrl,BETELU_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['betelu']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'b8dcbd08edb4bcf212758ceedeeb219de69e933db2e2d2a9d563cb64993939c3');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'ffed9670120329ed6c929262bf5fc1a671a30e7669f15fa37d9a3161c7c817cb');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'BETELU','AYUNTAMIENTO DE BETELU','BETELUKO UDALA','BETELU / BETELU','AYUNTAMIENTO DE BETELU / BETELU','UDALA DE BETELU',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.activeSearchSha256,'3e8f76bda057f6aa798185821e1330edf43258a08509dd1d98e348b616f3cd7c');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'fb4435499d6b362295b6fdc9810535437696ee7d703a680989bc69043aec3a84');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.allTimeFirstPageRecordCount,1);
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.filter(row=>row.allTimeFirstPageRecordCount>0).length,1);
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'f24d813d50720ed96066e8840698decbcf25a9dd60c48f88a5194a5a5c170817');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/211/5');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'74471e5c7aa0e953f5d054bde583294b7e8cb4fb8b2143d0d8ba618b2a455f50');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'a6456c8e80b25582e6711d3944af0d6793bdc1ad6da851c6a4bc1f566f1df843');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'9db0fdc3d22c8543e4ced341c5fb3c4081b81041bbf33dcf8ab70af575bd7950');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiCount,58);
  assert.equal(entry?.employmentPageReview?.municipalPostsApiCount,28);
  assert.equal(entry?.employmentPageReview?.municipalPagesApiSha256,'e26770eb3d29036cae6657f65f5bfa456ec1cd35209787ff041dbeae2fedac25');
  assert.equal(entry?.employmentPageReview?.municipalPostsApiSha256,'cd9126b1894a95921c3f9c2c95617606b4648301abee4ff1ce7ba7f7fbff44f9');
  assert.equal(entry?.employmentPageReview?.municipalStabilizationPageSha256,'e9ca20ce186efee93db4d42a047a2889644ada20e8fbcf871cb94326244c9642');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha2562022,'f5ba12c868bdcd9eae3ab3cc8154bd7f92652e18744415dde64a1621025cc246');
  assert.equal(entry?.employmentPageReview?.historicalMunicipalDocuments2022?.length,5);
  assert.equal(entry?.employmentPageReview?.historicalMunicipalDocuments2022?.[0]?.sha256,'63a8eb83570bf064c01043e2592524ba32058714c4429d86841b80ef9af3b907');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'13f611c5a20cce1f1f47efe8c1c9cce4c993f609c85b1cd520f703ab4c5bf10c');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-05-08 to 2026-11-24/);
});

test('Betelu accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseBeteluSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBeteluSearch('<body>Menú de empleo</body>'));
  const listings=parseBeteluSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['BETELU','AYUNTAMIENTO DE BETELU','BETELUKO UDALA','BETELU / BETELU','AYUNTAMIENTO DE BETELU / BETELU','UDALA DE BETELU','Betelu (Navarra)','Beteluko Udala'])
    assert.equal(parseBeteluSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Oroz-Betelu','OROZ-BETELU','Pitillas','Mancomunidad de Betelu y Pitillas','Mancomunidad Deportiva de Betelu','Concejo de Betelu','Ayuntamiento de Betelu de Otro','Betelu / Otro'])
    assert.throws(()=>parseBeteluSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Betelu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBeteluSearch(cardAdmin())[0];
  const call=parseBeteluDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'betelu');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Betelu');
  assert.equal(call.location,'Betelu');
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
    ['https://www.betelu.eus/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBeteluDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBeteluDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseBeteluDetail(detailStructured('Concejo de Betelu'),listing,now));
  assert.throws(()=>parseBeteluDetail(detailStructured('Ayuntamiento de Pitillas'),listing,now));
  assert.throws(()=>parseBeteluDetail(detailStructured('Mancomunidad de Betelu y Pitillas'),listing,now));
  assert.throws(()=>parseBeteluDetail(detailStructured('Ayuntamiento de Oroz-Betelu'),listing,now));
  assert.throws(()=>parseBeteluDetail(detailStructured('Mancomunidad Deportiva de Betelu'),listing,now));
  assert.throws(()=>parseBeteluDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Betelu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBeteluSearch(cardLegacy())[0];
  const mismatched=parseBeteluDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Betelu'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu');
  assert.equal(mismatched.organization,'Ayuntamiento de Betelu');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBeteluDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBeteluDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseBeteluDetail(detailStructured(),parseBeteluSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseBeteluDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Betelu',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBeteluCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBeteluCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Betelu accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BETELU_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBetelu(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BETELU_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_BETELU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BETELUKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BETELU_BETELU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BETELU_BETELU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BETELU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBetelu(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
