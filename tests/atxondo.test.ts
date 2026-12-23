import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ATXONDO_IVAP_SEARCH,parseAtxondoSearch,parseAtxondoDetail,dedupeAtxondoCalls,scrapeAtxondo} from '../scripts/scrapers/atxondo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const structured2022Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/atxondo_aux_adminis/es_def/index.shtml';
const legacy2026Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1779432642393/es_def/index.shtml';
const legacy2022Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1659083203035/es_def/index.shtml';
const legacy2023Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1687937536181/es_def/index.shtml';
const bases2022='https://www.ivap.euskadi.eus/contenidos/empleo_publico/atxondo_aux_adminis/es_def/adjuntos/Bases_Atxondo_Aux_Adminis.pdf';
const bob2026='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/05/15/II-2599_cas.pdf';
const rawBob2026='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2026/05/15/II-2599_cas.pdf#page=2';
const bob2022='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/08/11/II-3682_cas.pdf';
const rawBob2022='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/08/11/II-3682_cas.pdf#page=3';
const bob2023='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2023/06/26/II-2951_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardStructured=(state='cerrado')=>card(
  structured2022Url,
  'Auxiliar Administrativo/a',
  `Auxiliar Administrativo/a Ofertante: Ayuntamiento de Atxondo (Atxondo - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (30/07/2022 - 18/08/2022)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES (PDF, 705 KB)`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/atxondo_aux_adminis/es_def/adjuntos/Bases_Atxondo_Aux_Adminis.pdf">BASES (PDF, 705 KB)</a></div>`,
);

const cardLegacy2026=()=>card(
  legacy2026Url,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo Ofertante: Ayuntamiento de Atxondo (Atxondo - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (22/05/2026 - 19/06/2026)',
);

const cardLegacy2022=()=>card(
  legacy2022Url,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo Ofertante: Ayuntamiento de Atxondo (Atxondo - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (29/07/2022 - 01/09/2022)',
);

const cardLegacy2023=()=>card(
  legacy2023Url,
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo',
  '1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo Ofertante: Ayuntamiento de Atxondo (Atxondo - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (28/06/2023 - 24/07/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const legacyField=(label:string,value:string)=>
  `<div class="bloqueInfo"><div class="cabecera">${label}:</div><div class="info">${value}</div></div>`;

const detailStructured=(offerer='Ayuntamiento de Atxondo',bases=bases2022)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar Administrativo/a')+
  field('Puesto','Auxiliar Administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Grupo','C2')+
  field('Titulación','Hallarse en posesión del título de graduado en Educación Secundaria Obligatoria o de Educación General Básica, así como el título de formación profesional en primer grado o equivalentes.')+
  field('Perfil lingüístico','Hallarse en posesión del nivel C1 del Marco Común Europeo de Referencia para las Lenguas o Certificado Oficial del I.V.A.P.')+
  field('Otros requisitos','Tener la nacionalidad española o de un Estado miembro de la Unión Europea.')+
  field('Presencial','La presentación de solicitudes podrá realizarse en el Registro General de este Ayuntamiento.')+
  field('Bases',`<a href="${bases}">BASES (PDF, 705 KB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detailLegacy=(options:{heading?:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;linkTitle?:string;link?:string})=>
  `<div id="divContenido"><h3>${options.heading??'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo'}</h3>`+
  legacyField('Convoca',options.offerer??'Ayuntamiento de Atxondo')+
  legacyField('Requisitos',options.requisitos??'Estar en posesión del título de Bachiller o Técnico, Euskera: C1.')+
  legacyField('Contenido',options.contenido??'Una plaza de Administrativo, perteneciente a la escala de Administración General, subescala Administrativa, por el sistema de concurso-oposición, en turno libre.')+
  legacyField('Plazo',options.plazo??'19/06/2026')+
  `<div class="bloqueAttach"><a href="${options.link??rawBob2026}">${options.linkTitle??'Convocatoria/Bases'}</a> <a href="https://example.com/falsa-bases.pdf">Bases</a></div></div>`;

test('Atxondo discovery reads only Atxondo calls from the official IVAP search',()=>{
  assert.equal(new URL(ATXONDO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ATXONDO_IVAP_SEARCH,/Ayuntamiento%20de%20Atxondo/);
  const listings=parseAtxondoSearch(cardStructured());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Auxiliar Administrativo/a',1,'2022-07-30','2022-08-18'],
  ]);

  const basque=card(
    legacy2026Url,
    'Administrari laguntzailea',
    'Administrari laguntzailea Ofertante: Atxondoko Udala (Atxondo - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseAtxondoSearch(basque).length,1);

  const other=card(
    legacy2026Url,
    '1 plaza de auxiliar administrativo/a',
    '1 plaza de auxiliar administrativo/a Ofertante: Ayuntamiento de Atxondon (Atxondo - Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseAtxondoSearch(other));
});

test('Atxondo accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseAtxondoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseAtxondoSearch('<body>Menú de empleo</body>'));
});

test('Atxondo maps the structured call with its official bases and Presencial requirements',()=>{
  const listing=parseAtxondoSearch(cardStructured())[0];
  const call=parseAtxondoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'atxondo');
  assert.equal(call.organization,'Ayuntamiento de Atxondo');
  assert.equal(call.location,'Atxondo');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Auxiliar Administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.equal(call.deadline,'2022-08-18');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Educación Secundaria Obligatoria/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bases2022,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===structured2022Url||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseAtxondoDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Atxondo reads legacy generic records, upgrades HTTP BOB links and strips fragments',()=>{
  const listing=parseAtxondoSearch(cardLegacy2026())[0];
  const call=parseAtxondoDetail(detailLegacy({}),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Atxondo');
  assert.equal(call.title,'1 plaza de auxiliar administrativo/a en el Ayuntamiento de Atxondo');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2026-06-19');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Bachiller/i);
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.match(call.requirements.join(' '),/Euskera: C1/i);
  assert.match(call.requirements.join(' '),/Una plaza de Administrativo/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2026,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseAtxondoDetail(detailLegacy({offerer:'Ayuntamiento de Otro'}),listing,now));
});

test('Atxondo dedupes the 2022 legacy and structured records but keeps a distinct 2023 call',()=>{
  const structured=parseAtxondoDetail(detailStructured(),parseAtxondoSearch(cardStructured())[0],now);
  const legacyListing=parseAtxondoSearch(cardLegacy2022())[0];
  const legacy=parseAtxondoDetail(detailLegacy({
    requisitos:'Título de graduado en Educación Secundaria Obligatoria o de Educación General Básica, así como el título de formación profesional en primer grado o equivalentes. Perfil Lingüístico 3 o superior. Estar en posesión de IT Txartelas de Word Avanzado, Excell Avanzado y Outlook.',
    contenido:'Proceso selectivo que se convoca por el sistema de acceso libre, mediante Concurso-Oposición, para la provisión de 1 plaza de Auxiliar Administrativo (funciones de auxiliar de Biblioteca y Juzgado de Paz).',
    plazo:'01/09/2022',
    linkTitle:'Convocatoria',
    link:rawBob2022,
  }),legacyListing,now);
  assert.equal(legacy.deadline,'2022-09-01');
  assert.equal(legacy.places,1);
  assert.deepEqual(legacy.documents.map(doc=>[doc.url,doc.kind]),[[bob2022,'bases']]);
  assert.deepEqual(dedupeAtxondoCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeAtxondoCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const legacy2023=parseAtxondoDetail(detailLegacy({
    plazo:'24/07/2023',
    linkTitle:'Convocatoria',
    link:bob2023,
  }),parseAtxondoSearch(cardLegacy2023())[0],now);
  assert.equal(legacy2023.deadline,'2023-07-24');
  assert.equal(dedupeAtxondoCalls([structured,legacy2023]).length,2);
});

test('Atxondo marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseAtxondoSearch(cardStructured('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseAtxondoDetail(detailStructured(),listing,now).status,'Próximamente');
  assert.equal(parseAtxondoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseAtxondoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Atxondo scraper accepts IVAP explicit empty results without detail requests',async()=>{
  const pages=new Map<string,string>([
    [ATXONDO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeAtxondo(client,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);
});

test('Atxondo scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('atxondo'));
  assert.equal(sources.find(source=>source.id==='atxondo')?.url,ATXONDO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-atxondo');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('atxondo'));
  assert.equal(entry?.officialEmploymentUrl,ATXONDO_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['atxondo']);
});
