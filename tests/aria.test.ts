import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARIA_IVAP_SEARCH,parseAriaSearch,parseAriaDetail,dedupeAriaCalls,scrapeAria} from '../scripts/scrapers/aria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativoa-aria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aria_aux_adm/es_def/adjuntos/Bases_Aria.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/aria_aux_adm/es_def/adjuntos/Bases_Aria.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/aria_aux_adm/es_def/adjuntos/Temario_Aria.pdf';
const municipalBasesHttp='http://www.aria.es/wp-content/uploads/sites/105/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de Aria (Aria - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria Ofertante: Ayuntamiento de Aria (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de Aria')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Aria'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Aria IVAP search is registered as a recurring official source and inventory records the follow-up',()=>{
  assert.equal(new URL(ARIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARIA_IVAP_SEARCH,/Ayuntamiento%20de%20Aria/);
  assert.ok(recurringSourceIds.includes('aria'));
  const source=sources.find(item=>item.id==='aria');
  assert.equal(source?.url,ARIA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;sourceIds?:string[];ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;officialHistoricalNoticeUrl?:string;officialHistoricalNoticeSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-033');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('aria'));
  assert.equal(entry?.officialEmploymentUrl,ARIA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['aria']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'589661879883d7e5d61141c33fef78855b2c5106267dc36c393c16db821a8352');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'acbfd0cebf56b1bc484ae8a81f4bc48e9057090b62deb741561bfa2737b43b0d');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-aria/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'8a15eaa8d73f2d8a6435fecb25015f92dab2ed436f4c92b11c71393b17090f8a');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/113/26/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeSha256,'031edd23678b37ad9a8e18588a4a693fb5551ef5e56fdd63eecd353a6fad6bdd');
});

test('Aria accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseAriaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAriaSearch('<body>Menú de empleo</body>'));
  const listings=parseAriaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  const basque=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ariako Udala (Aria - Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseAriaSearch(basque).length,1);
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Aria de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAriaSearch(other));
});

test('Aria maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAriaSearch(cardAdmin())[0];
  const call=parseAriaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'aria');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Aria');
  assert.equal(call.location,'Aria');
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
    ['https://www.aria.es/wp-content/uploads/sites/105/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAriaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAriaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAriaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Aria keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAriaSearch(cardLegacy())[0];
  const mismatched=parseAriaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Aria'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria');
  assert.equal(mismatched.organization,'Ayuntamiento de Aria');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAriaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAriaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAriaDetail(detailStructured(),parseAriaSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAriaDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Aria',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAriaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAriaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Aria accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==ARIA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ARIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
