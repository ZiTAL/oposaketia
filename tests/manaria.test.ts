import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MANARIA_IVAP_SEARCH,parseManariaSearch,parseManariaDetail,dedupeManariaCalls} from '../scripts/scrapers/manaria';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const limpiezaUrl='https://www.ivap.euskadi.eus/empleo_publico/bolsa-de-trabajo-de-limpiadoresas/webivap00-a3lanesk/es/';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/eleccion-de-juez-de-paz-titular-y-sustituto-en-manaria/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1500000000000/es_def/index.shtml';
const rawLimpiezaBases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/06/07/II-2577_cas.pdf';
const limpiezaBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/06/07/II-2577_cas.pdf';
const rawJuezBases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/08/20150824a161.pdf#page=22';
const juezBases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/08/20150824a161.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardLimpieza=(state='cerrado')=>card(
  limpiezaUrl,
  'Bolsa de trabajo de limpiadores/as.',
  `Bolsa de trabajo de limpiadores/as. Ofertante: AYUNTAMIENTO DE MAÑARIA (Mañaria - Bizkaia) Nº Plazas: 0 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (08/06/2017 - 27/06/2017)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawLimpiezaBases}">BASES</a></div>`,
);

const cardJuez=()=>card(
  juezUrl,
  'Elección de Juez de Paz, titular y sustituto en Mañaria.',
  'Elección de Juez de Paz, titular y sustituto en Mañaria. Ofertante: AYUNTAMIENTO DE MAÑARIA (Mañaria - Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (25/08/2015 - 10/09/2015) BASES',
  `<div class="r01srItemMetaData"><a href="${rawJuezBases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailLimpiezaHtml=(offerer='AYUNTAMIENTO DE MAÑARIA',bases=rawLimpiezaBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Bolsa de trabajo de limpiadores/as.')+
  field('Puesto','Limpiadores/as.')+
  field('Grupo','Administración general.')+
  field('Titulación','Estar en posesión del Certificado de Escolaridad o equivalente, o haber abonado los derechos para obtenerlo a la fecha de finalización del plazo de presentación de instancias.')+
  field('Perfil lingüístico','Perfil lingüístico: P.L.1 preceptivo (fecha de preceptividad 03/10/2002).')+
  field('Presencial','Las instancias se presentarán en el Registro General del Ayuntamiento de Mañaria en el plazo de 20 días naturales contados a partir del día siguiente a la publicación de estas bases en el Boletín Oficial del Territorio Histórico de Bizkaia.')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  field('Temarios','ANEXO I TEMARIO COMÚN Medidas de seguridad y protección en la limpieza.')+
  '<a href="#body_convocatoria">Convocatoria</a>';

const detailJuezHtml=(offerer='AYUNTAMIENTO DE MAÑARIA',bases=rawJuezBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Elección de Juez de Paz, titular y sustituto en Mañaria.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Presencial','presentar la correspondiente instancia en la Secretaría de este Ayuntamiento en el plazo de quince días hábiles, contados a partir del día siguiente de la publicación del presente anuncio en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>Bolsa de trabajo de limpiadores/as.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE MAÑARIA</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Certificado de Escolaridad o equivalente. Euskera: PL1.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">27/06/2017</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawLimpiezaBases+'">BASES</a></div></div></div>';

test('Mañaria discovery reads only Mañaria calls from the official IVAP search',()=>{
  assert.equal(new URL(MANARIA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(MANARIA_IVAP_SEARCH,/Ayuntamiento%20de%20Ma%C3%B1aria/);
  const listings=parseManariaSearch(cardLimpieza()+cardJuez());
  assert.equal(listings.length,2);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Bolsa de trabajo de limpiadores/as.',null,'2017-06-08','2017-06-27'],
    ['Elección de Juez de Paz, titular y sustituto en Mañaria.',2,'2015-08-25','2015-09-10'],
  ]);

  const basque=card(
    limpiezaUrl,
    'Garbitzaileen lan-poltsa',
    'Garbitzaileen lan-poltsa Ofertante: Mañariko Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseManariaSearch(basque).length,1);

  const other=card(
    limpiezaUrl,
    'Bolsa de trabajo de limpiadores/as.',
    'Bolsa de trabajo de limpiadores/as. Ofertante: Ayuntamiento de Otro (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseManariaSearch(other));
});

test('Mañaria accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseManariaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseManariaSearch('<body>Menú de empleo</body>'));
});

test('Mañaria maps the 2017 cleaning work pool and upgrades its HTTP BOB bases link',()=>{
  const listing=parseManariaSearch(cardLimpieza())[0];
  const call=parseManariaDetail(detailLimpiezaHtml(),listing,now);
  assert.equal(call.sourceId,'manaria');
  assert.equal(call.organization,'Ayuntamiento de Mañaria');
  assert.equal(call.location,'Mañaria');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Bolsa de trabajo de limpiadores/as.');
  assert.equal(call.deadline,'2017-06-27');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.educationText,/Certificado de Escolaridad/);
  assert.match(call.requirements.join(' '),/P\.L\.1 preceptivo/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[limpiezaBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===limpiezaUrl||doc.url.startsWith('http:')),false);
  assert.throws(()=>parseManariaDetail(detailLimpiezaHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Mañaria maps the 2015 Juez de Paz call and strips the BOB page fragment',()=>{
  const listing=parseManariaSearch(cardJuez())[0];
  const call=parseManariaDetail(detailJuezHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Mañaria');
  assert.equal(call.title,'Elección de Juez de Paz, titular y sustituto en Mañaria.');
  assert.equal(call.deadline,'2015-09-10');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[juezBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===juezUrl||doc.url.startsWith('http:')||doc.url.includes('#')),false);
  assert.throws(()=>parseManariaDetail(detailJuezHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Mañaria reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseManariaSearch(card(
    legacyUrl,
    'empleo_publico_1500000000000',
    'empleo_publico_1500000000000 Ofertante: Ayuntamiento de Mañaria (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (08/06/2017 - 27/06/2017)',
  ))[0];
  const legacy=parseManariaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Bolsa de trabajo de limpiadores/as.');
  assert.equal(legacy.deadline,'2017-06-27');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Certificado de Escolaridad/);
  assert.deepEqual(legacy.acceptedQualifications,[]);
  const structured=parseManariaDetail(detailLimpiezaHtml(),parseManariaSearch(cardLimpieza())[0],now);
  assert.deepEqual(dedupeManariaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeManariaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
  const juez=parseManariaDetail(detailJuezHtml(),parseManariaSearch(cardJuez())[0],now);
  assert.deepEqual(dedupeManariaCalls([structured,juez]).map(call=>call.id),[structured.id,juez.id]);
});

test('Mañaria marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseManariaSearch(cardLimpieza('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseManariaDetail(detailLimpiezaHtml(),listing,now).status,'Próximamente');
  assert.equal(parseManariaDetail(detailLimpiezaHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseManariaDetail(detailLimpiezaHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Mañaria scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('manaria'));
  assert.equal(sources.find(source=>source.id==='manaria')?.url,MANARIA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-manaria');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('manaria'));
  assert.equal(entry?.officialEmploymentUrl,MANARIA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['manaria']);
});
