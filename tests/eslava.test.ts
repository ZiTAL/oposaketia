import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ESLAVA_IVAP_SEARCH,
  ESLABA_IVAP_SEARCH,
  ESLAVA_ESLABA_IVAP_SEARCH,
  ESLAVA_ESLABA_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESLAVA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESLABA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESLAVA_ESLABA_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ESLAVA_ESLABA_UNSPACED_IVAP_SEARCH,
  ESLABAKO_UDALA_IVAP_SEARCH,
  ESLAVAKO_UDALA_IVAP_SEARCH,
  UDALA_DE_ESLAVA_IVAP_SEARCH,
  UDALA_DE_ESLABA_IVAP_SEARCH,
  ESLAVA_IVAP_SEARCHES,
  parseEslavaSearch,
  parseEslavaDetail,
  dedupeEslavaCalls,
  scrapeEslava,
} from '../scripts/scrapers/eslava';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/servicios-multiples-eslava/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2013/182/Anuncio-6/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/eslava_aux_adm/es_def/adjuntos/Temario_Eslava.pdf';
const municipalBasesHttp='http://eslava.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ESLAVA')=>card(
  callUrl,
  'Empleado/a de servicios múltiples',
  `Empleado/a de servicios múltiples Ofertante: ${offerer} (Eslava - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava',
  '1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava Ofertante: Ayuntamiento de Eslava (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ESLAVA')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Eslava'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Empleado/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Eslava IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ESLAVA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ESLAVA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLAVA,rrhhEndDate/);
  assert.match(ESLABA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLABA,rrhhEndDate/);
  assert.match(ESLAVA_ESLABA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLAVA%20%2F%20ESLABA,rrhhEndDate/);
  assert.match(ESLAVA_ESLABA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLAVA%2FESLABA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESLAVA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESLAVA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESLABA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESLABA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESLAVA_ESLABA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESLAVA%20%2F%20ESLABA,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ESLAVA_ESLABA_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ESLAVA%2FESLABA,rrhhEndDate/);
  assert.match(ESLABAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLABAKO%20UDALA,rrhhEndDate/);
  assert.match(ESLAVAKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ESLAVAKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_ESLAVA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ESLAVA,rrhhEndDate/);
  assert.match(UDALA_DE_ESLABA_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ESLABA,rrhhEndDate/);
  assert.equal(ESLAVA_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('eslava'));
  const source=sources.find(item=>item.id==='eslava');
  assert.equal(source?.url,ESLAVA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      officialHistoricalCalls?:unknown[];
      note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-094');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('eslava'));
  assert.equal(entry?.officialEmploymentUrl,ESLAVA_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-23');
  assert.equal(review?.url,ESLAVA_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,ESLAVA_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['eslava']);
  assert.match(review?.priorReview??'',/2026-12-01T15:00:11Z/);
  assert.match(review?.priorReview??'',/no-municipal-staff-call-verified/);
  assert.match(review?.priorReview??'',/2025\/74\/28/);
  assert.match(review?.priorReview??'',/https:\/\/eslava\.es\//);
  assert.match(review?.note??'',/12 exact sponsor labels/);
  assert.match(review?.note??'',/Mancomunidad de Servicios de la Comarca de Sangüesa/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,ESLAVA_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'ae5a2b61e0147eef3acf76fe2e38cdae37c3e037c2eaf8555c84c16ee970e21d');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.ESLAVA;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'9c43a21e2e8c66696ad9c1656e6f8a6e99f94192b2317d517201fd74b220ebe0');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(review?.ivapSearchVariants?.length,12);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'ESLAVA','ESLABA','ESLAVA / ESLABA','ESLAVA/ESLABA',
    'AYUNTAMIENTO DE ESLAVA','AYUNTAMIENTO DE ESLABA','AYUNTAMIENTO DE ESLAVA / ESLABA','AYUNTAMIENTO DE ESLAVA/ESLABA',
    'ESLABAKO UDALA','ESLAVAKO UDALA','UDALA DE ESLAVA','UDALA DE ESLABA',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'50c8f63bd5550461e2cb89b27aaed37fd9ef77a48ecb4243d830885023eaa805');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'75de8f236698834707acedf6d272d9463b8085a76e4076715f70b62a2dcd9475');
  assert.equal(review?.ivapSearchVariants?.[11]?.activeSearchSha256,'08a7d89e9b87f063a967453a8d7035535a617c4c840dd2c36f0e202d9c7d2a04');
  assert.equal(review?.ivapSearchVariants?.[11]?.allTimeSearchSha256,'85f7f9219442c012b58b433b59c8c9757679f997d3bafb5c5c4f7a2c47afcce9');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  assert.equal(review?.officialHistoricalCalls,undefined);
});

test('Eslava accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseEslavaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseEslavaSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseEslavaSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseEslavaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Empleado/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'ESLAVA',
    'ESLABA',
    'ESLAVA / ESLABA',
    'ESLAVA/ESLABA',
    'AYUNTAMIENTO DE ESLAVA',
    'AYUNTAMIENTO DE ESLABA',
    'AYUNTAMIENTO DE ESLAVA / ESLABA',
    'AYUNTAMIENTO DE ESLAVA/ESLABA',
    'ESLABAKO UDALA',
    'ESLAVAKO UDALA',
    'UDALA DE ESLAVA',
    'UDALA DE ESLABA',
    'Ayuntamiento de Eslava',
    'Ayuntamiento de Eslaba',
    'Ayuntamiento Villa de Eslava',
    'Ayuntamiento de la Villa de Eslava',
    'Eslava (Navarra)',
    'Eslaba (Navarra)',
    'Ayuntamiento de Eslava (Navarra)',
    'Eslabako Udala',
    'Eslavako Udala',
  ])
    assert.equal(parseEslavaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Aibar',
    'Leache',
    'Mancomunidad de Servicios de la Comarca de Sangüesa',
    'Mancomunidad de Servicios Sociales de Base de Eslava',
    'Concejo de Eslava',
    'Eslava del Campo',
    'Ayuntamiento de Eslava de Otro',
    'Eslava / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseEslavaSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Eslava maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseEslavaSearch(cardAdmin())[0];
  const call=parseEslavaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'eslava');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Eslava');
  assert.equal(call.location,'Eslava');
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
    ['https://eslava.es/media/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseEslavaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseEslavaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Eslava','Mancomunidad de Servicios de la Comarca de Sangüesa','Mancomunidad de Servicios Sociales de Base zona Eslava','Ayuntamiento de Eslava de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseEslavaDetail(detailStructured(offerer),listing,now),offerer);
});

test('Eslava keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseEslavaSearch(cardLegacy())[0];
  const mismatched=parseEslavaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Eslava'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava');
  assert.equal(mismatched.organization,'Ayuntamiento de Eslava');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseEslavaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseEslavaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseEslavaSearch(card(
    callUrl,
    'Empleado/a de servicios múltiples',
    'Empleado/a de servicios múltiples Ofertante: AYUNTAMIENTO DE ESLAVA (Eslava - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseEslavaDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseEslavaDetail(legacyDetail({heading:'1 plaza de empleado/a de servicios múltiples en el Ayuntamiento de Eslava',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeEslavaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeEslavaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Eslava rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeEslava(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Eslava accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ESLAVA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeEslava(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ESLAVA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...ESLAVA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeEslava(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Empleado/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
