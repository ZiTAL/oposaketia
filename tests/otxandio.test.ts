import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OTXANDIO_IVAP_SEARCH,parseOtxandioSearch,parseOtxandioDetail,dedupeOtxandioCalls} from '../scripts/scrapers/otxandio';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-otxandio/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1500000000000/es_def/index.shtml';
const rawJuezBases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/09/20150909a173.pdf#page=26';
const juezBases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/09/20150909a173.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJuez=(state='cerrado')=>card(
  juezUrl,
  'Elección de Juez de Paz, titular y sustituto en Otxandio.',
  `Elección de Juez de Paz, titular y sustituto en Otxandio. Ofertante: AYUNTAMIENTO DE OTXANDIO (Otxandio - Bizkaia) Nº Plazas: 2 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (10/09/2015 - 26/09/2015)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawJuezBases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJuezHtml=(offerer='AYUNTAMIENTO DE OTXANDIO',bases=rawJuezBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Elección de Juez de Paz, titular y sustituto en Otxandio.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Presencial','Podrán presentar la correspondiente instancia en la Secretaría de este Ayuntamiento en el Plazo de quince días hábiles, contados a partir del día siguiente de la publicación del presente anuncio en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>2 plazas de Juez de Paz titular y sustituto en Otxandio.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE OTXANDIO</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ser español y mayor de edad.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">26/09/2015</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawJuezBases+'">BASES</a></div></div></div>';

test('Otxandio discovery reads only Otxandio calls from the official IVAP search',()=>{
  assert.equal(new URL(OTXANDIO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(OTXANDIO_IVAP_SEARCH,/Ayuntamiento%20de%20Otxandio/);
  const listings=parseOtxandioSearch(cardJuez());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Elección de Juez de Paz, titular y sustituto en Otxandio.',2,'2015-09-10','2015-09-26'],
  ]);

  const basque=card(
    juezUrl,
    'Bake Epailearen hautaketa, titularra eta ordezkoa, Otxandion.',
    'Bake Epailearen hautaketa, titularra eta ordezkoa, Otxandion. Ofertante: Otxandioko Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseOtxandioSearch(basque).length,1);

  const other=card(
    juezUrl,
    'Elección de Juez de Paz, titular y sustituto en Otxandio.',
    'Elección de Juez de Paz, titular y sustituto en Otxandio. Ofertante: Ayuntamiento de Otxandioondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseOtxandioSearch(other));
});

test('Otxandio accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseOtxandioSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseOtxandioSearch('<body>Menú de empleo</body>'));
});

test('Otxandio maps the 2015 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseOtxandioSearch(cardJuez())[0];
  const call=parseOtxandioDetail(detailJuezHtml(),listing,now);
  assert.equal(call.sourceId,'otxandio');
  assert.equal(call.organization,'Ayuntamiento de Otxandio');
  assert.equal(call.location,'Otxandio');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Elección de Juez de Paz, titular y sustituto en Otxandio.');
  assert.equal(call.deadline,'2015-09-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/quince días hábiles/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[juezBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===juezUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseOtxandioDetail(detailJuezHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Otxandio reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseOtxandioSearch(card(
    legacyUrl,
    'empleo_publico_1500000000000',
    'empleo_publico_1500000000000 Ofertante: Ayuntamiento de Otxandio (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (10/09/2015 - 26/09/2015)',
  ))[0];
  const legacy=parseOtxandioDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de Juez de Paz titular y sustituto en Otxandio.');
  assert.equal(legacy.deadline,'2015-09-26');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,2);
  assert.match(legacy.educationText,/Ser español/);
  assert.deepEqual(legacy.acceptedQualifications,[]);
  const structured=parseOtxandioDetail(detailJuezHtml(),parseOtxandioSearch(cardJuez())[0],now);
  assert.deepEqual(dedupeOtxandioCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeOtxandioCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Otxandio marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseOtxandioSearch(cardJuez('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseOtxandioDetail(detailJuezHtml(),listing,now).status,'Próximamente');
  assert.equal(parseOtxandioDetail(detailJuezHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseOtxandioDetail(detailJuezHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Otxandio scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('otxandio'));
  assert.equal(sources.find(source=>source.id==='otxandio')?.url,OTXANDIO_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-otxandio');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('otxandio'));
  assert.equal(entry?.officialEmploymentUrl,OTXANDIO_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['otxandio']);
});
