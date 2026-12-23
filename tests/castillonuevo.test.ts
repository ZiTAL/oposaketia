import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CASTILLONUEVO_IVAP_SEARCH,
  GAZTELUBERRI_IVAP_SEARCH,
  CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,
  CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CASTILLONUEVO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GAZTELUBERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,
  CASTILLONUEVOKO_UDALA_IVAP_SEARCH,
  GAZTELUBERRIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CASTILLONUEVO_IVAP_SEARCH,
  UDALA_DE_GAZTELUBERRI_IVAP_SEARCH,
  CASTILLONUEVO_IVAP_SEARCHES,
  parseCastillonuevoSearch,
  parseCastillonuevoDetail,
  dedupeCastillonuevoCalls,
  scrapeCastillonuevo,
} from '../scripts/scrapers/castillonuevo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-castillonuevo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/castillonuevo_aux_adm/es_def/adjuntos/Temario_Castillonuevo.pdf';
const municipalBasesHttp='http://castillonuevo.sedipualba.es/firma/documento.aspx?csv=ABC#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CASTILLONUEVO / GAZTELUBERRI')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Castillonuevo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri Ofertante: Ayuntamiento de Castillonuevo / Gazteluberri (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CASTILLONUEVO / GAZTELUBERRI')=>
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
  `<a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Castillonuevo / Gazteluberri'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Castillonuevo / Gazteluberri IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CASTILLONUEVO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CASTILLONUEVO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASTILLONUEVO,rrhhEndDate/);
  assert.match(GAZTELUBERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.GAZTELUBERRI,rrhhEndDate/);
  assert.match(CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASTILLONUEVO%20%2F%20GAZTELUBERRI,rrhhEndDate/);
  assert.match(CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASTILLONUEVO%2FGAZTELUBERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CASTILLONUEVO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CASTILLONUEVO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GAZTELUBERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GAZTELUBERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CASTILLONUEVO%20%2F%20GAZTELUBERRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CASTILLONUEVO%2FGAZTELUBERRI,rrhhEndDate/);
  assert.match(CASTILLONUEVOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CASTILLONUEVOKO%20UDALA,rrhhEndDate/);
  assert.match(GAZTELUBERRIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GAZTELUBERRIKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CASTILLONUEVO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CASTILLONUEVO,rrhhEndDate/);
  assert.match(UDALA_DE_GAZTELUBERRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GAZTELUBERRI,rrhhEndDate/);
  assert.equal(CASTILLONUEVO_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('castillonuevo'));
  const source=sources.find(item=>item.id==='castillonuevo');
  assert.equal(source?.url,CASTILLONUEVO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/concejoak, mankomunitateak eta beste entitate bereiziak/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapRobotsSha256?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;municipalSitemapSha256?:string;
      municipalSitemapUrlCount?:number;municipalInfoPageSha256?:string;municipalSedeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-071');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('castillonuevo'));
  assert.equal(entry?.officialEmploymentUrl,CASTILLONUEVO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['castillonuevo']);
  assert.match(review?.priorReview??'',/2026-12-20T18:10:51Z/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,CASTILLONUEVO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'3a1fd5a32ee3468d01283a2a1dccda6ff5ebeca6308e5ab72560de7435515647');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.CASTILLONUEVO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'13687b26441cf0fd8d0ac627c905c2735bcb89a0bdfe9c5c122409942e089236');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.municipalHomepageSha256,'d53b2b1bde39cba2fa56e01a59ed9d278c2fafe834acd0c172b3c69616a7746c');
  assert.equal(review?.municipalRobotsSha256,'a8902407e10c4ddfc7cdc7923cfcad7bcb12bf8730d2e9af1da1ea5f958f07a1');
  assert.equal(review?.municipalSitemapSha256,'e4d6a144e015ceea7cf919c65d64541bde96d4d5f8dafdc464545a98303711d3');
  assert.equal(review?.municipalSitemapUrlCount,35);
  assert.equal(review?.municipalInfoPageSha256,'4746d977d45854a6c6f7aca2a70a80b3dbe3d149cf066c4702e4cbfa10d5d455');
  assert.equal(review?.municipalSedeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'CASTILLONUEVO','GAZTELUBERRI','CASTILLONUEVO / GAZTELUBERRI','CASTILLONUEVO/GAZTELUBERRI',
    'AYUNTAMIENTO DE CASTILLONUEVO','AYUNTAMIENTO DE GAZTELUBERRI',
    'AYUNTAMIENTO DE CASTILLONUEVO / GAZTELUBERRI','AYUNTAMIENTO DE CASTILLONUEVO/GAZTELUBERRI',
    'CASTILLONUEVOKO UDALA','GAZTELUBERRIKO UDALA','UDALA DE CASTILLONUEVO','UDALA DE GAZTELUBERRI',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'62eb761b4d6d585ee889910503c05890e77757c566c915ea0b72eed970b411c1');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'4eef735cf4a62b7726399546e33e800a4d5ebbd09f8279179ac8f65489e2bc89');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'616b86e7fcbe7a14b2b9ee27eb317961a0bd59711aad602e26c270f14226e498');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'71c3049ddf112adaad56b0390a75853b823e234618220b08891f5a8d5dc6a162');
});

test('Castillonuevo / Gazteluberri accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCastillonuevoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCastillonuevoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCastillonuevoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCastillonuevoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CASTILLONUEVO',
    'GAZTELUBERRI',
    'CASTILLONUEVO / GAZTELUBERRI',
    'CASTILLONUEVO/GAZTELUBERRI',
    'AYUNTAMIENTO DE CASTILLONUEVO',
    'AYUNTAMIENTO DE GAZTELUBERRI',
    'AYUNTAMIENTO DE CASTILLONUEVO / GAZTELUBERRI',
    'AYUNTAMIENTO DE CASTILLONUEVO/GAZTELUBERRI',
    'CASTILLONUEVOKO UDALA',
    'GAZTELUBERRIKO UDALA',
    'UDALA DE CASTILLONUEVO',
    'UDALA DE GAZTELUBERRI',
    'Castillonuevo / Gazteluberri (Navarra)',
    'Ayuntamiento de Castillonuevo / Gazteluberri',
    'Gazteluberriko Udala',
  ])
    assert.equal(parseCastillonuevoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Castillonuevo',
    'Mancomunidad de Castillonuevo',
    'Castillonuevo del Campo',
    'Ayuntamiento de Castillonuevo de Otro',
    'Castillonuevo / Otro',
    'Ayuntamiento de Gazteluberri de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCastillonuevoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Castillonuevo / Gazteluberri maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCastillonuevoSearch(cardAdmin())[0];
  const call=parseCastillonuevoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'castillonuevo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Castillonuevo / Gazteluberri');
  assert.equal(call.location,'Castillonuevo / Gazteluberri');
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
    [temario,'temario'],
    [bases,'bases'],
    ['https://castillonuevo.sedipualba.es/firma/documento.aspx?csv=ABC','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCastillonuevoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCastillonuevoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Concejo de Castillonuevo',
    'Mancomunidad de Castillonuevo',
    'Ayuntamiento de Castillonuevo de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseCastillonuevoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Castillonuevo / Gazteluberri keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCastillonuevoSearch(cardLegacy())[0];
  const mismatched=parseCastillonuevoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Castillonuevo / Gazteluberri'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri');
  assert.equal(mismatched.organization,'Ayuntamiento de Castillonuevo / Gazteluberri');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCastillonuevoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCastillonuevoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseCastillonuevoSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE CASTILLONUEVO / GAZTELUBERRI (Castillonuevo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseCastillonuevoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseCastillonuevoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Castillonuevo / Gazteluberri',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCastillonuevoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCastillonuevoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Castillonuevo / Gazteluberri rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCastillonuevo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Castillonuevo / Gazteluberri accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CASTILLONUEVO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCastillonuevo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CASTILLONUEVO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [GAZTELUBERRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CASTILLONUEVO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_GAZTELUBERRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CASTILLONUEVO_GAZTELUBERRI_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CASTILLONUEVOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GAZTELUBERRIKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CASTILLONUEVO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_GAZTELUBERRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCastillonuevo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
