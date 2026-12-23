import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {URDULIZ_IVAP_SEARCH,parseUrdulizSearch,parseUrdulizDetail,dedupeUrdulizCalls} from '../scripts/scrapers/urduliz';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-urduliz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1600000000000/es_def/index.shtml';
const rawJuezBases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161209a233.pdf#page=135';
const juezBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161209a233.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJuez=(state='cerrado')=>card(
  juezUrl,
  'Juez de Paz titular y suplente en Urduliz',
  `Juez de Paz titular y suplente en Urduliz Ofertante: AYUNTAMIENTO DE URDULIZ (Bizkaia) Nº Plazas: 2 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (12/12/2016 - 09/01/2017)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawJuezBases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJuezHtml=(offerer='AYUNTAMIENTO DE URDULIZ',bases=rawJuezBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y suplente en Urduliz')+
  field('Puesto','Juez de Paz: Titular y suplente')+
  field('Nº Plazas','2')+
  field('Funciones y tareas','Características del cargo de Juez de Paz Titular y Juez de Paz sustituto: Nombramiento para cuatro años. Requisitos: Español. Mayor de edad y no estar incurso en las causas de incapacidad de la Ley Orgánica del Poder Judicial.')+
  field('Presencial','A tal fin podrán presentar la correspondiente instancia en la Secretaría de este Ayuntamiento, señalándose como último día para la presentación el día 20 hábil, contados desde el siguiente al de la publicación de esta convocatoria pública en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>2 plazas de Juez de Paz titular y suplente en Urduliz</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE URDULIZ</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ser español y mayor de edad.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">09/01/2017</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawJuezBases+'">BASES</a></div></div></div>';

test('Urduliz discovery reads only Urduliz calls from the official IVAP search',()=>{
  assert.equal(new URL(URDULIZ_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(URDULIZ_IVAP_SEARCH,/Ayuntamiento%20de%20Urduliz/);
  const listings=parseUrdulizSearch(cardJuez());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Juez de Paz titular y suplente en Urduliz',2,'2016-12-12','2017-01-09'],
  ]);

  const basque=card(
    juezUrl,
    'Bake Epaile titularra eta ordezkoa Urdulizen',
    'Bake Epaile titularra eta ordezkoa Urdulizen Ofertante: Urdulizko Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseUrdulizSearch(basque).length,1);

  const other=card(
    juezUrl,
    'Juez de Paz titular y suplente en Urduliz',
    'Juez de Paz titular y suplente en Urduliz Ofertante: Ayuntamiento de Urdulizondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseUrdulizSearch(other));
});

test('Urduliz accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseUrdulizSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUrdulizSearch('<body>Menú de empleo</body>'));
});

test('Urduliz maps the 2016 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseUrdulizSearch(cardJuez())[0];
  const call=parseUrdulizDetail(detailJuezHtml(),listing,now);
  assert.equal(call.sourceId,'urduliz');
  assert.equal(call.organization,'Ayuntamiento de Urduliz');
  assert.equal(call.location,'Urduliz');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Juez de Paz titular y suplente en Urduliz');
  assert.equal(call.deadline,'2017-01-09');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/20 hábil/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[juezBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===juezUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseUrdulizDetail(detailJuezHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Urduliz reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseUrdulizSearch(card(
    legacyUrl,
    'empleo_publico_1600000000000',
    'empleo_publico_1600000000000 Ofertante: Ayuntamiento de Urduliz (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (12/12/2016 - 09/01/2017)',
  ))[0];
  const legacy=parseUrdulizDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de Juez de Paz titular y suplente en Urduliz');
  assert.equal(legacy.deadline,'2017-01-09');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,2);
  assert.match(legacy.educationText,/Ser español/);
  assert.deepEqual(legacy.acceptedQualifications,[]);
  const structured=parseUrdulizDetail(detailJuezHtml(),parseUrdulizSearch(cardJuez())[0],now);
  assert.deepEqual(dedupeUrdulizCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeUrdulizCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Urduliz marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseUrdulizSearch(cardJuez('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseUrdulizDetail(detailJuezHtml(),listing,now).status,'Próximamente');
  assert.equal(parseUrdulizDetail(detailJuezHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUrdulizDetail(detailJuezHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Urduliz scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('urduliz'));
  assert.equal(sources.find(source=>source.id==='urduliz')?.url,URDULIZ_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-urduliz');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('urduliz'));
  assert.equal(entry?.officialEmploymentUrl,URDULIZ_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['urduliz']);
});
