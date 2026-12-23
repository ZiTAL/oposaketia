import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ANSOAIN_IVAP_SEARCH,
  ANSOAIN_UNACCENTED_IVAP_SEARCH,
  ANTSOAIN_IVAP_SEARCH,
  ANSOAIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,
  ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANSOAIN_ANTSOAIN_IVAP_SEARCH,
  ANSOAIN_ANTSOAIN_UNACCENTED_IVAP_SEARCH,
  ANSOAIN_ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANSOAIN_ANTSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,
  ANTSOAINGO_UDALA_IVAP_SEARCH,
  ANSOAIN_IVAP_SEARCHES,
  parseAnsoainSearch,
  parseAnsoainDetail,
  dedupeAnsoainCalls,
  scrapeAnsoain,
} from '../scripts/scrapers/ansoain';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-ansoain/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ansoain_aux_adm/es_def/adjuntos/Bases_Ansoain.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/ansoain_aux_adm/es_def/adjuntos/Bases_Ansoain.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ansoain_aux_adm/es_def/adjuntos/Temario_Ansoain.pdf';
const municipalBasesHttp='http://www.ansoain.es/wp-content/uploads/2027/01/bases.pdf';
const bonBases='https://bon.navarra.es/es/anuncio/-/texto/2027/1/2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ANSOÁIN')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Comunidad Foral de Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de director/a de recursos humanos en el Ayuntamiento de Ansoain',
  '1 plaza de director/a de recursos humanos en el Ayuntamiento de Ansoain Ofertante: Ayuntamiento de Ansoain (Comunidad Foral de Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (05/07/2024 - 20/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ANSOÁIN')=>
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
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`) +
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${bonBases}">Convocatoria/Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ansoain'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Título de Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${bonBases}">Convocatoria/Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ansoáin / Antsoain IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ANSOAIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ANSOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANSO%C3%81IN,rrhhEndDate/);
  assert.match(ANSOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANSOAIN,rrhhEndDate/);
  assert.match(ANTSOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANTSOAIN,rrhhEndDate/);
  assert.match(ANSOAIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANSO%C3%81IN,rrhhEndDate/);
  assert.match(ANSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANSOAIN,rrhhEndDate/);
  assert.match(ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANTSOAIN,rrhhEndDate/);
  assert.match(ANSOAIN_ANTSOAIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANSO%C3%81IN%20%2F%20ANTSOAIN/);
  assert.match(ANSOAIN_ANTSOAIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANSOAIN%20%2F%20ANTSOAIN/);
  assert.match(ANSOAIN_ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANSO%C3%81IN%20%2F%20ANTSOAIN/);
  assert.match(ANSOAIN_ANTSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANSOAIN%20%2F%20ANTSOAIN/);
  assert.match(ANTSOAINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANTSOAINGO%20UDALA/);
  assert.equal(ANSOAIN_IVAP_SEARCHES.length,11);
  assert.ok(recurringSourceIds.includes('ansoain'));
  const source=sources.find(item=>item.id==='ansoain');
  assert.equal(source?.url,ANSOAIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      selectionSeatRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-016');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ansoain'));
  assert.equal(entry?.officialEmploymentUrl,ANSOAIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ansoain']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'5fe1bff3417e4f0a46ac5afb37ef899390ea2a0eae3b40eca7a55b90417905f9');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'0a243491309276f40fb28f92ae99853a40f0f03e6d159615e2c1ebc017290eeb');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.selectionSeatRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,11);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'ANSOÁIN','ANSOAIN','ANTSOAIN','AYUNTAMIENTO DE ANSOÁIN','AYUNTAMIENTO DE ANSOAIN','AYUNTAMIENTO DE ANTSOAIN','ANSOÁIN / ANTSOAIN','ANSOAIN / ANTSOAIN','AYUNTAMIENTO DE ANSOÁIN / ANTSOAIN','AYUNTAMIENTO DE ANSOAIN / ANTSOAIN','ANTSOAINGO UDALA',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[3]?.activeSearchSha256,'fc93642cc69b5c061cfd00f5eef44e6e52a89f82f1f5a01e0a3181ecaeea8ccc');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[3]?.allTimeFirstPageRecordCount,4);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'5b2d4255ae552689b5e964c8e2e21cee5927055441fee9dfcd930d5d86bb83f2');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimeFirstPageRecordCount,10);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimePaginationPresent,true);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[10]?.allTimeSearchSha256,'3280596d018f1e666c09547eda22d226e572aa886c751390a09d1a9c35e28601');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&(row.label==='AYUNTAMIENTO DE ANSOÁIN'||row.label==='AYUNTAMIENTO DE ANSOAIN'||row.allTimeFirstPageRecordCount===0)));
});

test('Ansoáin / Antsoain accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseAnsoainSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAnsoainSearch('<body>Menú de empleo</body>'));
  const listings=parseAnsoainSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ANSOÁIN','ANSOAIN','ANTSOAIN','AYUNTAMIENTO DE ANSOÁIN','AYUNTAMIENTO DE ANSOÁIN','AYUNTAMIENTO DE ANTSOAIN','AYUNTAMIENTO DE ANSOÁIN / ANTSOAIN','Antsoaingo Udala']){
    assert.equal(parseAnsoainSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Ansoáin de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnsoainSearch(other));
  const concejo=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Concejo de Ansoáin (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnsoainSearch(concejo));
  const mancomunidad=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Mancomunidad de Servicios Sociales de Ansoáin (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnsoainSearch(mancomunidad));
});

test('Ansoáin / Antsoain maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAnsoainSearch(cardAdmin())[0];
  const call=parseAnsoainDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ansoain');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ansoáin / Antsoain');
  assert.equal(call.location,'Ansoáin / Antsoain');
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
    ['https://www.ansoain.es/wp-content/uploads/2027/01/bases.pdf','bases'],
    [bonBases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAnsoainDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAnsoainDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAnsoainDetail(detailStructured('Concejo de Ansoáin'),listing,now));
  assert.throws(()=>parseAnsoainDetail(detailStructured('Mancomunidad de Servicios Sociales de Ansoáin'),listing,now));
  assert.throws(()=>parseAnsoainDetail(detailStructured('Ayuntamiento de Ansoáin de Otro'),listing,now));
});

test('Ansoáin / Antsoain keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAnsoainSearch(cardLegacy())[0];
  const mismatched=parseAnsoainDetail(legacyDetail({heading:'1 plaza de oficial administrativo/a en el Ayuntamiento de Ansoain'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de director/a de recursos humanos en el Ayuntamiento de Ansoain');
  assert.equal(mismatched.organization,'Ayuntamiento de Ansoáin / Antsoain');
  assert.equal(mismatched.deadline,'2024-07-20');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAnsoainDetail(legacyDetail({heading:'1 plaza de director/a de recursos humanos en el Ayuntamiento de Ansoain',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAnsoainDetail(legacyDetail({heading:'1 plaza de director/a de recursos humanos en el Ayuntamiento de Ansoain'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonBases]);

  const sameStructured=parseAnsoainDetail(detailStructured(),parseAnsoainSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const legacyAux=parseAnsoainSearch(card(
    legacyUrl,
    '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ansoáin / Antsoain',
    '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ansoáin / Antsoain Ofertante: Ayuntamiento de Ansoain (Comunidad Foral de Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
  ))[0];
  const matchingWithBases=parseAnsoainDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ansoáin / Antsoain',links:`<a href="${basesHttp}">Bases</a>`}),legacyAux,now);
  assert.deepEqual(dedupeAnsoainCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAnsoainCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ansoáin / Antsoain accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ANSOAIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAnsoain(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ANSOAIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ANSOAIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTSOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_ANTSOAIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_ANTSOAIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_ANTSOAIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANSOAIN_ANTSOAIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTSOAINGO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAnsoain(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
