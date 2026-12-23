import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  AURITZ_IVAP_SEARCH,
  BURGUETE_IVAP_SEARCH,
  AURITZ_BURGUETE_IVAP_SEARCH,
  AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_AURITZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BURGUETE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_AURITZ_BURGUETE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,
  AURITZEKO_UDALA_IVAP_SEARCH,
  BURGUETEKO_UDALA_IVAP_SEARCH,
  UDALA_DE_AURITZ_IVAP_SEARCH,
  UDALA_DE_BURGUETE_IVAP_SEARCH,
  AURITZ_BURGUETE_IVAP_SEARCHES,
  parseAuritzBurgueteSearch,
  parseAuritzBurgueteDetail,
  dedupeAuritzBurgueteCalls,
  scrapeAuritzBurguete,
} from '../scripts/scrapers/auritz-burguete';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnico-de-euskera-auritz-burguete/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/auritz_burguete_tec_euskera/es_def/adjuntos/Bases_Auritz_Burguete.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/auritz_burguete_tec_euskera/es_def/adjuntos/Bases_Auritz_Burguete.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/auritz_burguete_tec_euskera/es_def/adjuntos/Temario_Auritz_Burguete.pdf';
const municipalBasesHttp='http://www.burguete.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE AURITZ / BURGUETE')=>card(
  callUrl,
  'Técnico/a de euskera',
  `Técnico/a de euskera Ofertante: ${offerer} (Auritz - Navarra) Nº Plazas: 1 Tipo de contrato: Personal laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete',
  '1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete Ofertante: Ayuntamiento de Auritz / Burguete (Navarra) Nº Plazas: 0 Tipo de contrato: Personal laboral temporal Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE AURITZ / BURGUETE')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Técnico/a de euskera')+
  field('Puesto','Técnico/a de euskera')+
  field('Nº Plazas','1')+
  field('Clase','Personal laboral temporal')+
  field('Tipo de contrato','Personal laboral temporal')+
  field('Grupo','A2')+
  field('Titulación','Título de Bachillerato o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 3, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Auritz / Burguete'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Bachillerato o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Técnico/a de euskera por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Auritz / Burguete IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(AURITZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(AURITZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AURITZ,rrhhEndDate/);
  assert.match(BURGUETE_IVAP_SEARCH,/rrhhSponsor\.EQ\.BURGUETE,rrhhEndDate/);
  assert.match(AURITZ_BURGUETE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AURITZ%20%2F%20BURGUETE,rrhhEndDate/);
  assert.match(AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AURITZ%2FBURGUETE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_AURITZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20AURITZ,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BURGUETE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BURGUETE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_AURITZ_BURGUETE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20AURITZ%20%2F%20BURGUETE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20AURITZ%2FBURGUETE,rrhhEndDate/);
  assert.match(AURITZEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.AURITZEKO%20UDALA,rrhhEndDate/);
  assert.match(BURGUETEKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BURGUETEKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_AURITZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20AURITZ,rrhhEndDate/);
  assert.match(UDALA_DE_BURGUETE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BURGUETE,rrhhEndDate/);
  assert.equal(AURITZ_BURGUETE_IVAP_SEARCHES.length,12);
  assert.ok(recurringSourceIds.includes('auritz-burguete'));
  const source=sources.find(item=>item.id==='auritz-burguete');
  assert.equal(source?.url,AURITZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapSearchOutcome?:string;ivapSearchAttemptSha256?:string;ivapRobotsSha256?:string;
      officialDataCatalogSha256?:string;officialHistoricalCallSha256?:string;
      officialHistoricalDataSha256?:string;officialHistoricalNoticeSha256?:string;
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;
      municipalPostSitemapSha256?:string;municipalPagesApiCount?:number;municipalPostsApiCount?:number;
      municipalPostsTotal?:number;
      municipalVerifiedCallPageSha256?:string;municipalVerifiedCallBandoSha256?:string;
      municipalPagesApiSha256?:string;municipalPostsApiSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-058');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('auritz-burguete'));
  assert.equal(entry?.officialEmploymentUrl,AURITZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['auritz-burguete']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-01T02:20:33Z/);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(entry?.employmentPageReview?.ivapSearchAttemptSha256,'3e949ad8a0df6ed65e87c1abec19d9f63d5f9269585eca1e25f0e8712db55929');
  assert.equal(entry?.employmentPageReview?.officialDataCatalogSha256,'f7d14b2992542127d4423cc7ed68e7ee286e5c9d604b04d0e8ec20ec7e3c088c');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'ed43d54bce5cd1ff1d99e65917498d3eb777b498a2be451e5c663f1be4dea4d6');
  assert.equal(entry?.employmentPageReview?.officialHistoricalDataSha256,'7e781daf22357142a3d0b9d6f4185548d5d480990d4245fc0d056fd5c502f8b8');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'b31174f37dd9878ad940bc7319b026c0c22e4b11ad6496d048a9bccf9493ca69');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'1cca0c9070572a5689722e9cfad199dd702e20f125278ed91990ad374f717a13');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'defd153350f9e7765ca3dcdd279bbbffd27e1b55e5d45e267e20bc94caa577d9');
  assert.equal(entry?.employmentPageReview?.municipalPostSitemapSha256,'8c40e00875b7a806e5bb47f675c69ca44e1d918da687170bcd963df70571c48c');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiCount,39);
  assert.equal(entry?.employmentPageReview?.municipalPostsApiCount,100);
  assert.equal(entry?.employmentPageReview?.municipalPostsTotal,438);
  assert.equal(entry?.employmentPageReview?.municipalVerifiedCallPageSha256,'eded35a2f7932fcf79527655bc1ca825183d75d8b9de2ae3c8a78932b66557fc');
  assert.equal(entry?.employmentPageReview?.municipalVerifiedCallBandoSha256,'75eac872ef59ea81887d86eb7d56c44682775a965c1d6133a9466ae23d38bc7d');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiSha256,'eddb1bf9f145795eebfd06228c624097872ad1afc1714455691c535aa6b5d885');
  assert.equal(entry?.employmentPageReview?.municipalPostsApiSha256,'8eee1243db263c7168edd68ffc8d76c050162d13666e322e55b510e4ece9bbe7');
});

test('Auritz / Burguete accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseAuritzBurgueteSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAuritzBurgueteSearch('<body>Menú de empleo</body>'));
  const listings=parseAuritzBurgueteSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Técnico/a de euskera',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'AURITZ',
    'BURGUETE',
    'AURITZ / BURGUETE',
    'AURITZ/BURGUETE',
    'AYUNTAMIENTO DE AURITZ',
    'AYUNTAMIENTO DE BURGUETE',
    'AYUNTAMIENTO DE AURITZ / BURGUETE',
    'AYUNTAMIENTO DE AURITZ/BURGUETE',
    'AURITZEKO UDALA',
    'BURGUETEKO UDALA',
    'UDALA DE AURITZ',
    'UDALA DE BURGUETE',
    'Auritz / Burguete (Navarra)',
  ])
    assert.equal(parseAuritzBurgueteSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Ayuntamiento de Burlada','Orreaga / Roncesvalles','Concejo de Auritz','Concejo de Burguete','Mancomunidad de Auritz','Ayuntamiento de Otro','Auritz / Burguete de Otro','Ayuntamiento de Burguete de Otro'])
    assert.throws(()=>parseAuritzBurgueteSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Auritz / Burguete maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAuritzBurgueteSearch(cardAdmin())[0];
  const call=parseAuritzBurgueteDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'auritz-burguete');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Auritz / Burguete');
  assert.equal(call.location,'Auritz / Burguete');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Técnico/a de euskera');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'A2');
  assert.match(call.educationText,/Bachillerato/i);
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 3/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.burguete.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAuritzBurgueteDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAuritzBurgueteDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Ayuntamiento de Burlada','Orreaga / Roncesvalles','Concejo de Auritz','Mancomunidad de Auritz','Ayuntamiento de Auritz / Burguete de Otro'])
    assert.throws(()=>parseAuritzBurgueteDetail(detailStructured(offerer),listing,now),offerer);
});

test('Auritz / Burguete keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAuritzBurgueteSearch(cardLegacy())[0];
  const mismatched=parseAuritzBurgueteDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Auritz / Burguete'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete');
  assert.equal(mismatched.organization,'Ayuntamiento de Auritz / Burguete');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAuritzBurgueteDetail(legacyDetail({heading:'1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAuritzBurgueteDetail(legacyDetail({heading:'1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Bachillerato/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAuritzBurgueteDetail(detailStructured(),parseAuritzBurgueteSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAuritzBurgueteDetail(legacyDetail({heading:'1 plaza de Técnico/a de euskera en el Ayuntamiento de Auritz / Burguete',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAuritzBurgueteCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAuritzBurgueteCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Auritz / Burguete accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(AURITZ_BURGUETE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAuritzBurguete(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [AURITZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [BURGUETE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AURITZ_BURGUETE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_AURITZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BURGUETE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_AURITZ_BURGUETE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_AURITZ_BURGUETE_UNSPACED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AURITZEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BURGUETEKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_AURITZ_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BURGUETE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAuritzBurguete(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Técnico/a de euskera',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
