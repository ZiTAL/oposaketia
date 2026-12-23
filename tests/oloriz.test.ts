import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  OLORIZ_IVAP_SEARCH,
  OLORIZ_IVAP_SPANISH_SEARCH,
  OLORIZ_IVAP_AYUNTAMIENTO_SEARCH,
  OLORIZ_IVAP_AYUNTAMIENTO_SPANISH_SEARCH,
  OLORIZ_IVAP_SEARCHES,
  parseOlorizSearch,
  parseOlorizDetail,
  dedupeOlorizCalls,
  scrapeOloriz,
} from '../scripts/scrapers/oloriz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativoa-oloriz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oloriz_aux_adm/es_def/adjuntos/Bases_Oloriz.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/oloriz_aux_adm/es_def/adjuntos/Bases_Oloriz.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/oloriz_aux_adm/es_def/adjuntos/Temario_Oloriz.pdf';
const municipalBasesHttp='http://www.oloriz.es/wp-content/uploads/sites/150/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='OLORITZ')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Olóriz - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz Ofertante: Ayuntamiento de Olóriz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de Olóriz / Oloritz')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Olóriz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Olóriz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(OLORIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(OLORIZ_IVAP_SEARCH,/rrhhSponsor\.EQ\.OLORITZ/);
  assert.match(OLORIZ_IVAP_SPANISH_SEARCH,/rrhhSponsor\.EQ\.OL%C3%93RIZ/);
  assert.match(OLORIZ_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OLORITZ/);
  assert.match(OLORIZ_IVAP_AYUNTAMIENTO_SPANISH_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20OL%C3%93RIZ/);
  assert.equal(OLORIZ_IVAP_SEARCHES.length,4);
  assert.ok(recurringSourceIds.includes('oloriz'));
  const source=sources.find(item=>item.id==='oloriz');
  assert.equal(source?.url,OLORIZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalPostsFeedRecordCount?:number;
      municipalPagesFeedRecordCount?:number;municipalEmploymentPageSha256?:string;
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-192');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('oloriz'));
  assert.equal(entry?.officialEmploymentUrl,OLORIZ_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['oloriz']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'c1e0c6338f3071b11eb17e66c03612d4977e969aa6784aeadcc3ad180d77846a');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'b279e31835b98d0f74b2fdfed1ef3d54db2ddbadf6c1b965fa902609149b0441');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,4);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),['OLORITZ','OLÓRIZ','AYUNTAMIENTO DE OLORITZ','AYUNTAMIENTO DE OLÓRIZ']);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[1]?.activeSearchSha256,'417467f6e61791dbe2a325108af1e642ca90f509d16e2544cbfd71896a1e7025');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[3]?.allTimeSearchSha256,'86b5843acb73d5d45573705cdf367f123f316977baa99793dece4ecbd1024f8f');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'6e61a13eda577b499957276a686d9c4adccdb56ee71af0c00b38f4fc6b7dbd4f');
  assert.equal(entry?.employmentPageReview?.municipalPostsFeedRecordCount,2);
  assert.equal(entry?.employmentPageReview?.municipalPagesFeedRecordCount,37);
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPageSha256,'31a1fe27413a099d0cf2bf7f39fcc70dbabd4b1d1c3eb8ed8463761a8d5bd3a8');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Olóriz accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseOlorizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOlorizSearch('<body>Menú de empleo</body>'));
  const listings=parseOlorizSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  assert.equal(parseOlorizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027','OLÓRIZ / OLORITZ')).length,1);
  assert.equal(parseOlorizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027','AYUNTAMIENTO DE OLÓRIZ')).length,1);
  assert.equal(parseOlorizSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027','Oloritzko Udala')).length,1);
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Olóriz de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseOlorizSearch(other));
  const concejo=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Concejo de Olóriz (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseOlorizSearch(concejo));
});

test('Olóriz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseOlorizSearch(cardAdmin())[0];
  const call=parseOlorizDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'oloriz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Olóriz / Oloritz');
  assert.equal(call.location,'Olóriz / Oloritz');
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
    ['https://www.oloriz.es/wp-content/uploads/sites/150/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseOlorizDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOlorizDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseOlorizDetail(detailStructured('Concejo de Olóriz'),listing,now));
  assert.throws(()=>parseOlorizDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Olóriz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseOlorizSearch(cardLegacy())[0];
  const mismatched=parseOlorizDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Olóriz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz');
  assert.equal(mismatched.organization,'Ayuntamiento de Olóriz / Oloritz');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseOlorizDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOlorizDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseOlorizDetail(detailStructured(),parseOlorizSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseOlorizDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Olóriz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeOlorizCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeOlorizCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Olóriz accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(OLORIZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOloriz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OLORIZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [OLORIZ_IVAP_SPANISH_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [OLORIZ_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [OLORIZ_IVAP_AYUNTAMIENTO_SPANISH_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOloriz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
