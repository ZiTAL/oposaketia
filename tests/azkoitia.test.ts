import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AZKOITIA_IVAP_SEARCH,parseAzkoitiaSearch,parseAzkoitiaDetail,dedupeAzkoitiaCalls,scrapeAzkoitia} from '../scripts/scrapers/azkoitia';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const estructuraUrl='https://www.ivap.euskadi.eus/empleo_publico/administrativoadeintervencion/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1794554056786/es_def/index.shtml';
const urbanismoUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnicoa-de-administracion-general-urbanismo/webivap00-a3lanesk/es/';
const legacyUrbanismoUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1592814616562/es_def/index.shtml';
const gipuzkoaBases='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/10/28/c2606866.pdf';
const gipuzkoaBasesRaw='http://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2026/10/28/c2606866.pdf#page=2';
const gipuzkoa2020='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2020/01/15/c1908313.pdf';
const gipuzkoa2020Raw='http://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2020/01/15/c1908313.pdf#page=2';
const boeCall='https://www.boe.es/boe/dias/2026/11/13/pdfs/BOE-A-2026-23805.pdf';
const boe2020='https://www.boe.es/boe/dias/2020/06/22/pdfs/BOE-A-2020-6537.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardIntervencion=(state='cerrado',window='14/11/2026 - 14/12/2026')=>card(
  estructuraUrl,
  'Administrativo/a de Intervención',
  `Administrativo/a de Intervención Ofertante: Ayuntamiento de Azkoitia (Azkoitia - Gipuzkoa) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${gipuzkoaBases}">BASES</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Responsable del Departamento de Cultura',
  '1 plaza de Responsable del Departamento de Cultura Ofertante: Ayuntamiento de Azkoitia (Azkoitia - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (13/11/2026 - 11/12/2026)',
);

const cardUrbanismo=()=>card(
  urbanismoUrl,
  '1 plaza de Técnico/a de Administración General de Urbanismo',
  '1 plaza de Técnico/a de Administración General de Urbanismo Ofertante: Ayuntamiento de Azkoitia (Azkoitia - Gipuzkoa) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (22/06/2020 - 12/07/2020)',
);

const cardLegacyUrbanismo=()=>card(
  legacyUrbanismoUrl,
  '1 plaza de Técnico/a de Administración General de Urbanismo en el Ayuntamiento de Azkoitia',
  '1 plaza de Técnico/a de Administración General de Urbanismo en el Ayuntamiento de Azkoitia Ofertante: Ayuntamiento de Azkoitia (Azkoitia - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (22/06/2020 - 12/07/2020)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailIntervencion=(offerer='Ayuntamiento de Azkoitia')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Administrativo/a de Intervención')+
  field('Puesto','Administrativo/a de Intervención')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C1')+
  field('Titulación','Estar en posesión o haber abonado los derechos para la obtención, del título de Bachiller / Técnico (FP2) o equivalente.')+
  field('Perfil lingüístico','3 preceptivo, con fecha de preceptividad vencida 04/03/2010.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','En el Registro General del Ayuntamiento de Azkoitia (Herriko plaza, s/n, 20720 Azkoitia).')+
  field('Plazo','14/12/2026')+
  field('Bases',`<a href="${gipuzkoaBases}">Bases</a>`)+
  '<a href="https://www.azkoitia.eus">Bases</a><a href="#body_convocatoria">Convocatoria</a><a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Azkoitia'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Título de Bachiller / Técnico (FP2) o equivalente. Acreditar estar en posesión de perfil lingüístico 3 de euskera o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Administrativo/a de Intervención, perteneciente a la escala de Administración General, por el sistema de concurso-oposición, en turno libre. Tasas 20 euros.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'14/12/2026'}</div></div>`+
  (options.links??`<a href="${gipuzkoaBases}">Bases</a> <a href="${boeCall}">Epea/Plazo</a> <a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Azkoitia discovery reads only Azkoitia calls from the official IVAP search',()=>{
  assert.equal(new URL(AZKOITIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(AZKOITIA_IVAP_SEARCH,/Ayuntamiento%20de%20Azkoitia/);
  const listings=parseAzkoitiaSearch(cardIntervencion());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Administrativo/a de Intervención',1,'2026-11-14','2026-12-14'],
  ]);

  const basque=card(
    estructuraUrl,
    'Administrativo/a de Intervención',
    'Administrativo/a de Intervención Ofertante: Azkoitiko Udala (Gipuzkoa) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.equal(parseAzkoitiaSearch(basque).length,1);

  const other=card(
    estructuraUrl,
    'Administrativo/a de Intervención',
    'Administrativo/a de Intervención Ofertante: Ayuntamiento de Azkoitiaondo (Gipuzkoa) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.throws(()=>parseAzkoitiaSearch(other));
});

test('Azkoitia accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAzkoitiaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAzkoitiaSearch('<body>Menú de empleo</body>'));
});

test('Azkoitia maps a structured IVAP call, requirements and official bases',()=>{
  const listing=parseAzkoitiaSearch(cardIntervencion('abierto','14/11/2026 - 14/12/2026'))[0];
  const call=parseAzkoitiaDetail(detailIntervencion(),listing,'2026-11-20T00:00:00Z');
  assert.equal(call.sourceId,'azkoitia');
  assert.equal(call.organization,'Ayuntamiento de Azkoitia');
  assert.equal(call.location,'Azkoitia');
  assert.equal(call.province,'Gipuzkoa');
  assert.equal(call.title,'Administrativo/a de Intervención');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-12-14');
  assert.equal(call.status,'Abierta');
  assert.equal(call.group,'C1');
  assert.match(call.educationText,/Bachiller/i);
  assert.match(call.requirements.join(' '),/PL|Perfil lingüístico 3/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[gipuzkoaBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===estructuraUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.equal(parseAzkoitiaDetail(detailIntervencion(),listing,now).status,'Cerrada');
  assert.throws(()=>parseAzkoitiaDetail(detailIntervencion('Ayuntamiento de Otro'),listing,now));
});

test('Azkoitia keeps card data and omits mismatched legacy detail and documents',()=>{
  const legacyListing=parseAzkoitiaSearch(cardLegacy())[0];
  const mismatched=parseAzkoitiaDetail(legacyDetail({heading:'1 plaza de Administrativo/a de Intervención, en el Ayuntamiento de Azkoitia'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Responsable del Departamento de Cultura');
  assert.equal(mismatched.organization,'Ayuntamiento de Azkoitia');
  assert.equal(mismatched.deadline,'2026-12-11');
  assert.equal(mismatched.status,'Cerrada');
  assert.equal(mismatched.places,null);
  assert.deepEqual(mismatched.documents,[]);
  assert.equal(mismatched.requirements.length,1);
  assert.equal(mismatched.acceptedQualifications.length,0);
  assert.equal(mismatched.topics.length,0);
  assert.throws(()=>parseAzkoitiaDetail(legacyDetail({heading:'1 plaza de Administrativo/a de Intervención, en el Ayuntamiento de Azkoitia',offerer:'Ayuntamiento de Otro'}),legacyListing,now));
});

test('Azkoitia keeps a matching legacy record, reads requirements and upgrades HTTP bases to HTTPS',()=>{
  const legacyListing=parseAzkoitiaSearch(cardLegacyUrbanismo())[0];
  const legacy=parseAzkoitiaDetail(legacyDetail({
    heading:'1 plaza de Técnico/a de Administración General de Urbanismo en el Ayuntamiento de Azkoitia',
    requisitos:'Estar en posesión o haber abonado los derechos para la obtención, del título de Licenciado o Grado, en Derecho, en Ciencias Políticas, Económicas o Empresariales. Euskera: PL4.',
    contenido:'Es objeto de la presente convocatoria la provisión en propiedad, mediante el sistema de concurso-oposición libre de la plaza de Técnico/a de Administración General –Área de Urbanismo–. Tasas 20 euros.',
    plazo:'12/07/2020',
    links:`<a href="${gipuzkoa2020Raw}">Dealdia/Convocatoria</a> <a href="${boe2020}">Epea/Plazo</a> <a href="https://example.com/falsa-bases.pdf">Bases</a>`,
  }),legacyListing,now);
  assert.equal(legacy.title,'1 plaza de Técnico/a de Administración General de Urbanismo en el Ayuntamiento de Azkoitia');
  assert.equal(legacy.places,1);
  assert.equal(legacy.deadline,'2020-07-12');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Licenciado o Grado/i);
  assert.match(legacy.requirements.join(' '),/Tasas 20/i);
  assert.deepEqual(legacy.documents.map(doc=>doc.url).sort(),[gipuzkoa2020,boe2020].sort());
  assert.equal(legacy.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);

  const structured=parseAzkoitiaDetail(detailIntervencion(),parseAzkoitiaSearch(cardIntervencion())[0],now);
  assert.deepEqual(dedupeAzkoitiaCalls([legacy,structured]).map(call=>call.id).length,2);
});

test('Azkoitia dedupes a matching legacy and structured record for the same process',()=>{
  const legacyListing=parseAzkoitiaSearch(cardLegacyUrbanismo())[0];
  const legacy=parseAzkoitiaDetail(legacyDetail({
    heading:'1 plaza de Técnico/a de Administración General de Urbanismo en el Ayuntamiento de Azkoitia',
    requisitos:'Licenciado o Grado en Derecho. Euskera: PL4.',
    contenido:'Una plaza de Técnico/a de Administración General –Área de Urbanismo–.',
    plazo:'12/07/2020',
  }),legacyListing,now);
  const structured=parseAzkoitiaDetail(
    field('¿Quién oferta?','Ayuntamiento de Azkoitia')+
    field('Plaza','Técnico/a de Administración General Urbanismo')+
    field('Nº Plazas','1')+
    field('Grupo','A1')+
    field('Titulación','Licenciado o Grado en Derecho.')+
    field('Perfil lingüístico','PL4.')+
    field('Plazo','12/07/2020')+
    field('Bases',`<a href="${gipuzkoa2020}">Bases</a>`),
    parseAzkoitiaSearch(cardUrbanismo())[0],
    now,
  );
  assert.equal(structured.sourceId,'azkoitia');
  assert.deepEqual(dedupeAzkoitiaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeAzkoitiaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Azkoitia scraper drops a mislabelled legacy duplicate backed by the same official documents',async()=>{
  const pages=new Map<string,string>([
    [AZKOITIA_IVAP_SEARCH,cardIntervencion()+cardLegacy()],
    [estructuraUrl,detailIntervencion()],
    [legacyUrl,legacyDetail({heading:'1 plaza de Administrativo/a de Intervención, en el Ayuntamiento de Azkoitia'})],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  const calls=await scrapeAzkoitia(client,now,message=>warnings.push(message));
  assert.deepEqual(calls.map(call=>[call.sourceUrl,call.title]),[[estructuraUrl,'Administrativo/a de Intervención']]);
  assert.equal(calls[0].places,1);
  assert.deepEqual(calls[0].documents.map(doc=>doc.url),[gipuzkoaBases]);
  assert.deepEqual(warnings,[]);
});

test('Azkoitia marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAzkoitiaSearch(cardIntervencion('sin comenzar','04/01/2027 - 31/01/2027'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  const detail=detailIntervencion().replace('14/12/2026','31/01/2027');
  assert.equal(parseAzkoitiaDetail(detail,listing,now).status,'Próximamente');
  assert.equal(parseAzkoitiaDetail(detail,listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAzkoitiaDetail(detail,listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Azkoitia scraper accepts the explicit empty IVAP result and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==AZKOITIA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAzkoitia(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [AZKOITIA_IVAP_SEARCH,cardIntervencion()+'<a href="?r01kPgCmd=2">2</a>'],
    [estructuraUrl,detailIntervencion()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeAzkoitia(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[
    ['Administrativo/a de Intervención',1,'Cerrada'],
  ]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});

test('Azkoitia scraper is registered as a recurring official source and inventory reflects the connected search',()=>{
  assert.ok(recurringSourceIds.includes('azkoitia'));
  assert.equal(sources.find(source=>source.id==='azkoitia')?.url,AZKOITIA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number}}>;
  const entry=entries.find(item=>item.id==='municipality-azkoitia');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('azkoitia'));
  assert.equal(entry?.officialEmploymentUrl,AZKOITIA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['azkoitia']);
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,10);
});
