import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SUKARRIETA_IVAP_SEARCH,parseSukarrietaSearch,parseSukarrietaDetail,dedupeSukarrietaCalls} from '../scripts/scrapers/sukarrieta';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const juezUrl='https://www.ivap.euskadi.eus/juez-de-paz-titular-y-suplente-en-sukarrieta/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1600000000000/es_def/index.shtml';
const rawBob2016='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161202a230.pdf#page=21';
const bob2016='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2016/12/20161202a230.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardJuez=(state='cerrado')=>card(
  juezUrl,
  'Juez de Paz titular y suplente en Sukarrieta',
  `Juez de Paz titular y suplente en Sukarrieta Ofertante: AYUNTAMIENTO DE SUKARRIETA (Sukarrieta - Bizkaia) Nº Plazas: 2 Tipo de contrato: ${state==='cerrado'?'Plazo de inscripción cerrado (05/12/2016 - 27/12/2016)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${rawBob2016}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailJuezHtml=(offerer='AYUNTAMIENTO DE SUKARRIETA',bases=rawBob2016)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz titular y suplente en Sukarrieta')+
  field('Puesto','Juez de Paz: Titular y suplente')+
  field('Nº Plazas','2')+
  field('Presencial','Las personas que estén interesadas en el desempeño del cargo de Juez de Paz, titular y sustituto, de este Municipio, podrán solicitarlo mediante instancia dirigida a la Sra. Alcaldesa, en el plazo de los 15 días hábiles siguientes a la publicación de este Bando en el «Boletín Oficial de Bizkaia».')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>'+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>2 plazas de Juez de Paz titular y suplente en Sukarrieta.</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE SUKARRIETA</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Ser español y mayor de edad.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">27/12/2016</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+rawBob2016+'">BASES</a></div></div></div>';

test('Sukarrieta discovery reads only Sukarrieta calls from the official IVAP search',()=>{
  assert.equal(new URL(SUKARRIETA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(SUKARRIETA_IVAP_SEARCH,/Ayuntamiento%20de%20Sukarrieta/);
  const listings=parseSukarrietaSearch(cardJuez());
  assert.equal(listings.length,1);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Juez de Paz titular y suplente en Sukarrieta',2,'2016-12-05','2016-12-27'],
  ]);

  const basque=card(
    juezUrl,
    'Bake Epaile titularra eta ordezkoa Sukarrietan',
    'Bake Epaile titularra eta ordezkoa Sukarrietan Ofertante: Sukarrietako Udala (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseSukarrietaSearch(basque).length,1);

  const other=card(
    juezUrl,
    'Juez de Paz titular y suplente en Sukarrieta',
    'Juez de Paz titular y suplente en Sukarrieta Ofertante: Ayuntamiento de Sukarrietaondo (Bizkaia) Nº Plazas: 2 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseSukarrietaSearch(other));
});

test('Sukarrieta accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseSukarrietaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseSukarrietaSearch('<body>Menú de empleo</body>'));
});

test('Sukarrieta maps the 2016 Juez de Paz call and upgrades its HTTP BOB bases link',()=>{
  const listing=parseSukarrietaSearch(cardJuez())[0];
  const call=parseSukarrietaDetail(detailJuezHtml(),listing,now);
  assert.equal(call.sourceId,'sukarrieta');
  assert.equal(call.organization,'Ayuntamiento de Sukarrieta');
  assert.equal(call.location,'Sukarrieta');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Juez de Paz titular y suplente en Sukarrieta');
  assert.equal(call.deadline,'2016-12-27');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/15 días hábiles/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2016,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===juezUrl||doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')),false);
  assert.throws(()=>parseSukarrietaDetail(detailJuezHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Sukarrieta reads legacy generic records and dedupes a matching structured record',()=>{
  const legacyListing=parseSukarrietaSearch(card(
    legacyUrl,
    'empleo_publico_1600000000000',
    'empleo_publico_1600000000000 Ofertante: Ayuntamiento de Sukarrieta (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (05/12/2016 - 27/12/2016)',
  ))[0];
  const legacy=parseSukarrietaDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'2 plazas de Juez de Paz titular y suplente en Sukarrieta.');
  assert.equal(legacy.deadline,'2016-12-27');
  assert.equal(legacy.status,'Cerrada');
  assert.equal(legacy.places,2);
  assert.match(legacy.educationText,/Ser español/);
  assert.deepEqual(legacy.acceptedQualifications,[]);
  const structured=parseSukarrietaDetail(detailJuezHtml(),parseSukarrietaSearch(cardJuez())[0],now);
  assert.deepEqual(dedupeSukarrietaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeSukarrietaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Sukarrieta marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseSukarrietaSearch(cardJuez('sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseSukarrietaDetail(detailJuezHtml(),listing,now).status,'Próximamente');
  assert.equal(parseSukarrietaDetail(detailJuezHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseSukarrietaDetail(detailJuezHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Sukarrieta scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('sukarrieta'));
  assert.equal(sources.find(source=>source.id==='sukarrieta')?.url,SUKARRIETA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-sukarrieta');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('sukarrieta'));
  assert.equal(entry?.officialEmploymentUrl,SUKARRIETA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['sukarrieta']);
});
