import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MARURI_JATABE_IVAP_SEARCH,parseMaruriJatabeSearch,parseMaruriJatabeDetail,dedupeMaruriJatabeCalls} from '../scripts/scrapers/maruri-jatabe';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const peonUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/maruri_jatabe_peon/es_def/index.shtml';
const auxDomUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/maruri_jatabe_auxi_domicilio/es_def/index.shtml';
const biblioUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/maruri_jatabe_auxi_biblio/es_def/index.shtml';
const socialUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/maruri_jatabe_trabajador_socia/es_def/index.shtml';
const juezUrl='https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-sustituto-en-el-ayuntamiento-de-maruri-jatabe/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1600000000000/es_def/index.shtml';
const peonBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/maruri_jatabe_peon/es_def/adjuntos/BASES_PEON_ESPECIALISTAII-6049_cas.pdf';
const auxDomBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/maruri_jatabe_auxi_domicilio/es_def/adjuntos/MARURI_AUXILIAR_DOMICILIARIAII-6047_cas.pdf';
const biblioBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/maruri_jatabe_auxi_biblio/es_def/adjuntos/BASES_AUXILIAR_BIBLIOTECAII-6046_cas.pdf';
const socialBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/maruri_jatabe_trabajador_socia/es_def/adjuntos/MARURI_BASES-II-6022_cas.pdf';
const rawJuezBases='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/12/18/II-5761_cas.pdf?hash=dcd46533a014882356bc7aa0323099b7#page=1';
const juezBases='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2017/12/18/II-5761_cas.pdf?hash=dcd46533a014882356bc7aa0323099b7';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const card2023=(href:string,title:string,places:number,basesUrl:string,state='cerrado')=>card(
  href,
  title,
  `${title} Ofertante: AYUNTAMIENTO DE MARURI-JATABE (Bizkaia) Nº Plazas: ${places} Tipo de contrato: ${state==='cerrado'?'Funcionaria/o Plazo de inscripción cerrado (17/05/2023 - 13/06/2023)':'Plazo sin comenzar (04/01/2027 - 31/01/2027)'} BASES`,
  `<div class="r01srItemMetaData"><a href="${basesUrl}">BASES (PDF, 987 KB)</a></div>`,
);

const cardJuez=()=>card(
  juezUrl,
  'Juez de Paz  titular y sustituto en el Ayuntamiento de Maruri-Jatabe.',
  'Juez de Paz  titular y sustituto en el Ayuntamiento de Maruri-Jatabe. Ofertante: AYUNTAMIENTO DE MARURI-JATABE (Bizkaia) Nº Plazas: 2 Tipo de contrato: Plazo de inscripción cerrado (19/12/2017 - 02/01/2018) BASES',
  `<div class="r01srItemMetaData"><a href="${rawJuezBases}">BASES</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailPeonHtml=(offerer='AYUNTAMIENTO DE MARURI-JATABE',bases=peonBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón especialista')+
  field('Puesto','Peón especialista')+
  field('Nº Plazas','2')+
  field('Clase','Funcionaria/o')+
  field('Grupo','AP')+
  field('Titulación','En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige la titulación de: Certificado de escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil linguistico : PL1')+
  field('Bases',`<a href="${bases}">BASES (PDF, 987 KB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const detailAuxDomHtml=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE MARURI-JATABE')+
  field('Plaza','Auxiliar domiciliario/a')+
  field('Puesto','Auxiliar domiciliario/a')+
  field('Nº Plazas','2')+
  field('Grupo','AP')+
  field('Titulación','En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige la titulación de: Certificado de escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil linguistico : PL1')+
  field('Bases',`<a href="${auxDomBases}">BASES (PDF, 955 KB)</a>`);

const detailBiblioHtml=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE MARURI-JATABE')+
  field('Plaza','Auxiliar Biblioteca')+
  field('Puesto','Auxiliar Biblioteca')+
  field('Nº Plazas','1')+
  field('Grupo','C2')+
  field('Titulación','En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige la titulación de Graduado en ESO, FPI o titulación equivalente.')+
  field('Perfil lingüístico','Perfil linguistico : PL3')+
  field('Bases',`<a href="${biblioBases}">BASES (PDF, 946 KB)</a>`);

const detailSocialHtml=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE MARURI-JATABE')+
  field('Plaza','Trabajador/a Social')+
  field('Puesto','Trabajador/a Social')+
  field('Nº Plazas','1')+
  field('Clase','Laboral fijo')+
  field('Grupo','A2')+
  field('Titulación','Grado universitario en trabajo social o equivalente.')+
  field('Perfil lingüístico','Perfil linguistico : PL3 Preciptividad: 26/11/2007')+
  field('Bases',`<a href="${socialBases}">BASES</a>`);

const detailJuezHtml=(offerer='AYUNTAMIENTO DE MARURI-JATABE',bases=rawJuezBases)=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Juez de Paz  titular y sustituto en el Ayuntamiento de Maruri-Jatabe.')+
  field('Puesto','Juez de Paz.')+
  field('Nº Plazas','2')+
  field('Perfil lingüístico','Conocimiento del Euskera.')+
  field('Otros requisitos','Disponibilidad para el ejercicio del cargo y vehículo propio.')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const legacyDetailHtml=()=>
  '<div id="divContenido"><h3>Peón especialista</h3>'+
  '<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">AYUNTAMIENTO DE MARURI-JATABE</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">Certificado de Escolaridad o equivalente. Euskera: PL1.</div></div>'+
  '<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">13/06/2023</div></div>'+
  '<div class="bloqueAttach"><div class="info"><a href="'+peonBases+'">BASES</a> <a href="https://example.com/falsa.pdf">Bases falsas</a></div></div></div>';

test('Maruri-Jatabe discovery reads only Maruri-Jatabe calls from the official IVAP search',()=>{
  assert.equal(new URL(MARURI_JATABE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(MARURI_JATABE_IVAP_SEARCH,/Ayuntamiento%20de%20Maruri-Jatabe/);
  const listings=parseMaruriJatabeSearch(
    card2023(peonUrl,'Peón especialista',2,peonBases)+
    card2023(auxDomUrl,'Auxiliar domiciliario/a',2,auxDomBases)+
    card2023(biblioUrl,'Auxiliar Biblioteca',1,biblioBases)+
    card2023(socialUrl,'Trabajador/a Social',1,socialBases)+
    cardJuez(),
  );
  assert.equal(listings.length,5);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Peón especialista',2,'2023-05-17','2023-06-13'],
    ['Auxiliar domiciliario/a',2,'2023-05-17','2023-06-13'],
    ['Auxiliar Biblioteca',1,'2023-05-17','2023-06-13'],
    ['Trabajador/a Social',1,'2023-05-17','2023-06-13'],
    ['Juez de Paz titular y sustituto en el Ayuntamiento de Maruri-Jatabe.',2,'2017-12-19','2018-01-02'],
  ]);

  const basque=card(
    peonUrl,
    'Peón especialista',
    'Peón especialista Ofertante: Maruri-Jatabeko Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.equal(parseMaruriJatabeSearch(basque).length,1);

  const other=card(
    peonUrl,
    'Peón especialista',
    'Peón especialista Ofertante: Ayuntamiento de Maruri (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026) BASES',
  );
  assert.throws(()=>parseMaruriJatabeSearch(other));
});

test('Maruri-Jatabe accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseMaruriJatabeSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMaruriJatabeSearch('<body>Menú de empleo</body>'));
});

test('Maruri-Jatabe maps the 2023 structured calls and their official bases PDFs',()=>{
  const listing=parseMaruriJatabeSearch(card2023(peonUrl,'Peón especialista',2,peonBases))[0];
  const call=parseMaruriJatabeDetail(detailPeonHtml(),listing,now);
  assert.equal(call.sourceId,'maruri-jatabe');
  assert.equal(call.organization,'Ayuntamiento de Maruri-Jatabe');
  assert.equal(call.location,'Maruri-Jatabe');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Peón especialista');
  assert.equal(call.group,'AP');
  assert.equal(call.deadline,'2023-06-13');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.educationText,/Certificado de escolaridad/);
  assert.match(call.requirements.join(' '),/P\.L\.1|PL1/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[peonBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===peonUrl||doc.url.startsWith('http:')),false);
  assert.throws(()=>parseMaruriJatabeDetail(detailPeonHtml('AYUNTAMIENTO DE OTRO'),listing,now));

  const social=parseMaruriJatabeDetail(detailSocialHtml(),parseMaruriJatabeSearch(card2023(socialUrl,'Trabajador/a Social',1,socialBases))[0],now);
  assert.equal(social.title,'Trabajador/a Social');
  assert.equal(social.group,'A2');
  assert.match(social.educationText,/trabajo social/);
  assert.deepEqual(social.documents.map(doc=>[doc.url,doc.kind]),[[socialBases,'bases']]);
});

test('Maruri-Jatabe maps the 2017 Juez de Paz call, upgrades its HTTP BOB link and strips fragments',()=>{
  const listing=parseMaruriJatabeSearch(cardJuez())[0];
  const call=parseMaruriJatabeDetail(detailJuezHtml(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Maruri-Jatabe');
  assert.equal(call.title,'Juez de Paz titular y sustituto en el Ayuntamiento de Maruri-Jatabe.');
  assert.equal(call.deadline,'2018-01-02');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,2);
  assert.match(call.requirements.join(' '),/Conocimiento del Euskera/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[juezBases,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url===juezUrl||doc.url.startsWith('http:')||doc.url.includes('#')),false);
  assert.throws(()=>parseMaruriJatabeDetail(detailJuezHtml('AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Maruri-Jatabe reads legacy generic records, skips nonofficial PDFs and dedupes a matching structured record',()=>{
  const legacyListing=parseMaruriJatabeSearch(card(
    legacyUrl,
    'empleo_publico_1600000000000',
    'empleo_publico_1600000000000 Ofertante: Ayuntamiento de Maruri-Jatabe (Bizkaia) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (17/05/2023 - 13/06/2023)',
  ))[0];
  const legacy=parseMaruriJatabeDetail(legacyDetailHtml(),legacyListing,now);
  assert.equal(legacy.title,'Peón especialista');
  assert.equal(legacy.deadline,'2023-06-13');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Certificado de Escolaridad/);
  assert.deepEqual(legacy.documents.map(doc=>[doc.url,doc.kind]),[[peonBases,'bases']]);
  const structured=parseMaruriJatabeDetail(detailPeonHtml(),parseMaruriJatabeSearch(card2023(peonUrl,'Peón especialista',2,peonBases))[0],now);
  assert.deepEqual(dedupeMaruriJatabeCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeMaruriJatabeCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const auxDom=parseMaruriJatabeDetail(detailAuxDomHtml(),parseMaruriJatabeSearch(card2023(auxDomUrl,'Auxiliar domiciliario/a',2,auxDomBases))[0],now);
  const biblio=parseMaruriJatabeDetail(detailBiblioHtml(),parseMaruriJatabeSearch(card2023(biblioUrl,'Auxiliar Biblioteca',1,biblioBases))[0],now);
  const deduped=dedupeMaruriJatabeCalls([structured,auxDom,biblio]);
  assert.equal(deduped.length,3);
  assert.deepEqual(new Set(deduped.map(call=>call.id)),new Set([structured.id,auxDom.id,biblio.id]));
});

test('Maruri-Jatabe marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseMaruriJatabeSearch(card2023(peonUrl,'Peón especialista',2,peonBases,'sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseMaruriJatabeDetail(detailPeonHtml(),listing,now).status,'Próximamente');
  assert.equal(parseMaruriJatabeDetail(detailPeonHtml(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMaruriJatabeDetail(detailPeonHtml(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Maruri-Jatabe scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('maruri-jatabe'));
  assert.equal(sources.find(source=>source.id==='maruri-jatabe')?.url,MARURI_JATABE_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-maruri-jatabe');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('maruri-jatabe'));
  assert.equal(entry?.officialEmploymentUrl,MARURI_JATABE_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['maruri-jatabe']);
});
