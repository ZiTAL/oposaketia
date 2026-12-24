import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ITUREN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ITUREN_IVAP_SEARCH,
  ITURENGO_UDALA_IVAP_SEARCH,
  UDALA_DE_ITUREN_IVAP_SEARCH,
  ITUREN_ITUREN_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ITUREN_ITUREN_IVAP_SEARCH,
  ITUREN_IVAP_SEARCHES,
  parseIturenSearch,
  parseIturenDetail,
  dedupeIturenCalls,
  scrapeIturen,
} from '../scripts/scrapers/ituren';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-ituren/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ituren_aux_adm/es_def/adjuntos/Temario_Ituren.pdf';
const municipalBasesHttp='http://sedeelectronica.ituren.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ITUREN')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Ituren - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren Ofertante: Ayuntamiento de Ituren (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ITUREN')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.ituren.eus/lots/2027/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ituren'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Ituren IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ITUREN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ITUREN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITUREN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ITUREN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ITUREN,rrhhEndDate/);
  assert.match(ITURENGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITURENGO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ITUREN_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ITUREN,rrhhEndDate/);
  assert.match(ITUREN_ITUREN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ITUREN%20%2F%20ITUREN,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ITUREN_ITUREN_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ITUREN%20%2F%20ITUREN,rrhhEndDate/);
  assert.equal(ITUREN_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('ituren'));
  const source=sources.find(item=>item.id==='ituren');
  assert.equal(source?.url,ITUREN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Zubieta e Ituren/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de Doneztebe/);
  assert.match(source?.coverage??'',/ITURENGO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;
      bulletinUrl?:string;bulletinSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices?:{year?:number;url:string;sha256?:string;noticeCode?:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-129');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ituren'));
  assert.equal(entry?.officialEmploymentUrl,ITUREN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,ITUREN_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ITUREN_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['ituren']);
  assert.match(review?.priorReview??'',/2026-12-01T04:51:05Z/);
  assert.match(review?.priorReview??'',/official-office-verified-notice-board-disallowed/);
  assert.match(review?.priorReview??'',/\/tablondeanuncios/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ITUREN_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'7c9fcbc82a4ebd72da178b62a691185cb18930cbec7f49e9fe8a9f7f055a7587');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ITUREN;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'1f56f4509a47c1d0c2b616f0131b0d11cffa13e2c1498c8533b88685889662b9');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,6);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ITUREN','AYUNTAMIENTO DE ITUREN','ITURENGO UDALA',
    'UDALA DE ITUREN','ITUREN / ITUREN','AYUNTAMIENTO DE ITUREN / ITUREN',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'41a70aff08fa94fa027713034fcbeae51dafc405b3a2ad7050a2d186b9e302fe');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'a946a59f3af3262686b020484b9bfb4d900c581187da0905a4b962bb6185f8fd');
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchSha256,'1be5a00311122d6aa449490a04b45c837c8b0005d2abe9dfbae77a89ca9808fc');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'831138f98cba82438de9f419fde9de581426521bbe27a6aeaf1be3a6d95b9365');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.ituren.eus/');
  assert.equal(review?.electronicOfficeOutcome,'homepage-http-200-dynamic-tokens-notice-board-disallowed');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://sedeelectronica.ituren.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(review?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/54/48');
  assert.equal(review?.bulletinSha256,'5dc80e90005f452187425c747bd542114426e729ba85579c8f12b6c1f4c14da2');
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,9);
  assert.equal(bonSearch?.municipalTitleResults,4);
  assert.equal(bonSearch?.organoSearchSha256,'c6cc31b8219dd1da7b1e70fa37e5e9e304c20c6b1dceb33116e27bebec688297');
  assert.equal(bonSearch?.titleSearchSha256,'2f1a98730ba2d1883295c3cd483024f754ab9cfb11f6349004cf17cbcee0519a');
  assert.equal(bonSearch?.municipalOrganoNotices?.length,9);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L2310481','L2216231','L2207370','L0911853','L0802455','L0504614','L0501504','L0500147','L0407086',
  ]);
  assert.equal(bonSearch?.municipalOrganoNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/247/99');
  assert.equal(bonSearch?.municipalOrganoNotices?.[1]?.sha256,'48c429880d21bd616358958d8cb8d20922c0990af33fdc78b2437e57b20f3c75');
  assert.match(bonSearch?.municipalOrganoNotices?.[1]?.note??'',/separate|joint-body/);
  assert.equal(bonSearch?.municipalTitleNotices?.length,4);
  assert.deepEqual(bonSearch?.municipalTitleNotices?.map(row=>row.noticeCode),['L2216231','L0501504','L0415121','L0500147']);
  assert.equal(bonSearch?.municipalTitleNotices?.[2]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/135/39');
  assert.match(bonSearch?.municipalTitleNotices?.[2]?.note??'',/ZUBIETA/);
  assert.match(bonSearch?.note??'',/separate joint/);
});

test('Ituren accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIturenSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIturenSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIturenSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIturenSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ITUREN',
    'AYUNTAMIENTO DE ITUREN',
    'ITURENGO UDALA',
    'UDALA DE ITUREN',
    'ITUREN / ITUREN',
    'AYUNTAMIENTO DE ITUREN / ITUREN',
    'Ayuntamiento de Ituren',
    'Ituren (Navarra)',
    'Ayuntamiento de Ituren (Navarra)',
    'Iturengo Udala',
  ])
    assert.equal(parseIturenSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Doneztebe',
    'Zubieta',
    'Elgorriaga',
    'Agrupación de Ayuntamientos de Zubieta e Ituren',
    'Agrupación de Servicios Administrativos de Doneztebe/Santesteban, Elgorriaga, Ituren y Zubieta',
    'Ayuntamiento de Zubieta e Ituren',
    'Ayuntamiento de Zubieta',
    'Ayuntamiento de Doneztebe',
    'Ayuntamiento de Elgorriaga',
    'Mancomunidad de Servicios Sociales de Base de Ituren',
    'Doneztebe / Ituren',
    'Ituren / Zubieta',
    'Concejo de Ituren',
    'Ituren del Campo',
    'Ayuntamiento de Ituren de Otro',
    'Ituren / Otro',
  ])
    assert.throws(()=>parseIturenSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Ituren maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIturenSearch(cardAdmin())[0];
  const call=parseIturenDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ituren');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ituren');
  assert.equal(call.location,'Ituren');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/','bases'],
    ['https://sedeelectronica.ituren.eus/media/2027/01/bases.pdf','bases'],
    ['https://www.ituren.eus/lots/2027/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIturenDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIturenDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Ituren','Mancomunidad de Servicios Sociales de Base de Ituren','Agrupación de Ayuntamientos de Zubieta e Ituren','Agrupación de Servicios Administrativos de Doneztebe/Santesteban, Elgorriaga, Ituren y Zubieta','Ayuntamiento de Zubieta e Ituren','Ayuntamiento de Zubieta','Ayuntamiento de Doneztebe','Ayuntamiento de Elgorriaga','Doneztebe / Ituren','Ituren / Doneztebe','Ayuntamiento de Ituren de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseIturenDetail(detailStructured(offerer),listing,now),offerer);
});

test('Ituren keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIturenSearch(cardLegacy())[0];
  const mismatched=parseIturenDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ituren'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren');
  assert.equal(mismatched.organization,'Ayuntamiento de Ituren');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIturenDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIturenDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIturenSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ITUREN (Ituren - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIturenDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIturenDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Ituren',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIturenCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIturenCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ituren rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIturen(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Ituren accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ITUREN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIturen(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ITUREN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_ITUREN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ITURENGO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ITUREN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ITUREN_ITUREN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ITUREN_ITUREN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIturen(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
