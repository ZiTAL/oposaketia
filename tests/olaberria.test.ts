import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OLABERRIA_IVAP_SEARCH,parseOlaberriaSearch,parseOlaberriaDetail,dedupeOlaberriaCalls,scrapeOlaberria} from '../scripts/scrapers/olaberria';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const adminUrl='https://www.ivap.euskadi.eus/empleo_publico/administrativoa-de-administracion-general/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const multitaskUrl='https://www.ivap.euskadi.eus/empleo_publico/oficial-de-cometidos-multiples/olaberria/webivap00-a3lanesk/es/';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-de-olaberria/webivap00-a3lanesk/es/';
const adminBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/olaberria_administraria/es_def/Oinarriak_Olaberria_Administraria.pdf';
const adminCorrection='https://www.ivap.euskadi.eus/contenidos/empleo_publico/olaberria_administraria/es_def/Oinarriak_Olaberria_zuzenketa_Administraria.pdf';
const adminTemario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/olaberria_administraria/es_def/Gaitegia_Olaberria_Administraria.pdf';
const multicomBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/olaberria_ofi_com_mul/es_def/adjuntos/Olaberria_ofi_com_mul.pdf';
const juezBases='https://ssl4.gipuzkoa.net/castell/bog/2013/06/06/c1305616.pdf';
const juezBasesHttp='http://ssl4.gipuzkoa.net/castell/bog/2013/06/06/c1305616.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='cerrado',window='13/04/2021 - 10/05/2021')=>card(
  adminUrl,
  'Administrativo/a de Administración General',
  `Administrativo/a de Administración General Ofertante: Ayuntamiento de Olaberria (Olaberria - Gipuzkoa) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${adminBases}">BASES (PDF, 193 KB)</a><a href="${adminCorrection}">BASES CORRECCION (PDF, 69 KB)</a></div>`,
);

const cardMultitask=()=>card(
  multitaskUrl,
  'Oficial de Cometidos Múltiples',
  'Oficial de Cometidos Múltiples Ofertante: Ayuntamiento de Olaberria (Olaberria - Gipuzkoa) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (31/01/2024 - 27/02/2024) BASES',
  `<div class="r01srItemMetaData"><a href="${multicomBases}">BASES (PDF, 698 KB)</a></div>`,
);

const cardJuez=()=>card(
  juezUrl,
  'Juez de Paz titular y sustituto de Olaberria',
  'Juez de Paz titular y sustituto de Olaberria Ofertante: AYUNTAMIENTO DE OLABERRIA (Gipuzkoa) Nº Plazas: 2 Plazo de inscripción cerrado (07/06/2013 - 21/06/2013) BASES',
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Administrativo/a de Administración General en el Ayuntamiento de Olaberria',
  '1 plaza de Administrativo/a de Administración General en el Ayuntamiento de Olaberria Ofertante: Ayuntamiento de Olaberria (Olaberria - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (13/04/2021 - 10/05/2021)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailAdmin=()=>
  field('¿Quién oferta?','Ayuntamiento de Olaberria')+
  field('Plaza','Administrativo/a de Administración General')+
  field('Puesto','Administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C1')+
  field('Titulación','Titulación: Bachiller, Técnico de Formación Profesional o titulaciones equivalentes conforme a la normativa que es de aplicación.')+
  field('Perfil lingüístico','Perfil lingüístico: 3, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General del Ayuntamiento de Olaberria durante 20 días hábiles a partir del día siguiente a la publicación del anuncio en el BOE.')+
  field('Plazo','10/05/2021')+
  field('Bases',`<a href="${adminBases}">Bases</a><a href="${adminTemario}">Temario</a>`)+
  `<a href="${adminCorrection}">Bases</a><a href="https://www.olaberria.eus">Bases</a><a href="#body_convocatoria">Convocatoria</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`;

const detailMultitask=()=>
  field('¿Quién oferta?','Ayuntamiento de Olaberria')+
  field('Plaza','Oficial de Cometidos Múltiples')+
  field('Titulación','Graduado en educación secundaria obligatoria o titulaciones equivalentes.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, con fecha de preceptividad 01-01-2022.')+
  field('Otros requisitos','Estar en posesión del permiso de conducción B en vigor.')+
  field('Plazo','27/02/2024')+
  field('Bases',`<a href="${multicomBases}">Bases</a>`);

const detailJuez=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE OLABERRIA')+
  field('Plaza','Juez de Paz titular y sustituto de Olaberria')+
  field('Nº Plazas','2')+
  field('Otros requisitos','Condiciones de capacidad y compatibilidad.')+
  field('Presencial','Se abre un plazo de quince días naturales desde la publicación en el Boletín Oficial de Gipuzkoa.')+
  field('Plazo','21/06/2013')+
  `<a href="${juezBasesHttp}">Bases</a> <a href="https://example.com/falsa.pdf">Bases</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Olaberria'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Título de Bachiller o Técnico de Formación Profesional.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Administrativo/a de Administración General por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'10/05/2021'}</div></div>`+
  (options.links??`<a href="${adminBases}">Bases</a> <a href="${adminTemario}">Temario</a> <a href="https://example.com/falsa-bases.pdf">Bases</a>`)+
  '</div>';

test('Olaberria discovery reads only Olaberria calls from the official IVAP search',()=>{
  assert.equal(new URL(OLABERRIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(OLABERRIA_IVAP_SEARCH,/Ayuntamiento%20de%20Olaberria/);
  const listings=parseOlaberriaSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Administrativo/a de Administración General',1,'2021-04-13','2021-05-10'],
  ]);

  const all=parseOlaberriaSearch(cardMultitask()+cardAdmin()+cardJuez());
  assert.deepEqual(all.map(listing=>[listing.title,listing.places,listing.deadline]),[
    ['Oficial de Cometidos Múltiples',null,'2024-02-27'],
    ['Administrativo/a de Administración General',1,'2021-05-10'],
    ['Juez de Paz titular y sustituto de Olaberria',2,'2013-06-21'],
  ]);

  const basque=card(
    adminUrl,
    'Administrativo/a de Administración General',
    'Administrativo/a de Administración General Ofertante: Olaberriko Udala (Gipuzkoa) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.equal(parseOlaberriaSearch(basque).length,1);

  const other=card(
    adminUrl,
    'Administrativo/a de Administración General',
    'Administrativo/a de Administración General Ofertante: Ayuntamiento de Olaberriaondo (Gipuzkoa) Nº Plazas: 1 Plazo de inscripción abierto (22/12/2026 - 22/01/2027)',
  );
  assert.throws(()=>parseOlaberriaSearch(other));
});

test('Olaberria accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseOlaberriaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOlaberriaSearch('<body>Menú de empleo</body>'));
});

test('Olaberria maps a structured IVAP call, requirements and official documents',()=>{
  const listing=parseOlaberriaSearch(cardAdmin('abierto','13/04/2021 - 10/05/2021'))[0];
  const call=parseOlaberriaDetail(detailAdmin(),listing,'2021-04-20T00:00:00Z');
  assert.equal(call.sourceId,'olaberria');
  assert.equal(call.organization,'Ayuntamiento de Olaberria');
  assert.equal(call.location,'Olaberria');
  assert.equal(call.province,'Gipuzkoa');
  assert.equal(call.title,'Administrativo/a de Administración General');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2021-05-10');
  assert.equal(call.status,'Abierta');
  assert.equal(call.group,'C1');
  assert.match(call.educationText,/Bachiller/i);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 3/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [adminBases,'bases'],
    [adminCorrection,'bases'],
    [adminTemario,'temario'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===adminUrl),false);
  assert.equal(parseOlaberriaDetail(detailAdmin(),listing,now).status,'Cerrada');
  assert.throws(()=>parseOlaberriaDetail(detailAdmin().replace('Ayuntamiento de Olaberria','Ayuntamiento de Otro'),listing,now));
});

test('Olaberria maps the historical multitask and 2013 justice-of-peace records and upgrades HTTP bases',()=>{
  const multitask=parseOlaberriaDetail(detailMultitask(),parseOlaberriaSearch(cardMultitask())[0],now);
  assert.equal(multitask.title,'Oficial de Cometidos Múltiples');
  assert.equal(multitask.places,null);
  assert.equal(multitask.deadline,'2024-02-27');
  assert.equal(multitask.status,'Cerrada');
  assert.match(multitask.educationText,/secundaria obligatoria/i);
  assert.match(multitask.requirements.join(' '),/conducción B/i);
  assert.deepEqual(multitask.documents.map(doc=>doc.url),[multicomBases]);

  const juez=parseOlaberriaDetail(detailJuez(),parseOlaberriaSearch(cardJuez())[0],now);
  assert.equal(juez.organization,'Ayuntamiento de Olaberria');
  assert.equal(juez.title,'Juez de Paz titular y sustituto de Olaberria');
  assert.equal(juez.places,2);
  assert.equal(juez.deadline,'2013-06-21');
  assert.equal(juez.status,'Cerrada');
  assert.match(juez.requirements.join(' '),/quince días naturales/i);
  assert.deepEqual(juez.documents.map(doc=>doc.url),[juezBases]);
});

test('Olaberria keeps card data without detail documents for mismatched legacy records',()=>{
  const legacyListing=parseOlaberriaSearch(cardLegacy())[0];
  const mismatched=parseOlaberriaDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Olaberria'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Administrativo/a de Administración General en el Ayuntamiento de Olaberria');
  assert.equal(mismatched.organization,'Ayuntamiento de Olaberria');
  assert.equal(mismatched.deadline,'2021-05-10');
  assert.equal(mismatched.status,'Cerrada');
  assert.equal(mismatched.places,null);
  assert.deepEqual(mismatched.documents,[]);
  assert.equal(mismatched.acceptedQualifications.length,0);
  assert.equal(mismatched.topics.length,0);
  assert.throws(()=>parseOlaberriaDetail(legacyDetail({heading:'1 plaza de Administrativo/a de Administración General',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseOlaberriaDetail(legacyDetail({heading:'1 plaza de Administrativo/a de Administración General en el Ayuntamiento de Olaberria'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Bachiller/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url).sort(),[adminBases,adminTemario].sort());
});

test('Olaberria dedupes a matching legacy and structured record for the same process',()=>{
  const legacy=parseOlaberriaDetail(
    legacyDetail({heading:'1 plaza de Administrativo/a de Administración General en el Ayuntamiento de Olaberria'}),
    parseOlaberriaSearch(cardLegacy())[0],
    now,
  );
  const structured=parseOlaberriaDetail(detailAdmin(),parseOlaberriaSearch(cardAdmin())[0],now);
  assert.deepEqual(dedupeOlaberriaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeOlaberriaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Olaberria marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseOlaberriaSearch(cardAdmin('sin comenzar','04/01/2027 - 31/01/2027'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  const detail=detailAdmin().replace('10/05/2021','31/01/2027');
  assert.equal(parseOlaberriaDetail(detail,listing,now).status,'Próximamente');
  assert.equal(parseOlaberriaDetail(detail,listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOlaberriaDetail(detail,listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Olaberria scraper accepts the explicit empty IVAP result and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(url!==OLABERRIA_IVAP_SEARCH)throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeOlaberria(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [OLABERRIA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [adminUrl,detailAdmin()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeOlaberria(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[
    ['Administrativo/a de Administración General',1,'Cerrada'],
  ]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});

test('Olaberria scraper is registered as a recurring official source and inventory reflects the connected search',()=>{
  assert.ok(recurringSourceIds.includes('olaberria'));
  assert.equal(sources.find(source=>source.id==='olaberria')?.url,OLABERRIA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string;ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean}}>;
  const entry=entries.find(item=>item.id==='municipality-olaberria');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['olaberria-multitask-2024','olaberria']);
  assert.equal(entry?.officialEmploymentUrl,OLABERRIA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['olaberria']);
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,3);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
});
