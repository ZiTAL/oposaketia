import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  GARDE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARDE_IVAP_SEARCH,
  GARDEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_GARDE_IVAP_SEARCH,
  GARDE_GARDE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_GARDE_GARDE_IVAP_SEARCH,
  GARDE_IVAP_SEARCHES,
  parseGardeSearch,
  parseGardeDetail,
  dedupeGardeCalls,
  scrapeGarde,
} from '../scripts/scrapers/garde';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-garde/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/garde_aux_adm/es_def/adjuntos/Temario_Garde.pdf';
const municipalBasesHttp='http://www.ayuntamientodegarde.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE GARDE')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Garde - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde Ofertante: Ayuntamiento de Garde (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE GARDE')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Empleado/a de servicios múltiples')+
  field('Puesto','Empleado/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Garde'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Garde IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(GARDE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GARDE_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARDE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARDE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARDE,rrhhEndDate/);
  assert.match(GARDEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARDEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_GARDE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20GARDE,rrhhEndDate/);
  assert.match(GARDE_GARDE_IVAP_SEARCH,/rrhhSponsor\.EQ\.GARDE%20%2F%20GARDE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_GARDE_GARDE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20GARDE%20%2F%20GARDE,rrhhEndDate/);
  assert.equal(GARDE_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('garde'));
  const source=sources.find(item=>item.id==='garde');
  assert.equal(source?.url,GARDE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Junta General del Valle de Roncal/i);
  assert.match(source?.coverage??'',/Esca-Salazar/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      municipalHomepageUrl?:string;municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalSitemapUrl?:string;municipalSitemapSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPagesCount?:number;
      portalEmploymentUrl?:string;portalEmploymentSha256?:string;portalOffersUrl?:string;portalOffersSha256?:string;
      portalRobotsUrl?:string;portalRobotsSha256?:string;portalOffersActiveCount?:number;portalEmploymentOutcome?:string;
      directoryUrl?:string;electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-113');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('garde'));
  assert.equal(entry?.officialEmploymentUrl,GARDE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,GARDE_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,GARDE_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['garde']);
  assert.match(review?.priorReview??'',/2026-12-20T23:18:32Z/);
  assert.match(review?.priorReview??'',/historical-municipal-listing-without-official-documents/);
  assert.match(review?.priorReview??'',/https:\/\/ayuntamientodegarde\.es\//);
  assert.match(review?.priorReview??'',/https:\/\/empleo\.gupirinioa\.eus\/es\/ofertas-de-empleo\/view\/397/);
  assert.match(review?.note??'',/six exact sponsor labels/);
  assert.match(review?.note??'',/Junta General del Valle de Roncal/);
  assert.match(review?.note??'',/Mancomunidad de Residuos Sólidos Esca-Salazar/);
  assert.match(review?.note??'',/Portal de Empleo del Pirineo/);
  assert.match(review?.note??'',/2026-05-20/);
  assert.match(review?.note??'',/no official selection document/);
  assert.match(review?.note??'',/no row mentioning Garde/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,GARDE_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'71634e5576ce787d182176eaecc68c567b032029503c26d226b6ac53165a11c1');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.GARDE;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'5829a283be8e195d37fad23b7aa66d122f8c1928651ed452a3597ed03a97cebf');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'GARDE','AYUNTAMIENTO DE GARDE','GARDEKO UDALA',
    'UDALA DE GARDE','GARDE / GARDE','AYUNTAMIENTO DE GARDE / GARDE',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'6a6e143c52b4d44f06a24395e64e73e6dba2f02d29fc561f926c2b273dcde90f');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'d182f39025446d33eeb27bc82c21cc7eddafddc769c59decbfed44062ebf2632');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'59b225ea92baaf3d1208970a49cf63ccac0a3f6182a8715e7bc02f2222c7bfce');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'559e8b505aebda092a67c54e517867f3128c4839da658e6d8a922a3a0c96baa9');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.municipalHomepageUrl,'https://ayuntamientodegarde.es/');
  assert.equal(review?.municipalRobotsUrl,'https://ayuntamientodegarde.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'143980033976b9db67849dd0b32e7a6e7eec412a130c140da2ca708a3dc6bed7');
  assert.equal(review?.municipalSitemapUrl,'https://ayuntamientodegarde.es/page-sitemap.xml');
  assert.equal(review?.municipalSitemapSha256,'c5b1543092dc6596cec618b3ba71f8b5b5b2d6d225056bc2479c05e28763d3ae');
  assert.equal(review?.municipalPostsApiUrl,'https://ayuntamientodegarde.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(review?.municipalPagesApiUrl,'https://ayuntamientodegarde.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'2c666704c4d3ebe17a69c8e288e15140873a7f3fbf311d150f9b54916156bf3a');
  assert.equal(review?.municipalPagesCount,48);
  assert.equal(review?.portalEmploymentUrl,'https://empleo.gupirinioa.eus/es/ofertas-de-empleo/view/397');
  assert.equal(review?.portalEmploymentSha256,'6207ecc83b0608e9e2e4a84d98140323a9b37dbf876ca35a21ee8cc2a5eab337');
  assert.equal(review?.portalOffersUrl,'https://empleo.gupirinioa.eus/es/ofertas-de-empleo');
  assert.equal(review?.portalOffersSha256,'1e54c537a31e1614feecba5a85d526c70f64aa2491de6d5c7ae584c6f7335981');
  assert.equal(review?.portalRobotsUrl,'https://empleo.gupirinioa.eus/robots.txt');
  assert.equal(review?.portalRobotsSha256,'8301d06911b76c4c39590457dc55e4714c698b06f31ddf33006e3945b83ec45f');
  assert.equal(review?.portalOffersActiveCount,6);
  assert.equal(review?.portalEmploymentOutcome,'historical-listing-without-official-selection-document');
  assert.equal(review?.directoryUrl,'https://www.navarra.es/es/buscador-de-entidades-locales/-/detalle/2144');
  assert.equal(review?.electronicOfficeUrl,'https://garde.sedelectronica.es/');
  assert.equal(review?.electronicOfficeOutcome,'redirect-loop');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://garde.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a5c5a9a94fdd6879a');
});

test('Garde accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseGardeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGardeSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseGardeSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseGardeSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'GARDE',
    'AYUNTAMIENTO DE GARDE',
    'GARDEKO UDALA',
    'UDALA DE GARDE',
    'GARDE / GARDE',
    'AYUNTAMIENTO DE GARDE / GARDE',
    'Ayuntamiento de Garde',
    'Garde (Navarra)',
    'Ayuntamiento de Garde (Navarra)',
    'Gardeko Udala',
  ])
    assert.equal(parseGardeSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Burgui / Burgi',
    'Vidángoz / Bidankoze',
    'Isaba',
    'Roncal / Erronkari',
    'Junta General del Valle de Roncal',
    'Mancomunidad de Residuos Sólidos Esca-Salazar',
    'Concejo de Garde',
    'Garde del Campo',
    'Ayuntamiento de Garde de Otro',
    'Garde / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseGardeSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Garde maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseGardeSearch(cardAdmin())[0];
  const call=parseGardeDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'garde');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Garde');
  assert.equal(call.location,'Garde');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Empleado/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/192/Anuncio-65/','bases'],
    ['https://www.ayuntamientodegarde.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseGardeDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGardeDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Garde','Mancomunidad de Residuos Sólidos Esca-Salazar','Junta General del Valle de Roncal','Ayuntamiento de Burgui','Ayuntamiento de Garde de Otro','Ayuntamiento de Otro','Isaba'])
    assert.throws(()=>parseGardeDetail(detailStructured(offerer),listing,now),offerer);
});

test('Garde keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseGardeSearch(cardLegacy())[0];
  const mismatched=parseGardeDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Garde'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde');
  assert.equal(mismatched.organization,'Ayuntamiento de Garde');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseGardeDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseGardeDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseGardeSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE GARDE (Garde - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseGardeDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseGardeDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Garde',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeGardeCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeGardeCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Garde rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeGarde(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Garde accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(GARDE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeGarde(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [GARDE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_GARDE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARDEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_GARDE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [GARDE_GARDE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_GARDE_GARDE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeGarde(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
