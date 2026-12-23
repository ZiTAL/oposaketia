import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ANORBE_IVAP_SEARCH,parseAnorbeSearch,parseAnorbeDetail,dedupeAnorbeCalls,scrapeAnorbe} from '../scripts/scrapers/anorbe';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativoa-anorbe/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/anorbe_aux_adm/es_def/adjuntos/Bases_Anorbe.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/anorbe_aux_adm/es_def/adjuntos/Bases_Anorbe.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/anorbe_aux_adm/es_def/adjuntos/Temario_Anorbe.pdf';
const municipalBasesHttp='http://www.anorbe.es/wp-content/uploads/sites/105/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: Ayuntamiento de Añorbe (Añorbe - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe Ofertante: Ayuntamiento de Añorbe (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='Ayuntamiento de Añorbe')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Añorbe'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Añorbe IVAP search is registered as a recurring official source and inventory records the follow-up',()=>{
  assert.equal(new URL(ANORBE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ANORBE_IVAP_SEARCH,/Ayuntamiento%20de%20A%C3%B1orbe/);
  assert.ok(recurringSourceIds.includes('anorbe'));
  const source=sources.find(item=>item.id==='anorbe');
  assert.equal(source?.url,ANORBE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;sourceIds?:string[];ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;municipalPostsFeedRecordCount?:number;electronicOfficeRobotsSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-018');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('anorbe'));
  assert.equal(entry?.officialEmploymentUrl,ANORBE_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['anorbe']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'bac5b1fdc33fa71442920e68edcf0253019093e5b90d0a35cc9d47bbdf4ff039');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'0678655e3858838c6337cd4fd303314213b1f21d2ceaef4a629936603a4073e5');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.municipalPostsFeedRecordCount,4);
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
});

test('Añorbe accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseAnorbeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAnorbeSearch('<body>Menú de empleo</body>'));
  const listings=parseAnorbeSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  const basque=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Añorbeko Udala (Añorbe - Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseAnorbeSearch(basque).length,1);
  const other=card(callUrl,'Auxiliar administrativo/a','Auxiliar administrativo/a Ofertante: Ayuntamiento de Añorbe de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseAnorbeSearch(other));
});

test('Añorbe maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseAnorbeSearch(cardAdmin())[0];
  const call=parseAnorbeDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'anorbe');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Añorbe');
  assert.equal(call.location,'Añorbe');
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
    ['https://www.anorbe.es/wp-content/uploads/sites/105/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseAnorbeDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAnorbeDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseAnorbeDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Añorbe keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseAnorbeSearch(cardLegacy())[0];
  const mismatched=parseAnorbeDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Añorbe'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe');
  assert.equal(mismatched.organization,'Ayuntamiento de Añorbe');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseAnorbeDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseAnorbeDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseAnorbeDetail(detailStructured(),parseAnorbeSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseAnorbeDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Añorbe',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeAnorbeCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeAnorbeCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Añorbe accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==ANORBE_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAnorbe(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ANORBE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAnorbe(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
