import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ANCIN_IVAP_SEARCH,
  ANCIN_UNACCENTED_IVAP_SEARCH,
  ANTZIN_IVAP_SEARCH,
  ANCIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANCIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,
  ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANCIN_ANTZIN_IVAP_SEARCH,
  ANCIN_ANTZIN_UNACCENTED_IVAP_SEARCH,
  ANCIN_ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,
  ANCIN_ANTZIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,
  ANTZINGO_UDALA_IVAP_SEARCH,
  ANCIN_IVAP_SEARCHES,
  parseAncinSearch,
  parseAncinDetail,
  dedupeAncinCalls,
  scrapeAncin,
} from '../scripts/scrapers/ancin';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-ancin/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ancin_aux_adm/es_def/adjuntos/Bases_Ancin.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/ancin_aux_adm/es_def/adjuntos/Bases_Ancin.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ancin_aux_adm/es_def/adjuntos/Temario_Ancin.pdf';
const municipalBasesHttp='http://www.ancin-antzin.com/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='ANCÍN / ANTZIN')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Ancín - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin Ofertante: Ayuntamiento de Antzin (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ANCÍN / ANTZIN')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Ancín / Antzin'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Ancín / Antzin IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ANCIN_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ANCIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANC%C3%8DN,rrhhEndDate/);
  assert.match(ANCIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANCIN,rrhhEndDate/);
  assert.match(ANTZIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANTZIN,rrhhEndDate/);
  assert.match(ANCIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANC%C3%8DN,rrhhEndDate/);
  assert.match(ANCIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANCIN,rrhhEndDate/);
  assert.match(ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANTZIN,rrhhEndDate/);
  assert.match(ANCIN_ANTZIN_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANC%C3%8DN%20%2F%20ANTZIN/);
  assert.match(ANCIN_ANTZIN_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANCIN%20%2F%20ANTZIN/);
  assert.match(ANCIN_ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANC%C3%8DN%20%2F%20ANTZIN/);
  assert.match(ANCIN_ANTZIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ANCIN%20%2F%20ANTZIN/);
  assert.match(ANTZINGO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ANTZINGO%20UDALA/);
  assert.equal(ANCIN_IVAP_SEARCHES.length,11);
  assert.ok(recurringSourceIds.includes('ancin'));
  const source=sources.find(item=>item.id==='ancin');
  assert.equal(source?.url,ANCIN_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-014');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ancin'));
  assert.equal(entry?.officialEmploymentUrl,ANCIN_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ancin']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'dcb14b921a8a3c4e2556a5ce065d69e6f08e7fb79d6dfe795e1d4c69ed3c375a');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'0232299dc7278a95aafb3069bf5a07d9c51deb6abf097e47093703e3df20608b');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,11);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'ANCÍN','ANCIN','ANTZIN','AYUNTAMIENTO DE ANCÍN','AYUNTAMIENTO DE ANCIN','AYUNTAMIENTO DE ANTZIN','ANCÍN / ANTZIN','ANCIN / ANTZIN','AYUNTAMIENTO DE ANCÍN / ANTZIN','AYUNTAMIENTO DE ANCIN / ANTZIN','ANTZINGO UDALA',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[2]?.activeSearchSha256,'09ec1fae78cb3c7c556543b108118303213af69c0832aa319c30e24800dbcb7c');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[10]?.allTimeSearchSha256,'e314e971fc1d80afee51a1489baad3f8d9c50ed1d7085f049fdc22cb83315c11');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Ancín / Antzin accepts the explicit empty IVAP result and reads only target municipality records',()=>{
  assert.deepEqual(parseAncinSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAncinSearch('<body>Menú de empleo</body>'));
  const listings=parseAncinSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ANCÍN','ANCIN','ANTZIN','AYUNTAMIENTO DE ANCÍN','AYUNTAMIENTO DE ANTZIN','AYUNTAMIENTO DE ANCÍN / ANTZIN','Antzingo Udala']){
    assert.equal(parseAncinSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  }
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Ancín de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAncinSearch(other));
  const concejo=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Concejo de Ancín (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAncinSearch(concejo));
  const mancomunidad=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Mancomunidad de Servicios Sociales de Ancín-Améscoa (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAncinSearch(mancomunidad));
});

test('Ancín / Antzin maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAncinSearch(cardAdmin())[0];
  const call=parseAncinDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'ancin');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Ancín / Antzin');
  assert.equal(call.location,'Ancín / Antzin');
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
    ['https://www.ancin-antzin.com/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAncinDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAncinDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAncinDetail(detailStructured('Concejo de Ancín'),listing,now));
  assert.throws(()=>parseAncinDetail(detailStructured('Mancomunidad de Servicios Sociales de Ancín-Améscoa'),listing,now));
  assert.throws(()=>parseAncinDetail(detailStructured('Ayuntamiento de Ancín-Améscoa'),listing,now));
});

test('Ancín / Antzin keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAncinSearch(cardLegacy())[0];
  const mismatched=parseAncinDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Ancín / Antzin'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin');
  assert.equal(mismatched.organization,'Ayuntamiento de Ancín / Antzin');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAncinDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAncinDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAncinDetail(detailStructured(),parseAncinSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAncinDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Ancín / Antzin',links:`<a href="${basesHttp}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAncinCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAncinCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Ancín / Antzin accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ANCIN_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAncin(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ANCIN_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [ANCIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTZIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_ANTZIN_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_ANTZIN_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_ANTZIN_AYUNTAMIENTO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANCIN_ANTZIN_AYUNTAMIENTO_UNACCENTED_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ANTZINGO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAncin(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
