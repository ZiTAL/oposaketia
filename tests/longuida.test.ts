import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LONGUIDA_IVAP_SEARCH,parseLonguidaSearch,parseLonguidaDetail,dedupeLonguidaCalls,scrapeLonguida} from '../scripts/scrapers/longuida';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/operarioa-servicios-multiples-longuida/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/longuida_operario/es_def/adjuntos/Bases_Longuida.pdf';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/42/Anuncio-36/#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/longuida_operario/es_def/adjuntos/Temario_Longuida.pdf';
const municipalBasesHttp='http://valledelonguida.com/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027')=>card(
  callUrl,
  'Operario/a de servicios múltiples',
  `Operario/a de servicios múltiples Ofertante: LONGUIDA (Lónguida - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral temporal Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida',
  '1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida Ofertante: Ayuntamiento de Lónguida (Navarra) Nº Plazas: 0 Tipo de contrato: Laboral temporal Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='LONGUIDA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Operario/a de servicios múltiples')+
  field('Puesto','Operario/a de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Laboral temporal')+
  field('Tipo de contrato','Laboral temporal')+
  field('Grupo','AP')+
  field('Titulación','Certificado de Escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: no preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">BASES</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Lónguida'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Certificado de Escolaridad o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Operario/a de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">BASES</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Longuida IVAP search is registered as a recurring official source and inventory records the follow-up',()=>{
  assert.equal(new URL(LONGUIDA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(LONGUIDA_IVAP_SEARCH,/rrhhSponsor\.EQ\.LONGUIDA/);
  assert.ok(recurringSourceIds.includes('longuida'));
  const source=sources.find(item=>item.id==='longuida');
  assert.equal(source?.url,LONGUIDA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;
    employmentPageReview?:{outcome?:string;sourceIds?:string[];ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapRobotsSha256?:string;officialHistoricalCallUrl?:string;officialHistoricalCallSha256?:string;officialHistoricalNoticeUrl?:string;electronicOfficeRobotsSha256?:string;municipalEmploymentSearchRecordCount?:number;municipalAllPostsFeedRecordCount?:number};
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-158');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('longuida'));
  assert.equal(entry?.officialEmploymentUrl,LONGUIDA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['longuida']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'35967a108351ddb7a5ae488f53e545684b7e897109940eca98f3380fcc2f1013');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'8a34b667ac9f74e3d560f7b04cee05167511be6abd3914b6044cc576c911be90');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-de-juez-de-paz-en-longuida/webivap00-a3lanesk/es/');
  assert.equal(entry?.employmentPageReview?.officialHistoricalCallSha256,'f5bba219aba98c0b4631daa9d3576a4075113d325c64e2d72d9544cdcc61b907');
  assert.equal(entry?.employmentPageReview?.officialHistoricalNoticeUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/42/36');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentSearchRecordCount,8);
  assert.equal(entry?.employmentPageReview?.municipalAllPostsFeedRecordCount,60);
});

test('Longuida accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseLonguidaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseLonguidaSearch('<body>Menú de empleo</body>'));
  const listings=parseLonguidaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Operario/a de servicios múltiples',1,'2027-01-04','2027-01-31']);
  const bilingual=card(callUrl,'Operario/a de servicios múltiples','Operario/a de servicios múltiples Ofertante: Ayuntamiento de Lónguida / Longida (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseLonguidaSearch(bilingual).length,1);
  const basque=card(callUrl,'Operario/a de servicios múltiples','Operario/a de servicios múltiples Ofertante: Longidako Udala (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.equal(parseLonguidaSearch(basque).length,1);
  const other=card(callUrl,'Operario/a de servicios múltiples','Operario/a de servicios múltiples Ofertante: Ayuntamiento de Lónguida de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseLonguidaSearch(other));
  const otherLongida=card(callUrl,'Operario/a de servicios múltiples','Operario/a de servicios múltiples Ofertante: Ayuntamiento de Longida de Otro (Navarra) Nº Plazas: 1 Plazo de inscripción abierto (04/01/2027 - 31/01/2027)');
  assert.throws(()=>parseLonguidaSearch(otherLongida));
});

test('Longuida maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseLonguidaSearch(cardAdmin())[0];
  const call=parseLonguidaDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'longuida');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Lónguida / Longida');
  assert.equal(call.location,'Lónguida / Longida');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Operario/a de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'AP');
  assert.match(call.educationText,/Certificado de Escolaridad/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: no preceptivo/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/42/Anuncio-36/','bases'],
    ['https://valledelonguida.com/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseLonguidaDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseLonguidaDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseLonguidaDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Longuida keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseLonguidaSearch(cardLegacy())[0];
  const mismatched=parseLonguidaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Lónguida'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida');
  assert.equal(mismatched.organization,'Ayuntamiento de Lónguida / Longida');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseLonguidaDetail(legacyDetail({heading:'1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseLonguidaDetail(legacyDetail({heading:'1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Certificado de Escolaridad/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/42/Anuncio-36/']);

  const sameStructured=parseLonguidaDetail(detailStructured(),parseLonguidaSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseLonguidaDetail(legacyDetail({heading:'1 plaza de Operario/a de Servicios Múltiples en el Ayuntamiento de Lónguida',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeLonguidaCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeLonguidaCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Longuida accepts the explicit empty active result without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==LONGUIDA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeLonguida(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [LONGUIDA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeLonguida(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Operario/a de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
