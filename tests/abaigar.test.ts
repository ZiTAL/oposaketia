import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ABAIGAR_IVAP_SEARCH,
  ABAIGAR_IVAP_UNACCENTED_SEARCH,
  ABAIGAR_IVAP_AYUNTAMIENTO_SEARCH,
  ABAIGAR_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,
  ABAIGAR_IVAP_SEARCHES,
  parseAbaigarSearch,
  parseAbaigarDetail,
  dedupeAbaigarCalls,
  scrapeAbaigar,
} from '../scripts/scrapers/abaigar';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-sustituto-de-abaigar/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bonHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/88/Anuncio-9/';
const bonHttps='https://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/88/Anuncio-9/';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/abaigar_juezpaz/es_def/adjuntos/Bases_Abaigar.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/abaigar_juezpaz/es_def/adjuntos/Bases_Abaigar.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJudge=(state='cerrado',window='10/05/2017 - 26/05/2017',offerer='ABÁIGAR')=>card(
  callUrl,
  'Juez de Paz sustituto de Abáigar.',
  `Juez de Paz sustituto de Abáigar. Ofertante: ${offerer} (Navarra) Nº Plazas: 1 Tipo de contrato: Plazo de inscripción ${state} (${window})`,
  `<div class="r01srItemMetaData"><a href="${bonHttp}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar',
  `1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar Ofertante: Ayuntamiento de Abáigar (Navarra) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (10/05/2017 - 26/05/2017)`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJudge=(offerer='ABÁIGAR')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz sustituto de Abáigar.')+
  field('Puesto','Juez de Paz')+
  field('Nº Plazas','1')+
  field('Presencial','.–El plazo de solicitud es de 15 días hábiles a contar desde el día siguiente al de la publicación de aquélla en el Boletín Oficial de Navarra, a fin de que las personas que se consideren interesadas presenten sus solicitudes en las oficinas municipales.')+
  `<a href="${bonHttp}">BASES</a><a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Abáigar'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Mayor de edad y vecino del municipio.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Juez de Paz sustituto.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'26/05/2017'}</div></div>`+
  (options.links??`<a href="${bonHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Abáigar IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ABAIGAR_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ABAIGAR_IVAP_SEARCH,/rrhhSponsor\.EQ\.AB%C3%81IGAR/);
  assert.match(ABAIGAR_IVAP_UNACCENTED_SEARCH,/rrhhSponsor\.EQ\.ABAIGAR/);
  assert.match(ABAIGAR_IVAP_AYUNTAMIENTO_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20AB%C3%81IGAR/);
  assert.match(ABAIGAR_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ABAIGAR/);
  assert.equal(ABAIGAR_IVAP_SEARCHES.length,4);
  assert.ok(recurringSourceIds.includes('abaigar'));
  const source=sources.find(item=>item.id==='abaigar');
  assert.equal(source?.url,ABAIGAR_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      officialHistoricalCallSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-001');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('abaigar'));
  assert.equal(entry?.officialEmploymentUrl,ABAIGAR_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['abaigar']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'a17377f92148a2d163172ac506f12613f5a8b7f026cb4deb4444d93d9a1fe225');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'1ccaf940ce8bf43d6aa45a443f442fea6c1e6fb54c66f04335774738adfa9efa');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,4);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),['ABÁIGAR','ABAIGAR','AYUNTAMIENTO DE ABÁIGAR','AYUNTAMIENTO DE ABAIGAR']);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[0]?.allTimeFirstPageRecordCount,1);
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.slice(1).every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'fcacde833e0e1323a10bf60129fbfcde48b3124c9a8227c1f1ecbb94e359bf3c');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Abáigar accepts the explicit empty IVAP result and reads only target records',()=>{
  assert.deepEqual(parseAbaigarSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAbaigarSearch('<body>Menú de empleo</body>'));
  const listings=parseAbaigarSearch(cardJudge());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Juez de Paz sustituto de Abáigar.',1,'2017-05-10','2017-05-26']);
  assert.equal(parseAbaigarSearch(cardJudge('abierto','04/01/2027 - 31/01/2027','AYUNTAMIENTO DE ABÁIGAR')).length,1);
  assert.equal(parseAbaigarSearch(cardJudge('abierto','04/01/2027 - 31/01/2027','Abáigarko Udala')).length,1);
  const other=card(callUrl,'Juez de Paz sustituto de Abáigar.','Juez de Paz sustituto de Abáigar. Ofertante: Ayuntamiento de Abáigar de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAbaigarSearch(other));
  const concejo=card(callUrl,'Juez de Paz sustituto de Abáigar.','Juez de Paz sustituto de Abáigar. Ofertante: Concejo de Abáigar (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAbaigarSearch(concejo));
});

test('Abáigar maps historical IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAbaigarSearch(cardJudge())[0];
  const call=parseAbaigarDetail(detailJudge(),listing,now);
  assert.equal(call.sourceId,'abaigar');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Abáigar');
  assert.equal(call.location,'Abáigar');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Juez de Paz sustituto de Abáigar.');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2017-05-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.group,'Sin clasificar');
  assert.match(call.requirements.join(' '),/15 días hábiles/i);
  assert.match(call.requirements.join(' '),/oficinas municipales/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bonHttps,'bases'],
    [bases,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.throws(()=>parseAbaigarDetail(detailJudge('Concejo de Abáigar'),listing,now));
  assert.throws(()=>parseAbaigarDetail(detailJudge('Ayuntamiento de Otro'),listing,now));
});

test('Abáigar keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAbaigarSearch(cardLegacy())[0];
  const mismatched=parseAbaigarDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Abáigar'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar');
  assert.equal(mismatched.organization,'Ayuntamiento de Abáigar');
  assert.equal(mismatched.deadline,'2017-05-26');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAbaigarDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAbaigarDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Mayor de edad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bonHttps]);

  const sameStructured=parseAbaigarDetail(detailJudge(),parseAbaigarSearch(cardJudge('cerrado','10/05/2017 - 26/05/2017'))[0],now);
  const matchingWithBases=parseAbaigarDetail(legacyDetail({heading:'1 plaza de Juez de Paz sustituto en el Ayuntamiento de Abáigar',links:`<a href="${bonHttp}">BASES</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAbaigarCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAbaigarCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Abáigar accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ABAIGAR_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAbaigar(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ABAIGAR_IVAP_SEARCH,cardJudge()+'<a href="?r01kPgCmd=2">2</a>'],
    [ABAIGAR_IVAP_UNACCENTED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAIGAR_IVAP_AYUNTAMIENTO_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ABAIGAR_IVAP_AYUNTAMIENTO_UNACCENTED_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailJudge()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAbaigar(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Juez de Paz sustituto de Abáigar.',1,'Cerrada']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
