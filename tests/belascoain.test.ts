import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BELASCOAIN_IVAP_SEARCH,
  BELASCOAIN_UNACCENTED_IVAP_SEARCH,
  BERASKOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BELASCOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BELASCOAIN_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BERASKOAIN_IVAP_SEARCH,
  BELASCOAIN_BELASCOAIN_IVAP_SEARCH,
  BELASCOAIN_BERASKOAIN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BELASCOAIN_BELASCOAIN_IVAP_SEARCH,
  UDALA_DE_BELASCOAIN_IVAP_SEARCH,
  BELASCOAINKO_UDALA_IVAP_SEARCH,
  BERASKOAINGO_UDALA_IVAP_SEARCH,
  BELASCOAIN_IVAP_SEARCHES,
  parseBelascoainSearch,
  parseBelascoainDetail,
  dedupeBelascoainCalls,
  scrapeBelascoain,
} from '../scripts/scrapers/belascoain';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-belascoain/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/belascoain_aux_adm/es_def/adjuntos/Bases_Belascoain.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/belascoain_aux_adm/es_def/adjuntos/Bases_Belascoain.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/belascoain_aux_adm/es_def/adjuntos/Temario_Belascoain.pdf';
const municipalBasesHttp='http://www.belascoain.net/wp-content/uploads/2027/01/bases.pdf';
const officeBases='https://sedeelectronica.belascoain.net/ficherorecurso.aspx?id=bases-bases&inline=True';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BELASCOÁIN')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Belascoáin - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin Ofertante: Ayuntamiento de Belascoáin (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BELASCOÁIN')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${officeBases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Belascoáin'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const verifiedLabels=[
  'BELASCOÁIN',
  'BELASCOAIN',
  'AYUNTAMIENTO DE BELASCOÁIN',
  'AYUNTAMIENTO DE BELASCOAIN',
  'BELASCOÁIN / BELASCOAIN',
  'AYUNTAMIENTO DE BELASCOÁIN / BELASCOAIN',
  'UDALA DE BELASCOÁIN',
  'BELASCOAINKO UDALA',
];
const verifiedActive=[
  'd5cd948df760f722ad9d200e8ef5b303e84949a4a59a3b814e32a128900af258',
  '1b72f4fe3182bd43f2869ea0a7fe4941eab7626c8338827f1cd05f40dcab29a7',
  'b1a9bfd30ceb9520dbc9bb93527673cde73e343cdd4e03a9739954507d94dfc9',
  '606b62aa19aae137ca37e41cd7c78fa092249cb940df7225029b09c31d183596',
  '85eb03478ba1cd659685159cf1936be404603f991609aa021ba586af7ed7ccee',
  '77734c304ced4134fb0cc51d95949a729dcf55e09c6e2322b28890903181fb08',
  '7fa69e05ad5604e62fa65d4d11c8884de802ddd6ae36762b767b80245b3c17f0',
  '2ebbc785a31ed068ecd54ac8b0c693cf809db181c07e935b7f0e75df3a223ccb',
];
const verifiedAll=[
  'a852192bc3b975f7a89410650b745283e47ed3f125202af8e4d932813a018bed',
  '8061d6f8f7e104d94ca522d7f795b87bd951a1a6f3e340f28674e233526b8c16',
  '00428e674b9bf8b855182fd696c43f4b9cee34ec527e1a0af279126f08efd867',
  'a483c0c3c20b0bd9da7256c0b342d21a8dada4f65610123e7653f7d4936a8c81',
  'f5902ba973ff0a01f68aade4bbfd6dec11e1ebe57f16344ef7c327c311bf6f7e',
  '8ee9487c505836acabd793e3558e0b0938bc1d1e87b8e921f8c59934db0b4fad',
  'f36dd96e2f0255f40d0e3873351bdf2ec8c16c06fc9812b1e7b41ba7e9232ecc',
  '1df842bb4d8dba2ed55462ab3a14407783823cb85b2ef28bce224ba2b5f87233',
];

test('Belascoáin IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BELASCOAIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BELASCOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.BELASCO%C3%81IN,rrhhEndDate/);
  assert.match(BELASCOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.BELASCOAIN,rrhhEndDate/);
  assert.match(BERASKOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.BERASKOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BELASCOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BELASCO%C3%81IN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BELASCOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BELASCOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BERASKOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BERASKOAIN,rrhhEndDate/);
  assert.match(BELASCOAIN_BELASCOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.BELASCO%C3%81IN%20%2F%20BELASCOAIN,rrhhEndDate/);
  assert.match(BELASCOAIN_BERASKOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.BELASCO%C3%81IN%20%2F%20BERASKOAIN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BELASCOAIN_BELASCOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BELASCO%C3%81IN%20%2F%20BELASCOAIN,rrhhEndDate/);
  assert.match(UDALA_DE_BELASCOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BELASCO%C3%81IN,rrhhEndDate/);
  assert.match(BELASCOAINKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BELASCOAINKO%20UDALA,rrhhEndDate/);
  assert.match(BERASKOAINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BERASKOAINGO%20UDALA,rrhhEndDate/);
  assert.equal(BELASCOAIN_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('belascoain'));
  const source=sources.find(item=>item.id==='belascoain');
  assert.equal(source?.url,BELASCOAIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;
      municipalPagesApiCount?:number;municipalPostsApiCount?:number;
      municipalPagesApiSha256?:string;municipalPostsApiSha256?:string;
      electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-052');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('belascoain'));
  assert.equal(entry?.officialEmploymentUrl,BELASCOAIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['belascoain']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-20T16:37:50Z/);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,verifiedActive[0]);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,verifiedAll[0]);
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,8);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),verifiedLabels);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.activeSearchSha256),verifiedActive);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.allTimeSearchSha256),verifiedAll);
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'fd3d4371738081f24c8da6d61cded0b3e068fe7f380b76ac71658f2931397ba9');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'6c04139a7f2747770960a3e28eef97a2c6631fbd003a9784ea7bae6fa26a31d5');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiCount,36);
  assert.equal(entry?.employmentPageReview?.municipalPostsApiCount,0);
  assert.equal(entry?.employmentPageReview?.municipalPagesApiSha256,'f1bdc0f69f90c8243c28aa01a953462f301e4ca73bcd72e3ed412abe3bd71748');
  assert.equal(entry?.employmentPageReview?.municipalPostsApiSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'ed56b3d6d7d461ca608d0869c7de6667aaf19e599fdf016cb461f4ab0e6e17b2');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Belascoáin accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseBelascoainSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBelascoainSearch('<body>Menú de empleo</body>'));
  const listings=parseBelascoainSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['BELASCOÁIN','BELASCOAIN','BERASKOAIN','AYUNTAMIENTO DE BELASCOÁIN','AYUNTAMIENTO DE BELASCOAIN','AYUNTAMIENTO DE BERASKOAIN','BERASKOAINGO UDALA','UDALA DE BELASCOÁIN','BELASCOÁIN / BELASCOAIN','BELASCOÁIN / BERASKOAIN','Belascoáin (Navarra)','Beraskoaingo Udala'])
    assert.equal(parseBelascoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Pitillas','Mancomunidad de Belascoáin y Pitillas','Concejo de Belascoáin','Ayuntamiento de Belascoáin de Otro','Belascoáin / Otro'])
    assert.throws(()=>parseBelascoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Belascoáin maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBelascoainSearch(cardAdmin())[0];
  const call=parseBelascoainDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'belascoain');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Belascoáin');
  assert.equal(call.location,'Belascoáin');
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
    [officeBases,'bases'],
    ['https://www.belascoain.net/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBelascoainDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBelascoainDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseBelascoainDetail(detailStructured('Concejo de Belascoáin'),listing,now));
  assert.throws(()=>parseBelascoainDetail(detailStructured('Ayuntamiento de Pitillas'),listing,now));
  assert.throws(()=>parseBelascoainDetail(detailStructured('Mancomunidad de Belascoáin y Pitillas'),listing,now));
  assert.throws(()=>parseBelascoainDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Belascoáin keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBelascoainSearch(cardLegacy())[0];
  const mismatched=parseBelascoainDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Belascoáin'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin');
  assert.equal(mismatched.organization,'Ayuntamiento de Belascoáin');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBelascoainDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBelascoainDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseBelascoainDetail(detailStructured(),parseBelascoainSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseBelascoainDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Belascoáin',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBelascoainCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBelascoainCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Belascoáin accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BELASCOAIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBelascoain(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BELASCOAIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [BELASCOAIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BERASKOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BELASCOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BELASCOAIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BERASKOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BELASCOAIN_BELASCOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BELASCOAIN_BERASKOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BELASCOAIN_BELASCOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BELASCOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BELASCOAINKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BERASKOAINGO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBelascoain(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
