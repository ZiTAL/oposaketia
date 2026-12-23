import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SANTURTZI_IVAP_SEARCH,parseSanturtziSearch,parseSanturtziDetail,dedupeSanturtziCalls} from '../scripts/scrapers/santurtzi';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const call2023Url='https://www.ivap.euskadi.eus/empleo_publico/procesos-selectivos-de-estabilizacion-de-empleo-temporal/santurtzi/abendua/webivap00-a3lanesk/es/';
const call2020Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/santurtzi_trab_soci/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1606809173347/es_def/index.shtml';
const call2014Url='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-del-municipio-de-santurtzi/webivap00-a3lanesk/es/';
const bases2023='https://www.ivap.euskadi.eus/contenidos/empleo_publico/santurtzi_batzuk_2023_12_25/es_def/adjuntos/Santurtzi_batzuk.pdf';
const bases2020='https://www.ivap.euskadi.eus/contenidos/empleo_publico/santurtzi_trab_soci/es_def/adjuntos/Bases_Santurtzi_TrabajadorSocial.pdf';
const bob2020mod='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2020/11/18/II-3721_cas.pdf';
const boe2020='https://www.boe.es/boe/dias/2020/12/01/pdfs/BOE-A-2020-15356.pdf';
const rawBob2014='http://www.bizkaia.net/lehendakaritza/Bao_bob/2014/05/20140528a100.pdf#page=235';
const bob2014='https://www.bizkaia.net/lehendakaritza/Bao_bob/2014/05/20140528a100.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const card2023=(state='cerrado')=>card(
  call2023Url,
  'procesos selectivos de estabilización de empleo temporal',
  `procesos selectivos de estabilización de empleo temporal Ofertante: Ayuntamiento de Santurtzi (Santurtzi - Bizkaia) Nº Plazas: 0 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado':'Plazo sin comenzar'}&nbsp;(26/12/2023&nbsp;-&nbsp;23/01/2024) BASES (PDF, 2 MB)`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/santurtzi_batzuk_2023_12_25/es_def/adjuntos/Santurtzi_batzuk.pdf">BASES (PDF, 2 MB)</a></div>`,
);

const card2020=()=>card(
  call2020Url,
  'Trabajador/a Social',
  'Trabajador/a Social Ofertante: Ayuntamiento de Santurtzi (Santurtzi - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado&nbsp;(02/12/2020&nbsp;-&nbsp;31/12/2020) BASES (PDF, 666 KB)',
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/santurtzi_trab_soci/es_def/adjuntos/Bases_Santurtzi_TrabajadorSocial.pdf">BASES (PDF, 666 KB)</a></div>`,
);

const card2014=()=>card(
  call2014Url,
  'Juez de Paz Titular y Sustituto del municipio de Santurtzi.',
  'Juez de Paz Titular y Sustituto del municipio de Santurtzi. Ofertante: AYUNTAMIENTO DE SANTURTZI (Santurtzi - Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado&nbsp;(29/05/2014&nbsp;-&nbsp;07/06/2014) BASES',
  `<div class="r01srItemMetaData"><a href="${rawBob2014}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detail2023Html=(offerer='Ayuntamiento de Santurtzi',bases=bases2023)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','procesos selectivos de estabilización de empleo temporal')+
  field('Distribución de plazas','Personal funcionarioUna plaza de Técnico/a Superior.Una plaza de Delineante.Una plaza de Operario/a.Personal laboralUna plaza de Profesor/a de Música.')+
  field('Presencial','En la oficina de registro y Servicio de Atención Ciudadana del Ayuntamiento de Santurtzi, sito en la Avenida Murrieta, 6.')+
  field('Bases',`<a href="${bases}">BASES (PDF, 2 MB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detail2020Html=()=>
  field('¿Quién oferta?','Ayuntamiento de Santurtzi')+
  field('Plaza','Trabajador/a Social')+
  field('Puesto','Técnico/a Medio')+
  field('Nº Plazas','1')+
  field('Titulación','Grado o Diplomatura en Trabajo Social.')+
  field('Perfil lingüístico','Perfil lingüístico 3 no preceptivo.')+
  field('Otros requisitos','Tener la nacionalidad española y no haber sido separado/a del servicio.')+
  field('Presencial','Se presentarán en el Registro General del Ayuntamiento de Santurtzi.')+
  field('Bases','<a href="/contenidos/empleo_publico/santurtzi_trab_soci/es_def/adjuntos/Bases_Santurtzi_TrabajadorSocial.pdf">BASES (PDF, 666 KB)</a>');

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>Plaza de trabajador/a social en el Ayuntamiento de Santurtzi</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">Ayuntamiento de Santurtzi</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Grado o diplomatura en Trabajo Social. Euskera: PL3.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">Trabajador/a Social.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">31/12/2020</div></div>'+
  `<div class="bloqueAttach"><a href="${bob2020mod}">Modificación de las bases</a><a href="${boe2020}">Epea / Plazo</a></div></div>`;

const detail2014Html=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE SANTURTZI')+
  field('Plaza','Juez de Paz Titular y Sustituto del municipio de Santurtzi.')+
  field('Puesto','Juez de Paz')+
  field('Nº Plazas','2')+
  field('Presencial','Los interesados pueden presentar sus solicitudes en el plazo de diez días siguientes a la publicación del expresado anuncio en el Diario Oficial.')+
  field('Bases',`<a href="${rawBob2014}">BASES</a>`)+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

test('Santurtzi discovery reads only Santurtzi calls from the official IVAP search',()=>{
  assert.equal(new URL(SANTURTZI_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(SANTURTZI_IVAP_SEARCH,/Ayuntamiento%20de%20Santurtzi/);
  const listings=parseSanturtziSearch(card2023()+card2020()+card2014());
  assert.equal(listings.length,3);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['procesos selectivos de estabilización de empleo temporal',null,'2023-12-26','2024-01-23'],
    ['Trabajador/a Social',1,'2020-12-02','2020-12-31'],
    ['Juez de Paz Titular y Sustituto del municipio de Santurtzi.',2,'2014-05-29','2014-06-07'],
  ]);

  const basque=card(
    call2014Url,
    'Santurtziko Bake Epaile titularra eta ordezkoa',
    'Santurtziko Bake Epaile titularra eta ordezkoa Ofertante: Santurtziko Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseSanturtziSearch(basque).length,1);

  const other=card(
    call2014Url,
    'Juez de Paz titular y suplente en Santurtzi',
    'Juez de Paz titular y suplente en Santurtzi Ofertante: Ayuntamiento de Santurtziondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseSanturtziSearch(other));
});

test('Santurtzi accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseSanturtziSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSanturtziSearch('<body>Menú de empleo</body>'));
});

test('Santurtzi maps the 2023 stabilization call and counts distributed places',()=>{
  const listing=parseSanturtziSearch(card2023())[0];
  const call=parseSanturtziDetail(detail2023Html(),listing,now);
  assert.equal(call.sourceId,'santurtzi');
  assert.equal(call.organization,'Ayuntamiento de Santurtzi');
  assert.equal(call.location,'Santurtzi');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'procesos selectivos de estabilización de empleo temporal');
  assert.equal(call.places,4);
  assert.equal(call.deadline,'2024-01-23');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/Avenida Murrieta/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bases2023,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseSanturtziDetail(detail2023Html('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Santurtzi dedupes the legacy 2020 Worker record against its structured ficha',()=>{
  const structured=parseSanturtziDetail(detail2020Html(),parseSanturtziSearch(card2020())[0],now);
  assert.equal(structured.title,'Trabajador/a Social');
  assert.equal(structured.places,1);
  assert.equal(structured.deadline,'2020-12-31');
  assert.equal(structured.status,'Cerrada');
  assert.deepEqual(structured.acceptedQualifications,['trabajo-social']);
  assert.match(structured.educationText,/Trabajo Social/);
  assert.match(structured.requirements.join(' '),/Registro General/i);
  assert.deepEqual(structured.documents.map(doc=>[doc.url.trim(),doc.kind]),[[bases2020,'bases']]);

  const legacyListing=parseSanturtziSearch(card(
    legacyUrl,
    'empleo_publico_1606809173347',
    'empleo_publico_1606809173347 Ofertante: Ayuntamiento de Santurtzi (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (01/12/2020 - 31/12/2020)',
  ))[0];
  const legacy=parseSanturtziDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Plaza de trabajador/a social en el Ayuntamiento de Santurtzi');
  assert.equal(legacy.deadline,'2020-12-31');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Trabajo Social/);
  assert.deepEqual(legacy.documents.map(doc=>doc.url).sort(),[bob2020mod,boe2020].sort());
  assert.deepEqual(dedupeSanturtziCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeSanturtziCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Santurtzi upgrades HTTP BOB links, strips fragments and skips nonofficial PDFs',()=>{
  const listing=parseSanturtziSearch(card2014())[0];
  const call=parseSanturtziDetail(detail2014Html(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Santurtzi');
  assert.equal(call.title,'Juez de Paz Titular y Sustituto del municipio de Santurtzi.');
  assert.equal(call.places,2);
  assert.equal(call.deadline,'2014-06-07');
  assert.equal(call.status,'Cerrada');
  assert.match(call.requirements.join(' '),/diez días/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2014,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
});

test('Santurtzi marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseSanturtziSearch(card2023('sin comenzar').replaceAll('26/12/2023','04/01/2027').replaceAll('23/01/2024','31/01/2027'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseSanturtziDetail(detail2023Html(),listing,now).status,'Próximamente');
  assert.equal(parseSanturtziDetail(detail2023Html(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSanturtziDetail(detail2023Html(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Santurtzi scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('santurtzi'));
  assert.equal(sources.find(source=>source.id==='santurtzi')?.url,SANTURTZI_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-santurtzi');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('santurtzi'));
  assert.equal(entry?.officialEmploymentUrl,SANTURTZI_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['santurtzi']);
});
