import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SESTAO_IVAP_SEARCH,parseSestaoSearch,parseSestaoDetail,dedupeSestaoCalls} from '../scripts/scrapers/sestao';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const call2023Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/sestao_enplegu_teknikari/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1600000000000/es_def/index.shtml';
const bases2023='https://www.ivap.euskadi.eus/contenidos/empleo_publico/sestao_enplegu_teknikari/es_def/adjuntos/sestao_bases.pdf';
const rawBob2023='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2023/06/20/II-3000_cas.pdf#page=5';
const bob2023='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2023/06/20/II-3000_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const card2023=(state='cerrado')=>card(
  call2023Url,
  'Técnico/a de Empleo',
  `Técnico/a de Empleo Ofertante: Ayuntamiento de Sestao (Sestao - Bizkaia) Nº Plazas: 3 Tipo de contrato: Funcionaria/o ${state==='cerrado'?'Plazo de inscripción cerrado (20/06/2023 - 17/07/2023)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES (PDF, 6 MB)`,
  `<div class="r01srItemMetaData"><a href="/contenidos/empleo_publico/sestao_enplegu_teknikari/es_def/adjuntos/sestao_bases.pdf">BASES (PDF, 6 MB)</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detail2023Html=(offerer='Ayuntamiento de Sestao',bases=bases2023)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Técnico/a de Empleo')+
  field('Puesto','Técnico/a de Empleo')+
  field('Distribución de plazas','1 Técnico de Formación yEmpleo 1 Técnico del Servicio a Empresa 1 Técnico de Iniciativas Empresariales')+
  field('Titulación','Titulo Superior en Derecho, Administración y Dirección de Empresas, Economía, Sociología, Psicología e Ingeniería; o equivalente')+
  field('Perfil lingüístico','Perfil Lingüístico: 3 Sin Fecha de Preceptividad')+
  field('Otros requisitos','Tener la nacionalidad española y no haber sido separado/a del servicio.')+
  field('Presencial','En la oficina de registro y atención ciudadana del Ayuntamiento, sita en Plaza del Kasko s/n Sestao.')+
  field('Bases',`<a href="${bases}">BASES (PDF, 6 MB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>3 plazas de Técnico/a de Empleo en el Ayuntamiento de Sestao</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">Ayuntamiento de Sestao</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Titulación superior en Derecho o Economía.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">Técnico/a de Empleo.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">17/07/2023</div></div>'+
  `<div class="bloqueAttach"><a href="${rawBob2023}">Bases</a></div></div>`;

test('Sestao discovery reads only Sestao calls from the official IVAP search',()=>{
  assert.equal(new URL(SESTAO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(SESTAO_IVAP_SEARCH,/Ayuntamiento%20de%20Sestao/);
  const listings=parseSestaoSearch(card2023());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Técnico/a de Empleo',3,'2023-06-20','2023-07-17'],
  ]);

  const basque=card(
    call2023Url,
    'Enpleguko teknikari/a',
    'Enpleguko teknikari/a Ofertante: Sestaoko Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseSestaoSearch(basque).length,1);

  const other=card(
    call2023Url,
    'Técnico/a de Empleo',
    'Técnico/a de Empleo Ofertante: Ayuntamiento de Sestaoondo (Bizkaia) Nº Plazas: 3 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseSestaoSearch(other));
});

test('Sestao accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseSestaoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSestaoSearch('<body>Menú de empleo</body>'));
});

test('Sestao maps the 2023 stabilization call and counts distributed places',()=>{
  const listing=parseSestaoSearch(card2023())[0];
  const call=parseSestaoDetail(detail2023Html(),listing,now);
  assert.equal(call.sourceId,'sestao');
  assert.equal(call.organization,'Ayuntamiento de Sestao');
  assert.equal(call.location,'Sestao');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Técnico/a de Empleo');
  assert.equal(call.places,3);
  assert.equal(call.deadline,'2023-07-17');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Derecho/);
  assert.match(call.requirements.join(' '),/Plaza del Kasko/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bases2023,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===call2023Url||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseSestaoDetail(detail2023Html('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Sestao reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseSestaoSearch(card(
    legacyUrl,
    'empleo_publico_1600000000000',
    'empleo_publico_1600000000000 Ofertante: Ayuntamiento de Sestao (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (20/06/2023 - 17/07/2023)',
  ))[0];
  const legacy=parseSestaoDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'3 plazas de Técnico/a de Empleo en el Ayuntamiento de Sestao');
  assert.equal(legacy.deadline,'2023-07-17');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,3);
  assert.match(legacy.educationText,/Derecho/);
  assert.deepEqual(legacy.documents.map(doc=>[doc.url,doc.kind]),[[bob2023,'bases']]);
  const structured=parseSestaoDetail(detail2023Html(),parseSestaoSearch(card2023())[0],now);
  assert.deepEqual(dedupeSestaoCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeSestaoCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Sestao keeps distinct 2023 calls that share the same bases and deadline',()=>{
  const first=parseSestaoDetail(detail2023Html(),parseSestaoSearch(card2023())[0],now);
  const otherListing=parseSestaoSearch(card(
    'https://www.ivap.euskadi.eus/empleo_publico/trabajadoresas-sociales/webivap00-a3lanesk/es/',
    'Trabajadores/as Sociales',
    'Trabajadores/as Sociales Ofertante: Ayuntamiento de Sestao (Sestao - Bizkaia) Nº Plazas: 3 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (20/06/2023 - 17/07/2023) BASES (PDF, 6 MB)',
  ))[0];
  const second=parseSestaoDetail(
    detail2023Html().replace('Técnico/a de Empleo','Trabajadores/as Sociales'),
    otherListing,
    now,
  );
  assert.equal(dedupeSestaoCalls([first,second]).length,2);
});

test('Sestao marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseSestaoSearch(card2023('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseSestaoDetail(detail2023Html(),listing,now).status,'Próximamente');
  assert.equal(parseSestaoDetail(detail2023Html(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSestaoDetail(detail2023Html(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Sestao scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('sestao'));
  assert.equal(sources.find(source=>source.id==='sestao')?.url,SESTAO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-sestao');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('sestao'));
  assert.equal(entry?.officialEmploymentUrl,SESTAO_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['sestao']);
});
