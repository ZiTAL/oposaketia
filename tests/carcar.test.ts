import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CARCAR_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CARCAR_IVAP_SEARCH,
  CARCAR_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CARCAR_UNACCENTED_IVAP_SEARCH,
  CARCAR_IVAP_SEARCHES,
  parseCarcarSearch,
  parseCarcarDetail,
  scrapeCarcar,
} from '../scripts/scrapers/carcar';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.gazteaukera.euskadi.eus/webgaz00-tramite3/es/contenidos/empleo_publico/empleo_publico_1763622799992/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2025/233/16';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/carcar_aux_adm/es_def/adjuntos/Temario_Carcar.pdf';
const municipalBasesHttp='http://www.carcar.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CÁRCAR')=>card(
  callUrl,
  'Oficial administrativo/a',
  `Oficial administrativo/a Ofertante: ${offerer} (Cárcar - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="bloqueInfo"><div class="cabecera">${label}:</div><div class="info">${value}</div></div>`;

const detailLegacy=(options:{heading:string;convoca?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  field('Convoca',options.convoca??'Ayuntamiento de Cárcar')+
  field('Requisitos',options.requisitos??'Bachiller o equivalente.')+
  field('Contenido',options.contenido??'Convocatoria para la provisión mediante concurso-oposición de una plaza de oficial administrativo destinada al Área de Hacienda-Contabilidad.')+
  field('Plazo',options.plazo??'10/12/2025')+
  (options.links??`<a href="${bases}">Convocatoria</a>`) +
  '</div>';

test('Cárcar IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CARCAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CARCAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.C%C3%81RCAR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CARCAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20C%C3%81RCAR,rrhhEndDate/);
  assert.match(CARCAR_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.CARCAR,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CARCAR_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CARCAR,rrhhEndDate/);
  assert.equal(CARCAR_IVAP_SEARCHES.length,4);
  assert.ok(recurringSourceIds.includes('carcar'));
  const source=sources.find(item=>item.id==='carcar');
  assert.equal(source?.url,CARCAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de San Adri/i);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      reviewedAt?:string;outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeOutcome:string;allTimeSearchSha256:string;allTimeOutcome:string}[];
      ivapRobotsSha256?:string;officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;
      officialHistoricalCalls?:{year:number;title:string;detailUrl:string;detailSha256:string;bulletinUrl:string;bulletinSha256:string;startDate:string;endDate:string}[];
      municipalNoticeUrl?:string;municipalDocumentUrl?:string;municipalHomepageUrl?:string;municipalHomepageSha256?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalNoticeSha256?:string;municipalDocumentSha256?:string;
      entityRecordSha256?:string;municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-066');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('carcar'));
  assert.equal(entry?.officialEmploymentUrl,CARCAR_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['carcar']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-20T17:50:04Z/);
  assert.equal(entry?.employmentPageReview?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'0e52c029a17e5459db1325d2960fe5f23123d2a534dace783478929c68089e24');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'d018419fe20dd19a20c6c2009ca9ca37b19994efdd595eaffee36b0db4a1fea2');
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  const variants=entry?.employmentPageReview?.ivapSearchVariants??[];
  assert.deepEqual(variants.map(row=>row.label),[
    'CÁRCAR','AYUNTAMIENTO DE CÁRCAR','CARCAR','AYUNTAMIENTO DE CARCAR',
  ]);
  assert.equal(variants.length,4);
  for(const row of variants){
    assert.equal(row.activeOutcome,'service-unavailable-generic');
    assert.equal(row.allTimeOutcome,'service-unavailable-generic');
  }
  assert.equal(variants[0]?.activeSearchSha256,'0e52c029a17e5459db1325d2960fe5f23123d2a534dace783478929c68089e24');
  assert.equal(variants[0]?.allTimeSearchSha256,'d018419fe20dd19a20c6c2009ca9ca37b19994efdd595eaffee36b0db4a1fea2');
  assert.equal(variants[1]?.activeSearchSha256,'011787f06b0f42e6da2fa24c3481bf6203b2bbef50e7984a9c28b1608b2d636b');
  assert.equal(variants[2]?.allTimeSearchSha256,'07980b3abf45e1ad34d280b6cd0aa77c221a1fe46dd380187eab88423fb79671');
  assert.equal(variants[3]?.activeSearchSha256,'9677c3dac55381f89753f14c1ebf699a5b30d23fdc3db071cef63b634a2a17f0');
  assert.equal(variants[3]?.allTimeSearchSha256,'f370db1848ad4015f85f82d4230d688b403ad21d127225fef8c7a92123260c0b');

  const historical=entry?.employmentPageReview?.officialHistoricalCalls??[];
  assert.deepEqual(historical.map(row=>[row.year,row.startDate,row.endDate]),[
    [2017,'2017-01-13','2017-02-01'],
    [2023,'2023-06-15','2023-07-10'],
    [2025,'2025-11-20','2025-12-10'],
    [2025,'2025-11-20','2025-12-10'],
  ]);
  assert.equal(historical[0]?.detailSha256,'89fedf4513506db738935a26eeb27f3131347c765efe2aed408cdff066958025');
  assert.equal(historical[1]?.detailSha256,'8a7f1168348626ba815072fe6e7e8b01338c40619f1fc8c20b32daf8f2f22f12');
  assert.equal(historical[2]?.detailSha256,'6b7095443e6782d1cc519d3c7aabb04e216670a5a2fce71c4926097691036101');
  assert.equal(historical[3]?.detailSha256,'29999fa2cd97d5fcdbe264cef74bf178e31707d4ce6af9ee79793066f46ce347');
  assert.match(historical[2]?.bulletinUrl??'',/2025\/233\/16/);
  assert.match(historical[3]?.bulletinUrl??'',/2025\/233\/17/);

  assert.equal(entry?.employmentPageReview?.municipalHomepageUrl,'https://www.carcar.es/');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'5e9fd95b03f5612ce8dbde02382253100c1ea4fbcc6ae264fc4f1363ce29f937');
  assert.equal(entry?.employmentPageReview?.municipalRobotsUrl,'https://www.carcar.es/robots.txt');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'908f70585f9bc85ba0cee81341401b10df7de1e909ea681e93751941422d1673');
  assert.equal(entry?.employmentPageReview?.municipalNoticeUrl,'https://www.carcar.es/noticias/convocatoria-seleccion-personal/');
  assert.equal(entry?.employmentPageReview?.municipalNoticeSha256,'68269300db08c1f57ad7d4fb39da48d77e9c27fe6bfac1425d2071b3375d480a');
  assert.equal(entry?.employmentPageReview?.municipalDocumentUrl,'https://www.carcar.es/wp-content/uploads/2025/11/CONVOCATORIAS_SELECCION_PERSONAL_-_SEFYCU_236284.pdf');
  assert.equal(entry?.employmentPageReview?.municipalDocumentSha256,'66a089eb545ec275a09fe812814f43176caf9045b0030ace890702fc1d44b98b');
  assert.equal(entry?.employmentPageReview?.entityRecordSha256,'ba6b662723b58b4a94a8cd1c401c119d098c1ae72038bf40320e27bd0e482304');
  assert.equal(entry?.employmentPageReview?.municipalSedeUrl,'https://sedeelectronica.carcar.es/');
  assert.equal(entry?.employmentPageReview?.municipalSedeRobotsUrl,'https://sedeelectronica.carcar.es/robots.txt');
});

test('Cárcar accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseCarcarSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCarcarSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCarcarSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCarcarSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Oficial administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CÁRCAR',
    'CARCAR',
    'AYUNTAMIENTO DE CÁRCAR',
    'AYUNTAMIENTO DE CARCAR',
    'Ayuntamiento de Cárcar',
    'Cárcar (Navarra)',
    'Ayuntamiento de Cárcar (Navarra)',
  ])
    assert.equal(parseCarcarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de San Adrián, Azagra, Andosilla y Cárcar',
    'Cárcar del Campo',
    'Concejo de Cárcar',
    'Ayuntamiento de Cárcar de Otro',
    'Cárcar / Otro',
  ])
    assert.throws(()=>parseCarcarSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Cárcar maps legacy IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCarcarSearch(cardAdmin())[0];
  const call=parseCarcarDetail(detailLegacy({
    heading:'Oficial administrativo/a',
    plazo:'31/01/2027',
    links:`<a href="${bases}">Convocatoria</a><a href="${temario}">Temario</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`,
  }),listing,now);
  assert.equal(call.sourceId,'carcar');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Cárcar');
  assert.equal(call.location,'Cárcar');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Oficial administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.match(call.educationText,/Bachiller o equivalente/i);
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.match(call.requirements.join(' '),/concurso-oposición/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.carcar.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCarcarDetail(detailLegacy({heading:'Oficial administrativo/a',plazo:'31/01/2027'}),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCarcarDetail(detailLegacy({heading:'Oficial administrativo/a',plazo:'31/01/2027'}),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const convoca of ['Mancomunidad de Servicios Sociales de San Adrián, Azagra, Andosilla y Cárcar','Ayuntamiento de Otro'])
    assert.throws(()=>parseCarcarDetail(detailLegacy({heading:'Oficial administrativo/a',convoca}),listing,now),convoca);
});

test('Cárcar keeps card data when the IVAP detail heading conflicts and accepts an Anuncio bulletin link',()=>{
  const title='1 plaza de bibliotecario/a - coordinador/a cultural en el Ayuntamiento de Cárcar';
  const listing=parseCarcarSearch(card(callUrl,title,`${title} Ofertante: Ayuntamiento de Cárcar (Cárcar - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (20/11/2025 - 10/12/2025)`))[0];
  const mismatched=parseCarcarDetail(detailLegacy({heading:'1 plaza de oficial administrativo, destinado al Área de Hacienda-Contabilidad'}),listing,now);
  assert.equal(mismatched.title,title);
  assert.equal(mismatched.organization,'Ayuntamiento de Cárcar');
  assert.equal(mismatched.deadline,'2025-12-10');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.match(mismatched.requirements.join(' '),/Consulta las bases específicas/i);
  const matching=parseCarcarDetail(detailLegacy({
    heading:title,
    links:'<a href="https://bon.navarra.es/eu/iragarkia/-/texto/2023/126/29">Anuncio</a>',
  }),listing,now);
  assert.deepEqual(matching.documents.map(doc=>[doc.title,doc.url,doc.kind]),[
    ['Bases','https://bon.navarra.es/eu/iragarkia/-/texto/2023/126/29','bases'],
  ]);
  assert.throws(()=>parseCarcarDetail(detailLegacy({heading:title,convoca:'Mancomunidad de Servicios Sociales de San Adrián, Azagra, Andosilla y Cárcar'}),listing,now));
});

test('Cárcar rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCarcar(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Cárcar accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CARCAR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCarcar(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CARCAR_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CARCAR_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CARCAR_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CARCAR_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailLegacy({heading:'Oficial administrativo/a',plazo:'31/01/2027'})],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCarcar(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Oficial administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
