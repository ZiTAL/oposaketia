import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GIZABURUAGA_IVAP_SEARCH,parseGizaburuagaSearch,parseGizaburuagaDetail,dedupeGizaburuagaCalls} from '../scripts/scrapers/gizaburuaga';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const juez2015Url='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-suplente-de-gizaburuaga/webivap00-a3lanesk/es/';
const juez2013Url='https://www.ivap.euskadi.eus/empleo_publico/convocatoria-para-el-nombramiento-de-juez-de-paz-titular-y-suplente-gizaburuaga/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1514500000000/es_def/index.shtml';
const rawJuez2015Bases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2015/06/20150611a110.pdf#page=38';
const juez2015Bases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2015/06/20150611a110.pdf';
const rawJuez2013Bases='http://www.bizkaia.net/lehendakaritza/Bao_bob/2013/12/20131202a230.pdf#page=67';
const juez2013Bases='https://www.bizkaia.net/lehendakaritza/Bao_bob/2013/12/20131202a230.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const card2015=(state='cerrado')=>card(
  juez2015Url,
  'Juez de Paz suplente de Gizaburuaga.',
  `Juez de Paz suplente de Gizaburuaga. Ofertante: AYUNTAMIENTO DE GIZABURUAGA (Bizkaia) Nº Plazas: 1 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (12/06/2015 - 26/06/2015)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawJuez2015Bases}">BASES</a></div>`,
);

const card2013=()=>card(
  juez2013Url,
  'Convocatoria para el nombramiento de Juez de Paz titular y suplente Gizaburuaga.',
  'Convocatoria para el nombramiento de Juez de Paz titular y suplente Gizaburuaga. Ofertante: AYUNTAMIENTO DE GIZABURUAGA (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (03/12/2013 - 17/12/2013) BASES',
  `<div class="r01srItemMetaData"><a href="${rawJuez2013Bases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detail2015Html=(offerer='AYUNTAMIENTO DE GIZABURUAGA',bases=rawJuez2015Bases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz suplente de Gizaburuaga.')+
  field('Puesto','Juez de Paz')+
  field('Nº Plazas','1')+
  field('Presencial','Las personas interesadas en dicho cargo pueden presentar sus instancias en la secretaría del Ayuntamiento de Gizaburuaga, en el plazo de 15 (quince) días naturales contados a partir del siguiente al de la publicación de este anuncio en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const detail2013Html=(offerer='AYUNTAMIENTO DE GIZABURUAGA',bases=rawJuez2013Bases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Convocatoria para el nombramiento de Juez de Paz titular y suplente Gizaburuaga.')+
  field('Puesto','Juez de Paz titular y suplente')+
  field('Presencial','Las personas interesadas en dichos cargos pueden presentar sus instancias en la secretaría del Ayuntamiento de Gizaburuaga, en el plazo de 15 (quince) días naturales contados a partir del siguiente al de la publicación de este anuncio en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>Juez de Paz suplente de Gizaburuaga.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE GIZABURUAGA</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">26/06/2015</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawJuez2015Bases+'">BASES</a></div></div></div>';

test('Gizaburuaga discovery reads only Gizaburuaga calls from the official IVAP search',()=>{
  assert.equal(new URL(GIZABURUAGA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(GIZABURUAGA_IVAP_SEARCH,/Ayuntamiento%20de%20Gizaburuaga/);
  const listings=parseGizaburuagaSearch(card2015()+card2013());
  assert.equal(listings.length,2);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Juez de Paz suplente de Gizaburuaga.',1,'2015-06-12','2015-06-26'],
    ['Convocatoria para el nombramiento de Juez de Paz titular y suplente Gizaburuaga.',null,'2013-12-03','2013-12-17'],
  ]);

  const basque=card(
    juez2015Url,
    'Bake Epaile ordezkoa',
    'Bake Epaile ordezkoa Ofertante: Gizaburuagako Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseGizaburuagaSearch(basque).length,1);

  const other=card(
    juez2015Url,
    'Juez de Paz suplente',
    'Juez de Paz suplente Ofertante: Ayuntamiento de Otro (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseGizaburuagaSearch(other));
});

test('Gizaburuaga accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseGizaburuagaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseGizaburuagaSearch('<body>Menú de empleo</body>'));
});

test('Gizaburuaga maps the 2015 substitute Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseGizaburuagaSearch(card2015())[0];
  const call=parseGizaburuagaDetail(detail2015Html(),listing,now);
  assert.equal(call.sourceId,'gizaburuaga');
  assert.equal(call.organization,'Ayuntamiento de Gizaburuaga');
  assert.equal(call.location,'Gizaburuaga');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Juez de Paz suplente de Gizaburuaga.');
  assert.equal(call.deadline,'2015-06-26');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.equal(call.documents.some(document=>document.url===juez2015Bases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===juez2015Url||document.url.startsWith('http:')),false);
  assert.throws(()=>parseGizaburuagaDetail(detail2015Html('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Gizaburuaga maps the 2013 full Juez de Paz call without inventing a place count',()=>{
  const listing=parseGizaburuagaSearch(card2013())[0];
  const call=parseGizaburuagaDetail(detail2013Html(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Gizaburuaga');
  assert.equal(call.title,'Convocatoria para el nombramiento de Juez de Paz titular y suplente Gizaburuaga.');
  assert.equal(call.deadline,'2013-12-17');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,null);
  assert.equal(call.documents.some(document=>document.url===juez2013Bases&&document.kind==='bases'),true);
  assert.equal(call.documents.some(document=>document.url===juez2013Url||document.url.startsWith('http:')),false);
  assert.throws(()=>parseGizaburuagaDetail(detail2013Html('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Gizaburuaga reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseGizaburuagaSearch(card(
    legacyUrl,
    'empleo_publico_1514500000000',
    'empleo_publico_1514500000000 Ofertante: Ayuntamiento de Gizaburuaga (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (12/06/2015 - 26/06/2015)',
  ))[0];
  const legacy=parseGizaburuagaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Juez de Paz suplente de Gizaburuaga.');
  assert.equal(legacy.deadline,'2015-06-26');
  assert.equal(legacy.status,'Cerrada');
  const structured=parseGizaburuagaDetail(detail2015Html(),parseGizaburuagaSearch(card2015())[0],now);
  assert.deepEqual(dedupeGizaburuagaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeGizaburuagaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
  const call2013=parseGizaburuagaDetail(detail2013Html(),parseGizaburuagaSearch(card2013())[0],now);
  assert.deepEqual(dedupeGizaburuagaCalls([structured,call2013]).map(call=>call.id),[structured.id,call2013.id]);
});

test('Gizaburuaga marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseGizaburuagaSearch(card2015('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseGizaburuagaDetail(detail2015Html(),listing,now).status,'Próximamente');
  assert.equal(parseGizaburuagaDetail(detail2015Html(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseGizaburuagaDetail(detail2015Html(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Gizaburuaga scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('gizaburuaga'));
  assert.equal(sources.find(source=>source.id==='gizaburuaga')?.url,GIZABURUAGA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-gizaburuaga');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('gizaburuaga'));
  assert.equal(entry?.officialEmploymentUrl,GIZABURUAGA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['gizaburuaga']);
});
