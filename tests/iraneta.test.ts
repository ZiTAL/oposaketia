import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  IRANETA_IVAP_SEARCH,
  IRANETA_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IRANETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IRANETA_UNACCENTED_IVAP_SEARCH,
  IRANETA_IRANETA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_IRANETA_IRANETA_IVAP_SEARCH,
  IRANETAKO_UDALA_IVAP_SEARCH,
  IRANETAKO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_IRANETA_IVAP_SEARCH,
  UDALA_DE_IRANETA_UNACCENTED_IVAP_SEARCH,
  IRANETA_IVAP_SEARCHES,
  parseIranetaSearch,
  parseIranetaDetail,
  dedupeIranetaCalls,
  scrapeIraneta,
} from '../scripts/scrapers/iraneta';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-24T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-iraneta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/145/Anuncio-57/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/iraneta_aux_adm/es_def/adjuntos/Temario_Iraneta.pdf';
const municipalBasesHttp='http://iraneta.egoitzaelektronikoa.eus/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE IRANETA')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Irañeta - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta Ofertante: Ayuntamiento de Irañeta (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE IRANETA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','D')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Ninguno.')+
  field('Otros requisitos','Permiso de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Irañeta'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Irañeta IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(IRANETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IRANETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IRA%C3%91ETA,rrhhEndDate/);
  assert.match(IRANETA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.IRANETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IRANETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IRA%C3%91ETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IRANETA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IRANETA,rrhhEndDate/);
  assert.match(IRANETA_IRANETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IRA%C3%91ETA%20%2F%20IRA%C3%91ETA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_IRANETA_IRANETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20IRA%C3%91ETA%20%2F%20IRA%C3%91ETA,rrhhEndDate/);
  assert.match(IRANETAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.IRA%C3%91ETAKO%20UDALA,rrhhEndDate/);
  assert.match(IRANETAKO_UDALA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.IRANETAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_IRANETA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IRA%C3%91ETA,rrhhEndDate/);
  assert.match(UDALA_DE_IRANETA_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20IRANETA,rrhhEndDate/);
  assert.equal(IRANETA_IVAP_SEARCHES.length,10);
  assert.ok(recurringSourceIds.includes('iraneta'));
  const source=sources.find(item=>item.id==='iraneta');
  assert.equal(source?.url,IRANETA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Uharte Arakil, Irañeta y Arruazu/);
  assert.match(source?.coverage??'',/Sakana Mankomunitatea/);
  assert.match(source?.coverage??'',/IRAÑETAKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      registrationCsvUrl?:string;registrationCsvSha256?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeInfoUrl?:string;electronicOfficeInfoSha256?:string;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];municipalTitleNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];note:string};
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-127');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('iraneta'));
  assert.equal(entry?.officialEmploymentUrl,IRANETA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-24');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-24');
  assert.equal(review?.url,IRANETA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,IRANETA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['iraneta']);
  assert.match(review?.priorReview??'',/2026-12-01T04:06:18Z/);
  assert.match(review?.priorReview??'',/official-seat-inaccessible-directory-website-belongs-to-neighbouring-council/);
  assert.match(review?.priorReview??'',/uhartearakil\.com/);
  assert.match(review?.note??'',/ten exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Ayuntamientos de Uharte Arakil, Irañeta y Arruazu/);
  assert.match(review?.note??'',/L0709069/);
  assert.match(review?.note??'',/L0411458/);
  assert.match(review?.note??'',/info\.0/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,IRANETA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'6ea9a2d426f231572ba6a79b62e13c3a2f43758b60730a5934bd5878401d9ca0');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.IRA%C3%91ETA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'86f0de3dbe4361c6b5abba605c954b134b23edcb931be53c11add3293a2ce6b7');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,10);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'IRAÑETA','IRANETA','AYUNTAMIENTO DE IRAÑETA','AYUNTAMIENTO DE IRANETA','IRAÑETA / IRAÑETA',
    'AYUNTAMIENTO DE IRAÑETA / IRAÑETA','IRAÑETAKO UDALA','IRANETAKO UDALA','UDALA DE IRAÑETA','UDALA DE IRANETA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchSha256,'7a05305e20a69baae9fc5dc0910355b7dacf84b9250e53b84fe39e0c0860a002');
  assert.equal(review?.ivapSearchVariants?.[5]?.allTimeSearchSha256,'6365998752a9d0be58b68566875007ca7e130a6f74c4919ef47ea9f70438fd20');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  const bonSearch=review?.bonSearch;
  assert.equal(bonSearch?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bonSearch?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bonSearch?.municipalOrganoResults,9);
  assert.equal(bonSearch?.municipalTitleResults,4);
  assert.equal(bonSearch?.municipalOrganoNotices?.length,9);
  assert.deepEqual(bonSearch?.municipalOrganoNotices?.map(row=>row.noticeCode),[
    'L0819864','L0719713','L0712091','L0709069','L0707502','L0704096','L0601288','L0504866','L0408959',
  ]);
  assert.equal(bonSearch?.municipalOrganoNotices?.[3]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2007/79/53');
  assert.equal(bonSearch?.municipalOrganoNotices?.[3]?.sha256,'f97d7f03f6b203f7f97bc9ef946a49f47a12bfefc8512794be9cb7718e083578');
  assert.match(bonSearch?.municipalOrganoNotices?.[3]?.note??'',/Oficial Administrativo/);
  assert.equal(bonSearch?.municipalTitleNotices?.length,4);
  assert.deepEqual(bonSearch?.municipalTitleNotices?.map(row=>row.noticeCode),['L0709069','L0417240','L0414738','L0411458']);
  assert.equal(bonSearch?.municipalTitleNotices?.[3]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2004/96/31');
  assert.match(bonSearch?.municipalTitleNotices?.[3]?.note??'',/Auxiliar Administrativo/);
  assert.match(bonSearch?.note??'',/separate Agrupación/);
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.electronicOfficeUrl,'https://iraneta.egoitzaelektronikoa.eus/');
  assert.equal(review?.electronicOfficeOutcome,'info0-http-200-no-board-items-board-disallowed-by-robots');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://iraneta.egoitzaelektronikoa.eus/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(review?.electronicOfficeInfoUrl,'https://iraneta.egoitzaelektronikoa.eus/info.0');
  assert.equal(review?.electronicOfficeInfoSha256,'ad1a0886bb244b23ba90f2eacdf5e289148246069debeaaf006cd26130a7d7ee');
});

test('Irañeta accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseIranetaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIranetaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseIranetaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseIranetaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'IRAÑETA',
    'IRANETA',
    'AYUNTAMIENTO DE IRAÑETA',
    'AYUNTAMIENTO DE IRANETA',
    'IRAÑETA / IRAÑETA',
    'AYUNTAMIENTO DE IRAÑETA / IRAÑETA',
    'IRAÑETAKO UDALA',
    'IRANETAKO UDALA',
    'UDALA DE IRAÑETA',
    'UDALA DE IRANETA',
    'Ayuntamiento de Irañeta',
    'Irañeta (Navarra)',
    'Ayuntamiento de Irañeta (Navarra)',
    'Iranetako Udala',
  ])
    assert.equal(parseIranetaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Concejo de Irañeta',
    'Agrupación de Ayuntamientos de Uharte Arakil, Irañeta y Arruazu',
    'Agrupación de Ayuntamientos de Arruazu, Irañeta y Uharte Arakil',
    'Ayuntamiento de Uharte Arakil',
    'Uharte Arakil',
    'Ayuntamiento de Arruazu',
    'Arruazu',
    'Sakana Mankomunitatea',
    'Mancomunidad de Servicios Sociales',
    'Mancomunidad de Servicios Sociales de Base',
    'Ayuntamiento de Irañeta de Otro',
    'Irañeta del Campo',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseIranetaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Irañeta maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseIranetaSearch(cardAdmin())[0];
  const call=parseIranetaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'iraneta');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Irañeta');
  assert.equal(call.location,'Irañeta');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Permiso de conducir clase B/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/145/Anuncio-57/','bases'],
    ['https://iraneta.egoitzaelektronikoa.eus/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseIranetaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIranetaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Irañeta','Agrupación de Ayuntamientos de Uharte Arakil, Irañeta y Arruazu','Agrupación de Ayuntamientos de Arruazu, Irañeta y Uharte Arakil','Ayuntamiento de Uharte Arakil','Ayuntamiento de Arruazu','Sakana Mankomunitatea','Ayuntamiento de Irañeta de Otro','Ayuntamiento de Otro','Mancomunidad de Servicios Sociales'])
    assert.throws(()=>parseIranetaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Irañeta keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseIranetaSearch(cardLegacy())[0];
  const mismatched=parseIranetaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Irañeta'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta');
  assert.equal(mismatched.organization,'Ayuntamiento de Irañeta');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseIranetaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseIranetaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseIranetaSearch(card(
    callUrl,
    'Auxiliar administrativo/a',
    'Auxiliar administrativo/a Ofertante: AYUNTAMIENTO DE IRAÑETA (Irañeta - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseIranetaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseIranetaDetail(legacyDetail({heading:'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Irañeta',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeIranetaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeIranetaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Irañeta rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeIraneta(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Irañeta accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(IRANETA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeIraneta(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [IRANETA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...IRANETA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as const),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeIraneta(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
