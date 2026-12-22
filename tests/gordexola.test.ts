import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GORDEXOLA_IVAP_SEARCH,parseGordexolaSearch,parseGordexolaDetail,dedupeGordexolaCalls} from '../scripts/scrapers/gordexola';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1656497904844/es_def/index.shtml';
const adminUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-de-administracion-general/webivap00-a3lanesk/es/';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-gordexola/webivap00-a3lanesk/es/';
const tecnicoUrl='https://www.ivap.euskadi.eus/empleo_publico/plazapuesto-de-tecnico-medio-diplomado-en-administracion-financiera/webivap00-a3lanesk/es/';
const boeUrl='https://www.boe.es/boe/dias/2022/06/24/pdfs/BOE-A-2022-10468.pdf';
const basesBizkaia='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/04/22/II-1596_cas.pdf?hash=1a1680cce3dc0b92416774ec7f8d8d3f';
const modBizkaia='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/06/06/II-2550_cas.pdf?hash=b44ed7b51ab65ac06bd053cc73ad16f2';
const ivapBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_Gordezola_Auxiliar_Administrativa.pdf';
const ivapMod='https://www.ivap.euskadi.eus/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_modificacion_Gordexola_Auxiliar_Administrativa.pdf';
const rawJuezBases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/01/20170111a007.pdf#page=52';
const juezBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/01/20170111a007.pdf';
const rawTecnicoBases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/10/20151002a190.pdf#page=20';
const tecnicoBases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/10/20151002a190.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const legacyCard=()=>card(
  legacyUrl,
  'Una plaza de auxiliar administrativo y creación de bolsa de trabajo en Gordexola',
  'Una plaza de auxiliar administrativo y creación de bolsa de trabajo en Gordexola Ofertante: Ayuntamiento de Gordexola (Gordexola - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (29/06/2022 - 22/07/2022)',
);

const adminCard=(state='cerrado')=>card(
  adminUrl,
  'Auxiliar de Administración General',
  `Auxiliar de Administración General Ofertante: Ayuntamiento de Gordexola (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (27/06/2022 - 22/07/2022)':state==='abierto'?'Plazo de inscripción abierto (27/06/2022 - 22/07/2022)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES (PDF, 638 KB)BASES MODIFICACION (PDF, 146 KB)`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_Gordezola_Auxiliar_Administrativa.pdf">BASES (PDF, 638 KB)</a><a href="/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_modificacion_Gordexola_Auxiliar_Administrativa.pdf">BASES MODIFICACION (PDF, 146 KB)</a></div>`,
);

const juezCard=()=>card(
  juezUrl,
  'Juez de Paz titular y suplente en Gordexola',
  'Juez de Paz titular y suplente en Gordexola Ofertante: AYUNTAMIENTO DE GORDEXOLA (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (12/01/2017 - 01/02/2017) BASES',
);

const tecnicoCard=()=>card(
  tecnicoUrl,
  'Plaza/puesto de Técnico Medio Diplomado en Administración Financiera.',
  'Plaza/puesto de Técnico Medio Diplomado en Administración Financiera. Ofertante: AYUNTAMIENTO DE GORDEXOLA (Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o interina/o Plazo de inscripción cerrado (03/10/2015 - 22/10/2015) BASES',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const legacyDetailHtml=(options:{heading?:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string}={})=>
  `<div id="divContenido"><h3>${options.heading??'Una plaza de auxiliar administrativo/a y creación de bolsa de trabajo en Gordexola'}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Gordexola'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Ser español/a o cumplir los requisitos de acceso. Tener cumplidos los 16 años. Graduado/a en Educación Secundaria Obligatoria o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Concurso oposición libre para una plaza de auxiliar administrativo/a de administración general y creación de una bolsa de trabajo.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'22/07/2022'}</div></div>`+
  `<div class="bloqueAttach">${options.links??`<a href="${boeUrl}">Anuncio</a><a href="${basesBizkaia}">Bases</a><a href="${modBizkaia}">Modificación de las bases del concurso oposición</a>`}</div></div>`;

const adminDetailHtml=(offerer='Ayuntamiento de Gordexola')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar de Administración General')+
  field('Puesto','Auxiliar de Administración General')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Grupo','C2')+
  field('Titulación','Estar en posesión del título de Graduado/a en Educación Secundaria Obligatoria o equivalente.')+
  field('Perfil lingüístico','PL 3 (C 1)')+
  field('Bases',`<a href="/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_Gordezola_Auxiliar_Administrativa.pdf">BASES (PDF, 638 KB)</a><a href="/contenidos/empleo_publico/gordexola_aux_admn/es_def/adjuntos/Bases_modificacion_Gordexola_Auxiliar_Administrativa.pdf">BASES MODIFICACION (PDF, 146 KB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const juezDetailHtml=(offerer='AYUNTAMIENTO DE GORDEXOLA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y suplente en Gordexola')+
  field('Puesto','Juez de Paz: Titular y suplente')+
  field('Nº Plazas','2')+
  field('Presencial','Se abre un plazo de quince (15) días hábiles, desde la publicación del presente en el Boletín Oficial de Bizkaia.')+
  field('Bases',`<a href="${rawJuezBases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const tecnicoDetailHtml=(offerer='AYUNTAMIENTO DE GORDEXOLA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Plaza/puesto de Técnico Medio Diplomado en Administración Financiera.')+
  field('Puesto','Técnico Medio Diplomado en Administración Financiera')+
  field('Nº Plazas','1')+
  field('Grupo','A2')+
  field('Perfil lingüístico','La plaza convocada tiene establecido perfil lingüístico 3 preceptivo (fecha de preceptividad 1999).')+
  field('Bases',`<a href="${rawTecnicoBases}">Funciones</a><a href="${rawTecnicoBases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

test('Gordexola discovery reads only Gordexola calls from the official IVAP search',()=>{
  assert.equal(new URL(GORDEXOLA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(decodeURIComponent(GORDEXOLA_IVAP_SEARCH),/Ayuntamiento de Gordexola/);
  const listings=parseGordexolaSearch(legacyCard()+adminCard()+juezCard()+tecnicoCard());
  assert.equal(listings.length,4);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Una plaza de auxiliar administrativo y creación de bolsa de trabajo en Gordexola',null,'2022-06-29','2022-07-22'],
    ['Auxiliar de Administración General',1,'2022-06-27','2022-07-22'],
    ['Juez de Paz titular y suplente en Gordexola',2,'2017-01-12','2017-02-01'],
    ['Plaza/puesto de Técnico Medio Diplomado en Administración Financiera.',1,'2015-10-03','2015-10-22'],
  ]);
  assert.deepEqual(listings[1].documents.map(document=>document.url),[ivapBases,ivapMod]);

  const basque=card(tecnicoUrl,'Limpiador/a','Limpiador/a Ofertante: Gordexolako Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES');
  assert.equal(parseGordexolaSearch(basque).length,1);

  const other=card(tecnicoUrl,'Limpiador/a','Limpiador/a Ofertante: Ayuntamiento de Otro (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES');
  assert.throws(()=>parseGordexolaSearch(other));
});

test('Gordexola accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseGordexolaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGordexolaSearch('<body>Menú de empleo</body>'));
});

test('Gordexola maps the legacy 2022 record with its heading, requirements, deadline and official PDFs',()=>{
  const listing=parseGordexolaSearch(legacyCard())[0];
  const call=parseGordexolaDetail(legacyDetailHtml(),listing,now);
  assert.equal(call.sourceId,'gordexola');
  assert.equal(call.organization,'Ayuntamiento de Gordexola');
  assert.equal(call.location,'Gordexola');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Una plaza de auxiliar administrativo/a y creación de bolsa de trabajo en Gordexola');
  assert.equal(call.deadline,'2022-07-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Graduado\/a en Educación Secundaria/i);
  assert.match(call.requirements.join(' '),/bolsa de trabajo/i);
  assert.deepEqual(call.documents.map(document=>document.url).sort(),[basesBizkaia,boeUrl,modBizkaia].sort());
  assert.equal(call.documents.some(document=>document.url===legacyUrl),false);
  assert.throws(()=>parseGordexolaDetail(legacyDetailHtml({heading:'Auxiliar administrativo/a',offerer:'Ayuntamiento de Otro'}),listing,now));
});

test('Gordexola maps the structured 2022 administrative post with its IVAP-hosted bases',()=>{
  const listing=parseGordexolaSearch(adminCard())[0];
  const call=parseGordexolaDetail(adminDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gordexola');
  assert.equal(call.title,'Auxiliar de Administración General');
  assert.equal(call.category,'Administración');
  assert.equal(call.deadline,'2022-07-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'C2');
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/PL 3/i);
  assert.equal(call.documents.some(document=>document.url===ivapBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===ivapMod&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===adminUrl),false);
  assert.throws(()=>parseGordexolaDetail(adminDetailHtml('Ayuntamiento de Otro'),listing,now));
});

test('Gordexola maps the 2017 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseGordexolaSearch(juezCard())[0];
  const call=parseGordexolaDetail(juezDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gordexola');
  assert.equal(call.title,'Juez de Paz titular y suplente en Gordexola');
  assert.equal(call.deadline,'2017-02-01');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.equal(call.documents.some(document=>document.url===juezBases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url.startsWith('http:')),false);
  assert.equal(call.documents.some(document=>document.url===juezUrl),false);
  assert.throws(()=>parseGordexolaDetail(juezDetailHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Gordexola maps the 2015 finance technician call and skips the duplicate Funciones link',()=>{
  const listing=parseGordexolaSearch(tecnicoCard())[0];
  const call=parseGordexolaDetail(tecnicoDetailHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gordexola');
  assert.equal(call.title,'Plaza/puesto de Técnico Medio Diplomado en Administración Financiera.');
  assert.equal(call.deadline,'2015-10-22');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.group,'A2');
  assert.match(call.requirements.join(' '),/perfil lingüístico 3 preceptivo/i);
  assert.equal(call.documents.filter(document=>document.url===tecnicoBases).length,1);
  assert.equal(call.documents.some(document=>document.title==='BASES'&&document.url===tecnicoBases),true);
  assert.equal(call.documents.some(document=>document.title==='Funciones'),false);
  assert.equal(call.documents.some(document=>document.url.startsWith('http:')),false);
});

test('Gordexola dedupes the legacy and structured 2022 records and keeps distinct posts separate',()=>{
  const legacy=parseGordexolaDetail(legacyDetailHtml(),parseGordexolaSearch(legacyCard())[0],now);
  const admin=parseGordexolaDetail(adminDetailHtml(),parseGordexolaSearch(adminCard())[0],now);
  const juez=parseGordexolaDetail(juezDetailHtml(),parseGordexolaSearch(juezCard())[0],now);
  const tecnico=parseGordexolaDetail(tecnicoDetailHtml(),parseGordexolaSearch(tecnicoCard())[0],now);
  assert.deepEqual(dedupeGordexolaCalls([legacy,admin,juez,tecnico]).map(call=>call.id),[admin.id,juez.id,tecnico.id]);
  assert.deepEqual(dedupeGordexolaCalls([admin,legacy,juez,tecnico]).map(call=>call.id),[admin.id,juez.id,tecnico.id]);
});

test('Gordexola marks a future IVAP window as upcoming and an open one as open',()=>{
  const future=parseGordexolaSearch(adminCard('sin comenzar'))[0];
  assert.equal(future.deadline,'2027-01-31');
  assert.equal(future.startDate,'2027-01-04');
  assert.equal(parseGordexolaDetail(adminDetailHtml(),future,now).status,'Próximamente');
  assert.equal(parseGordexolaDetail(adminDetailHtml(),future,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGordexolaDetail(adminDetailHtml(),future,'2027-02-04T00:00:00Z').status,'Cerrada');

  const open=parseGordexolaSearch(adminCard('abierto'))[0];
  assert.equal(parseGordexolaDetail(adminDetailHtml(),open,'2022-07-01T00:00:00Z').status,'Abierta');
});

test('Gordexola scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('gordexola'));
  assert.equal(sources.find(source=>source.id==='gordexola')?.url,GORDEXOLA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-gordexola');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gordexola'));
  assert.equal(entry?.officialEmploymentUrl,GORDEXOLA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['gordexola']);
});
