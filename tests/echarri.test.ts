import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ECHARRI_IVAP_SEARCH,
  ETXARRI_IVAP_SEARCH,
  ECHARRI_ETXARRI_IVAP_SEARCH,
  ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ECHARRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ETXARRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ECHARRI_ETXARRI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,
  ECHARRIKO_UDALA_IVAP_SEARCH,
  ETXARRIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ECHARRI_IVAP_SEARCH,
  UDALA_DE_ETXARRI_IVAP_SEARCH,
  ECHARRI_IVAP_SEARCHES,
  parseEcharriSearch,
  parseEcharriDetail,
  dedupeEcharriCalls,
  scrapeEcharri,
} from '../scripts/scrapers/echarri';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-echarri/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/echarri_aux_adm/es_def/adjuntos/Temario_Echarri.pdf';
const municipalBasesHttp='http://www.echarri.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ECHARRI / ETXARRI')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Echarri - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri Ofertante: Ayuntamiento de Echarri / Etxarri (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ECHARRI / ETXARRI')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Echarri / Etxarri'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Echarri / Etxarri IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ECHARRI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ECHARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.ECHARRI,rrhhEndDate/);
  assert.match(ETXARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETXARRI,rrhhEndDate/);
  assert.match(ECHARRI_ETXARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.ECHARRI%20%2F%20ETXARRI,rrhhEndDate/);
  assert.match(ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ECHARRI%2FETXARRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ECHARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ECHARRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ETXARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ETXARRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ECHARRI_ETXARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ECHARRI%20%2F%20ETXARRI,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ECHARRI%2FETXARRI,rrhhEndDate/);
  assert.match(ECHARRIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ECHARRIKO%20UDALA,rrhhEndDate/);
  assert.match(ETXARRIKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ETXARRIKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ECHARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ECHARRI,rrhhEndDate/);
  assert.match(UDALA_DE_ETXARRI_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ETXARRI,rrhhEndDate/);
  assert.equal(ECHARRI_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('echarri'));
  const source=sources.find(item=>item.id==='echarri');
  assert.equal(source?.url,ECHARRI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Etxarri Aranatz/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapRobotsSha256?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:{year:number;title:string;detailSha256:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;startDate?:string;endDate?:string;note?:string}[];
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;municipalPostsSha256?:string;
      municipalPostsRecordCount?:number;municipalLatestPostDate?:string;municipalPagesSha256?:string;
      municipalPagesRecordCount?:number;municipalConvocatoriasSha256?:string;
      municipalStabilizationPageSha256?:string;municipalEmploymentSearchSha256?:string;
      municipalEmploymentSearchRecordCount?:number;municipalPagesEmploymentSearchSha256?:string;
      municipalMediaEmploymentSearchSha256?:string;municipalMediaEmploymentSearchRecordCount?:number;
      municipalSharedStaffPostUrl?:string;electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-083');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('echarri'));
  assert.equal(entry?.officialEmploymentUrl,ECHARRI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['echarri']);
  assert.match(review?.priorReview??'',/2026-11-30T17:57:00Z/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ECHARRI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'f8937fc8112e12f0e586fd8a9f167e61c1241331c0e8aeea2d4a2988f001cb57');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ECHARRI;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'6b3dab5b081d8c8fdbc5ef4b93a2dadceeef505d2ef714aa69007d1709240e59');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,8);
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ECHARRI','ETXARRI','ECHARRI / ETXARRI','ECHARRI/ETXARRI',
    'AYUNTAMIENTO DE ECHARRI','AYUNTAMIENTO DE ETXARRI',
    'AYUNTAMIENTO DE ECHARRI / ETXARRI','AYUNTAMIENTO DE ECHARRI/ETXARRI',
    'ECHARRIKO UDALA','ETXARRIKO UDALA','UDALA DE ECHARRI','UDALA DE ETXARRI',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'36fdf393ed6cc544cd4f409116b5ee2ea063b2a7f94cb58990c3c1bc68ff950b');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'2cfe3fbf0201c9f8a8623ff7675cff197c3a68dde05035888f86bb5e12166a21');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'0554e0855111ed9f1a45394160b1dde5cddbfec48aa6b3b1d02362ec85154cfd');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'cec9b32971f82aebcda002f18939140150044fc52f907b178923074cf3aed575');

  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2015);
  assert.equal(historical[0]?.title,'Vacante de Juez de Paz en Echarri.');
  assert.equal(historical[0]?.detailSha256,'493b7996ee47ecd75ded515951612af238f60cd77b8433e4cc18a0ef77f2ec28');
  assert.equal(historical[0]?.dataSha256,'fb4bacfeb241e399b5d471b0265b99e2ff09b41e18fdbf6b6b9adbd583e1cffe');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/20/79');
  assert.equal(historical[0]?.bulletinSha256,'55bc400d0fc1b50da4276b618e026fd40d8827b66e27e61a05cefecbb297d7ba');
  assert.equal(historical[0]?.startDate,'2015-01-31');
  assert.equal(historical[0]?.endDate,'2015-02-18');

  assert.equal(review?.municipalHomepageSha256,'087f329e3288bf28503576b25fa79d10d0f656a1dcb13408fae910c483aca4a4');
  assert.equal(review?.municipalRobotsSha256,'a24459a2ad3c4ff51508aca09b19d1766e544147cbcc79fc88f14844b0a302ea');
  assert.equal(review?.municipalPostsSha256,'3744e84b77e0e9031519bcb30a72f8eba9e2cd205e7f57a062d5020190520e3c');
  assert.equal(review?.municipalPostsRecordCount,52);
  assert.equal(review?.municipalLatestPostDate,'2026-11-24');
  assert.equal(review?.municipalPagesSha256,'108cba99db135a589654129c92b75105c378983911311977961d8ac1e650c8df');
  assert.equal(review?.municipalPagesRecordCount,44);
  assert.equal(review?.municipalConvocatoriasSha256,'34c9bfb4974dd2d92eceb8c5729d9564412a355e57cc0a9fbd4dc65704896861');
  assert.equal(review?.municipalStabilizationPageSha256,'53585ba3f5a2796894ca0dd912d96e166bb4f66e35f7169b3bf85e0152316d45');
  assert.equal(review?.municipalEmploymentSearchSha256,'ecfd34e01b7518316a2c4c519ada4036991e0e44ce8ec6a07b4b56e7fc3891be');
  assert.equal(review?.municipalEmploymentSearchRecordCount,1);
  assert.equal(review?.municipalPagesEmploymentSearchSha256,'0a48da464d940c32236c181e460f3e74f40cca6aeb983166eac9950e78f2882a');
  assert.equal(review?.municipalMediaEmploymentSearchSha256,'4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945');
  assert.equal(review?.municipalMediaEmploymentSearchRecordCount,0);
  assert.match(review?.municipalSharedStaffPostUrl??'',/ayto-etxauri/);
  assert.equal(review?.electronicOfficeSha256,'ae76b4d343d8db016eff22ddbbf8bb90ff690ecb95107a7eeb8072fc28167d51');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Echarri / Etxarri accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEcharriSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEcharriSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEcharriSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEcharriSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ECHARRI',
    'ETXARRI',
    'ECHARRI / ETXARRI',
    'ECHARRI/ETXARRI',
    'AYUNTAMIENTO DE ECHARRI',
    'AYUNTAMIENTO DE ETXARRI',
    'AYUNTAMIENTO DE ECHARRI / ETXARRI',
    'AYUNTAMIENTO DE ECHARRI/ETXARRI',
    'ECHARRIKO UDALA',
    'ETXARRIKO UDALA',
    'UDALA DE ECHARRI',
    'UDALA DE ETXARRI',
    'Echarri / Etxarri (Navarra)',
    'Ayuntamiento de Echarri / Etxarri',
    'Etxarriko Udala',
  ])
    assert.equal(parseEcharriSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Ayuntamiento de Etxarri Aranatz',
    'AYUNTAMIENTO DE ETXARRI ARANATZ',
    'Ayuntamiento de Etxarri-Aranatz',
    'Etxarri Aranaz',
    'Ayuntamiento de Etxarri Aranaz',
    'Ayuntamiento de Etxauri',
    'Concejo de Echarri',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Etxarri Aranatz',
    'Mancomunidad de Echarri',
    'Echarri del Campo',
    'Ayuntamiento de Echarri de Otro',
    'Echarri / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEcharriSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Echarri / Etxarri maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEcharriSearch(cardAdmin())[0];
  const call=parseEcharriDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'echarri');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Echarri / Etxarri');
  assert.equal(call.location,'Echarri / Etxarri');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://www.echarri.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEcharriDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEcharriDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Ayuntamiento de Etxarri Aranatz',
    'Ayuntamiento de Etxauri',
    'Concejo de Echarri',
    'Mancomunidad de Servicios Sociales de Base de la Zona de Etxarri Aranatz',
    'Ayuntamiento de Echarri de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEcharriDetail(detailStructured(offerer),listing,now),offerer);
});

test('Echarri / Etxarri keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEcharriSearch(cardLegacy())[0];
  const mismatched=parseEcharriDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Echarri / Etxarri'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri');
  assert.equal(mismatched.organization,'Ayuntamiento de Echarri / Etxarri');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEcharriDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEcharriDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEcharriSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE ECHARRI / ETXARRI (Echarri - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEcharriDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEcharriDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Echarri / Etxarri',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEcharriCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEcharriCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Echarri / Etxarri rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEcharri(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Echarri / Etxarri accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ECHARRI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEcharri(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ECHARRI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ETXARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ECHARRI_ETXARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ECHARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ETXARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ECHARRI_ETXARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ECHARRI_ETXARRI_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ECHARRIKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ETXARRIKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ECHARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ETXARRI_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEcharri(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
