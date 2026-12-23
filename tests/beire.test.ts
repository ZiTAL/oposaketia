import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BEIRE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BEIRE_IVAP_SEARCH,
  BEIREKO_UDALA_IVAP_SEARCH,
  BEIRE_BEIRE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BEIRE_BEIRE_IVAP_SEARCH,
  UDALA_DE_BEIRE_IVAP_SEARCH,
  BEIRE_IVAP_SEARCHES,
  parseBeireSearch,
  parseBeireDetail,
  dedupeBeireCalls,
  scrapeBeire,
} from '../scripts/scrapers/beire';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-beire/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/beire_aux_adm/es_def/adjuntos/Bases_Beire.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/beire_aux_adm/es_def/adjuntos/Bases_Beire.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/beire_aux_adm/es_def/adjuntos/Temario_Beire.pdf';
const municipalBasesHttp='http://www.beire.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE BEIRE')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Beire - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire Ofertante: Ayuntamiento de Beire (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE BEIRE')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Beire'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Beire IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(BEIRE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(BEIRE_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEIRE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BEIRE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BEIRE,rrhhEndDate/);
  assert.match(BEIREKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEIREKO%20UDALA,rrhhEndDate/);
  assert.match(BEIRE_BEIRE_IVAP_SEARCH,/rrhhSponsor\.EQ\.BEIRE%20%2F%20BEIRE,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_BEIRE_BEIRE_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20BEIRE%20%2F%20BEIRE,rrhhEndDate/);
  assert.match(UDALA_DE_BEIRE_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20BEIRE,rrhhEndDate/);
  assert.equal(BEIRE_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('beire'));
  const source=sources.find(item=>item.id==='beire');
  assert.equal(source?.url,BEIRE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalNewsSha256?:string;
      electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-051');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('beire'));
  assert.equal(entry?.officialEmploymentUrl,BEIRE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['beire']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'f134dc602dd674b352c9158f1179f14a24a24580b247f88a4920b074ddcbbc13');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'4d397affcf16a88fa98645f78a56225d74b62a0c572b78abf3f8604fae77461f');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'BEIRE','AYUNTAMIENTO DE BEIRE','BEIREKO UDALA','BEIRE / BEIRE','AYUNTAMIENTO DE BEIRE / BEIRE','UDALA DE BEIRE',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[2]?.activeSearchSha256,'5deb4257ea2d84bc6f98e96637cc8895d6615fffe5a75340b0c16aa5eb28085f');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'0c67383bc11d4902a7f32d9092c21506b674b360852b90ff54b4bdb192711c5a');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'14fbfbb863f53bed4dec92145f93996ead9e59e1a131d0bec35b343ff0e52186');
  assert.equal(entry?.employmentPageReview?.municipalNewsSha256,'bbf1d7b5ac366acdb79b97ffe6b64b7e41d731ed17b1747f1f16d52cce00216f');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'df6a6f5749a60b26067ecf8e5019964a6599537329ed891f4859a25260de3bb9');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Beire accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseBeireSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseBeireSearch('<body>Menú de empleo</body>'));
  const listings=parseBeireSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['BEIRE','AYUNTAMIENTO DE BEIRE','BEIREKO UDALA','BEIRE / BEIRE','AYUNTAMIENTO DE BEIRE / BEIRE','UDALA DE BEIRE','Beire (Navarra)','Beireko Udala'])
    assert.equal(parseBeireSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Pitillas','Mancomunidad de Beire y Pitillas','Concejo de Beire','Ayuntamiento de Beire de Otro','Beire / Otro'])
    assert.throws(()=>parseBeireSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Beire maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseBeireSearch(cardAdmin())[0];
  const call=parseBeireDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'beire');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Beire');
  assert.equal(call.location,'Beire');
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
    ['https://www.beire.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseBeireDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseBeireDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseBeireDetail(detailStructured('Concejo de Beire'),listing,now));
  assert.throws(()=>parseBeireDetail(detailStructured('Ayuntamiento de Pitillas'),listing,now));
  assert.throws(()=>parseBeireDetail(detailStructured('Mancomunidad de Beire y Pitillas'),listing,now));
  assert.throws(()=>parseBeireDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Beire keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseBeireSearch(cardLegacy())[0];
  const mismatched=parseBeireDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Beire'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire');
  assert.equal(mismatched.organization,'Ayuntamiento de Beire');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseBeireDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseBeireDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseBeireDetail(detailStructured(),parseBeireSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseBeireDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Beire',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeBeireCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeBeireCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Beire accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(BEIRE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeBeire(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [BEIRE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_BEIRE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BEIREKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [BEIRE_BEIRE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_BEIRE_BEIRE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_BEIRE_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeBeire(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
