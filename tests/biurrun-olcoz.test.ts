import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BIURRUN_OLCOZ_IVAP_SEARCH,
  BIURRUN_OLKOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIURRUN_OLCOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIURRUN_OLKOZ_IVAP_SEARCH,
  BIURRUN_OLKOZKO_UDALA_IVAP_SEARCH,
  BIURRUN_OLCOZKO_UDALA_IVAP_SEARCH,
  UDALA_DE_BIURRUN_OLCOZ_IVAP_SEARCH,
  UDALA_DE_BIURRUN_OLKOZ_IVAP_SEARCH,
  BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,
  BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,
  BIURRUN_OLCOZ_IVAP_SEARCHES,
  parseBiurrunOlcozSearch,
  parseBiurrunOlcozDetail,
  dedupeBiurrunOlcozCalls,
  scrapeBiurrunOlcoz,
} from '../scripts/scrapers/biurrun-olcoz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-biurrun-olcoz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/biurrun_olcoz_aux_adm/es_def/adjuntos/Bases_Biurrun_Olcoz.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/biurrun_olcoz_aux_adm/es_def/adjuntos/Bases_Biurrun_Olcoz.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/biurrun_olcoz_aux_adm/es_def/adjuntos/Temario_Biurrun_Olcoz.pdf';
const municipalBasesHttp='http://www.biurrun-olcoz.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BIURRUN-OLCOZ')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Biurrun - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz Ofertante: Ayuntamiento de Biurrun-Olcoz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BIURRUN-OLCOZ')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Biurrun-Olcoz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Biurrun-Olcoz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BIURRUN_OLCOZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BIURRUN_OLCOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLCOZ,rrhhEndDate/);
  assert.match(BIURRUN_OLKOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLKOZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BIURRUN_OLCOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BIURRUN-OLCOZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BIURRUN_OLKOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BIURRUN-OLKOZ,rrhhEndDate/);
  assert.match(BIURRUN_OLKOZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLKOZKO%20UDALA,rrhhEndDate/);
  assert.match(BIURRUN_OLCOZKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLCOZKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_BIURRUN_OLCOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BIURRUN-OLCOZ,rrhhEndDate/);
  assert.match(UDALA_DE_BIURRUN_OLKOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BIURRUN-OLKOZ,rrhhEndDate/);
  assert.match(BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLCOZ%20%2F%20BIURRUN-OLKOZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BIURRUN-OLCOZ%20%2F%20BIURRUN-OLKOZ,rrhhEndDate/);
  assert.match(BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.BIURRUN-OLCOZ%20%2F%20BIURRUN-OLCOZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BIURRUN-OLCOZ%20%2F%20BIURRUN-OLCOZ,rrhhEndDate/);
  assert.equal(BIURRUN_OLCOZ_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('biurrun-olcoz'));
  const source=sources.find(item=>item.id==='biurrun-olcoz');
  assert.equal(source?.url,BIURRUN_OLCOZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeRecordCount:number;allTimeSearchSha256?:string;allTimeFirstPageRecordCount?:number;allTimePaginationPresent?:boolean}[];
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;
      municipalPagesApiCount?:number;municipalPostsApiCount?:number;
      municipalPagesApiSha256?:string;municipalPostsApiSha256?:string;
      municipalEmploymentCategorySha256?:string;municipalEmploymentPostSha256?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-056');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('biurrun-olcoz'));
  assert.equal(entry?.officialEmploymentUrl,BIURRUN_OLCOZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['biurrun-olcoz']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-20T17:12:01Z/);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'9039a766e3edd49ea79a909629ead846189971b6830303b2a8a81c4301d8d5cd');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[0]?.label,'BIURRUN-OLCOZ');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[0]?.activeRecordCount,0);
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'cdbf3327b324cff54d0017be954afec53a822f76ffd1cbf64f4cd3ab912438e8');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'cc5dffaed08f4439247e8a895cb69caf22f65482471cbc3d87c13d9114609da6');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiCount,38);
  assert.equal(entry?.employmentPageReview?.municipalPostsApiCount,27);
  assert.equal(entry?.employmentPageReview?.municipalPagesApiSha256,'9331d1a45c7d9c2a1904b549dc904db1aab587253b324f6b81af4944fb0f6cef');
  assert.equal(entry?.employmentPageReview?.municipalPostsApiSha256,'072f387dd8bfe3e926af7c26612877a5e0d534d2814128a77b2020f3f222347f');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentCategorySha256,'a7c9407f63b067eedbeaec0ed2e46498bfe8546d86a6080bc3c916e6df07b75e');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPostSha256,'186c01bb021ad87e37254662c70632cf3304af5c48b3195621e3c3b5aa1ffe65');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Biurrun-Olcoz accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseBiurrunOlcozSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBiurrunOlcozSearch('<body>Menú de empleo</body>'));
  const listings=parseBiurrunOlcozSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'BIURRUN-OLCOZ',
    'BIURRUN-OLKOZ',
    'AYUNTAMIENTO DE BIURRUN-OLCOZ',
    'AYUNTAMIENTO DE BIURRUN-OLKOZ',
    'BIURRUN-OLKOZKO UDALA',
    'BIURRUN-OLCOZKO UDALA',
    'UDALA DE BIURRUN-OLCOZ',
    'BIURRUN-OLCOZ / BIURRUN-OLKOZ',
    'AYUNTAMIENTO DE BIURRUN-OLCOZ / BIURRUN-OLKOZ',
    'Biurrun-Olcoz (Navarra)',
    'Biurrun-Olkozko Udala',
  ])
    assert.equal(parseBiurrunOlcozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Concejo de Biurrun','Concejo de Olcoz','Mancomunidad de Biurrun-Olcoz','Mancomunidad de Servicios de Biurrun-Olcoz','Ayuntamiento de Biurrun-Olcoz de Otro','Biurrun / Olcoz','Ayuntamiento de Olcoz'])
    assert.throws(()=>parseBiurrunOlcozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Biurrun-Olcoz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBiurrunOlcozSearch(cardAdmin())[0];
  const call=parseBiurrunOlcozDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'biurrun-olcoz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Biurrun-Olcoz');
  assert.equal(call.location,'Biurrun-Olcoz');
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
    ['https://www.biurrun-olcoz.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBiurrunOlcozDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBiurrunOlcozDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Biurrun','Concejo de Olcoz','Mancomunidad de Biurrun-Olcoz','Ayuntamiento de Biurrun-Olcoz de Otro'])
    assert.throws(()=>parseBiurrunOlcozDetail(detailStructured(offerer),listing,now),offerer);
});

test('Biurrun-Olcoz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBiurrunOlcozSearch(cardLegacy())[0];
  const mismatched=parseBiurrunOlcozDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Biurrun-Olcoz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz');
  assert.equal(mismatched.organization,'Ayuntamiento de Biurrun-Olcoz');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBiurrunOlcozDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBiurrunOlcozDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseBiurrunOlcozDetail(detailStructured(),parseBiurrunOlcozSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseBiurrunOlcozDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Biurrun-Olcoz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBiurrunOlcozCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBiurrunOlcozCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Biurrun-Olcoz accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BIURRUN_OLCOZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBiurrunOlcoz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BIURRUN_OLCOZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [BIURRUN_OLKOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BIURRUN_OLCOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BIURRUN_OLKOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BIURRUN_OLKOZKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BIURRUN_OLCOZKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BIURRUN_OLCOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BIURRUN_OLKOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLKOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BIURRUN_OLCOZ_BIURRUN_OLCOZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBiurrunOlcoz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
