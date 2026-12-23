import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MUNDAKA_IVAP_SEARCH,parseMundakaSearch,parseMundakaDetail,dedupeMundakaCalls} from '../scripts/scrapers/mundaka';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const coordinator2025Url='https://www.ivap.euskadi.eus/empleo_publico/coordinadora-cultural-y-deportivo/webivap00-a3lanesk/es/';
const legacy2025Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1764573028525/es_def/index.shtml';
const coordinator2024Url='https://www.ivap.euskadi.eus/empleo_publico/coordinadora-cultural-y-deportivo-concurso/webivap00-a3lanesk/es/';
const stabilization2023Url='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/mundaka_lehiaketa/es_def/index.shtml';
const adminPool2020Url='https://www.ivap.euskadi.eus/empleo_publico/bolsas-de-trabajo-de-administrativoa/webivap00-a3lanesk/es/';
const bob2025='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/11/21/II-6733_cas.pdf?hash=26314b48fe9bba345a64e4c363f552c3';
const general2022='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mundaka_kultur_kirol_koord/es_def/adjuntos/Mundaka_kultur-kirol-koord_oinarriak-eu-cas.pdf';
const specific2024='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mundaka_kultur_kirol_koord/es_def/adjuntos/Mundaka_kultur-kirol-koord_bases-especificas.pdf';
const specific2022='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mundaka_lehiaketa/es_def/adjuntos/Mundaka_Espezifikoak.pdf';
const general2022Stab='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mundaka_lehiaketa/es_def/adjuntos/Mundaka_Orokorrak.pdf';
const poolBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/mundaka_bolsa_adm/es_def/adjuntos/Bases_Mundaka_administraria_lan-poltsa.pdf';
const rawBob='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2025/11/21/II-6733_cas.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardWithWindow=(href:string,title:string,places:number,dates:string,documents='')=>card(
  href,
  title,
  `${title} Ofertante: Ayuntamiento de Mundaka (Mundaka - Bizkaia) Nº Plazas: ${places} Tipo de contrato: Plazo de inscripción cerrado (${dates})`,
  documents,
);

const cardCoordinator2025=()=>cardWithWindow(
  coordinator2025Url,
  'Coordinador/a cultural y deportivo',
  1,
  '02/12/2025 - 31/12/2025',
  `<div class="r01srItemMetaData"><a href="${bob2025}">BASES</a></div>`,
);

const cardLegacy2025=()=>card(
  legacy2025Url,
  'Bolsa de empleo: limpiador/a: Ayuntamiento de Mundaka',
  'Bolsa de empleo: limpiador/a: Ayuntamiento de Mundaka Ofertante: Ayuntamiento de Mundaka Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (01/12/2025 - 30/12/2025)',
);

const cardCoordinator2024=()=>cardWithWindow(
  coordinator2024Url,
  'Coordinador/a cultural y deportivo (concurso)',
  1,
  '11/12/2024 - 10/01/2025',
  `<div class="r01srItemMetaData"><a href="${general2022}">BASES (PDF, 14 MB)</a><a href="${specific2024}">BASES ESPECÍFICAS (PDF, 509 KB)</a></div>`,
);

const cardStabilization2023=()=>cardWithWindow(
  stabilization2023Url,
  'Procesos selectivos de estabilización de empleo temporal',
  0,
  '12/12/2023 - 10/01/2024',
  `<div class="r01srItemMetaData"><a href="${specific2022}">BASES (PDF, 12 MB)</a><a href="${general2022Stab}">BASES GENERALES (PDF, 14 MB)</a></div>`,
);

const cardAdminPool2020=()=>cardWithWindow(
  adminPool2020Url,
  'Bolsas de trabajo de administrativo/a',
  0,
  '08/01/2020 - 04/02/2020',
  `<div class="r01srItemMetaData"><a href="${poolBases}">BASES (PDF, 670 KB)</a></div>`,
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const legacyField=(label:string,value:string)=>
  `<div class="bloqueInfo"><div class="cabecera">${label}:</div><div class="info">${value}</div></div>`;

const detailCoordinator2025Html=(bases=bob2025)=>
  field('¿Quién oferta?','Ayuntamiento de Mundaka')+
  field('Plaza','Coordinador/a cultural y deportivo')+
  field('Puesto','Coordinador/a cultural y deportivo')+
  field('Nº Plazas','1')+
  field('Titulación','En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige la titulación de Bachiller / FPII o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico 3')+
  field('Bases',`<a href="${bases}">BASES</a>`)+
  `<a href="${bases.replace('https://www.bizkaia.eus','http://www.bizkaia.eus')}">BASES</a>`+
  `<a href="https://www.ivap.euskadi.eus/contenidos/empleo_publico/copia_mundaka_kultu_kirol_koor/es_def/adjuntos/Mundaka_kultur-kirol-koord_bases-especificas.pdf"></a>`+
  '<a href="https://example.com/falsa-bases.pdf">Bases</a>';

const detailLegacy2025Html=()=>
  '<div id="divContenido"><h3>1 plaza de Coordinador/a Cultural Deportivo/a</h3>'+
  legacyField('Convoca','Ayuntamiento de Mundaka')+
  legacyField('Requisitos','Se exige la titulación de Bachiller / FPII o equivalente. Perfil lingüístico de euskera 3.')+
  legacyField('Contenido','Se convoca 1 plaza de Coordinador/a Cultural Deportivo de la subescala Servicios Especiales, Escala de Administracion Especial, por el turno libre,')+
  legacyField('Plazo','30/12/2025')+
  '</div>';

const detailCoordinator2024Html=()=>
  field('¿Quién oferta?','Ayuntamiento de Mundaka')+
  field('Plaza','Coordinador/a cultural y deportivo (concurso)')+
  field('Nº Plazas','1')+
  field('Titulación','En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige la titulación de Bachiller / FPII o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico 3 sin fecha de precepctividad.')+
  field('Bases',`<a href="${general2022}">BASES (PDF, 14 MB)</a> <a href="${specific2024}">BASES ESPECÍFICAS (PDF, 509 KB)</a>`);

const detailStabilization2023Html=()=>
  field('¿Quién oferta?','Ayuntamiento de Mundaka')+
  field('Plaza','Procesos selectivos de estabilización de empleo temporal')+
  field('Distribución de plazas','Una plaza de Administrativo de Intervención, perteneciente a la escala de Administración General, subescala Administrativa, mediante el sistema de concurso, en turno libre.Una plaza de Auxiliar Administrativo, perteneciente a la escala de Administración General, subescala Auxiliar Administrativa, mediante el sistema de concurso, en turno libre.Una plaza de Limpiador/a, perteneciente a la escala de Administración Especial, subescala Servicios Especiales, mediante el sistema de concurso, en turno libre.Una plaza de Alguacil, perteneciente a la escala de Administración Especial, subescala Servicios Especiales, mediante el sistema de concurso, en turno libre.')+
  field('Bases',`<a href="${specific2022}">BASES (PDF, 12 MB)</a> <a href="${general2022Stab}">BASES GENERALES (PDF, 14 MB)</a>`);

const detailAdminPool2020Html=()=>
  field('a¿quia©n oferta?','Ayuntamiento de Mundaka')+
  field('Plaza','Bolsas de trabajo de administrativo/a')+
  field('Puesto','Administrativo/a')+
  field('Grupo','C1')+
  field('titulacia³n','Hallarse en posesión Bachillerato, Técnico de Formación Profesional y titulaciones equivalentes según la normativa vigente o hallarse en condiciones de obtenerlo a la fecha de finalización del plazo de presentación de instancias.')+
  field('perfil linga¼a­stico','Tener acreditado el perfil lingüístico de euskera 3 o equivalente.')+
  field('Otros requisitos','Tener la nacionalidad de alguno de los Estados miembros de la Unión Europea.')+
  field('Bases',`<a href="${poolBases}">BASES (PDF, 670 KB)</a>`);

test('Mundaka discovery reads only Mundaka calls from the official IVAP search',()=>{
  assert.equal(new URL(MUNDAKA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(MUNDAKA_IVAP_SEARCH,/Ayuntamiento%20de%20Mundaka/);
  const listings=parseMundakaSearch(
    cardCoordinator2025()+cardLegacy2025()+cardCoordinator2024()+cardStabilization2023()+cardAdminPool2020(),
  );
  assert.equal(listings.length,5);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Coordinador/a cultural y deportivo',1,'2025-12-02','2025-12-31'],
    ['Bolsa de empleo: limpiador/a: Ayuntamiento de Mundaka',null,'2025-12-01','2025-12-30'],
    ['Coordinador/a cultural y deportivo (concurso)',1,'2024-12-11','2025-01-10'],
    ['Procesos selectivos de estabilización de empleo temporal',null,'2023-12-12','2024-01-10'],
    ['Bolsas de trabajo de administrativo/a',null,'2020-01-08','2020-02-04'],
  ]);
  const basque=card(
    coordinator2025Url,
    'Coordinador/a cultural y deportivo',
    'Coordinador/a cultural y deportivo Ofertante: Mundakako Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseMundakaSearch(basque).length,1);
  const other=card(
    coordinator2025Url,
    'Coordinador/a cultural y deportivo',
    'Coordinador/a cultural y deportivo Ofertante: Ayuntamiento de Mundakaondo (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.throws(()=>parseMundakaSearch(other));
});

test('Mundaka accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseMundakaSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMundakaSearch('<body>Menú de empleo</body>'));
});

test('Mundaka maps the 2025 coordinator call, upgrades its HTTP notice and skips nonofficial PDFs',()=>{
  const listing=parseMundakaSearch(cardCoordinator2025())[0];
  const call=parseMundakaDetail(detailCoordinator2025Html(),listing,now);
  assert.equal(call.sourceId,'mundaka');
  assert.equal(call.organization,'Ayuntamiento de Mundaka');
  assert.equal(call.location,'Mundaka');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Coordinador/a cultural y deportivo');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2025-12-31');
  assert.equal(call.status,'Cerrada');
  assert.deepEqual(call.acceptedQualifications,['bachiller','fp-superior']);
  assert.match(call.educationText,/Bachiller/);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[bob2025,'bases']]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('example.com')),false);
});

test('Mundaka accepts the municipal and Basque identity but rejects another offerer',()=>{
  const listing=parseMundakaSearch(cardCoordinator2025())[0];
  const other=detailCoordinator2025Html().replace('Ayuntamiento de Mundaka','Ayuntamiento de Otro');
  assert.throws(()=>parseMundakaDetail(other,listing,now));
});

test('Mundaka maps the legacy generic 2025 record and dedupes it with the structured record',()=>{
  const legacyListing=parseMundakaSearch(cardLegacy2025())[0];
  const legacy=parseMundakaDetail(detailLegacy2025Html(),legacyListing,now);
  assert.equal(legacy.title,'1 plaza de Coordinador/a Cultural Deportivo/a');
  assert.equal(legacy.organization,'Ayuntamiento de Mundaka');
  assert.equal(legacy.places,1);
  assert.equal(legacy.deadline,'2025-12-30');
  assert.equal(legacy.status,'Cerrada');
  assert.match(legacy.educationText,/Bachiller/);
  assert.deepEqual(legacy.acceptedQualifications,['bachiller','fp-superior']);
  assert.equal(legacy.requirements.some(text=>/Se convoca 1 plaza/.test(text)),true);
  const structured=parseMundakaDetail(detailCoordinator2025Html(),parseMundakaSearch(cardCoordinator2025())[0],now);
  assert.deepEqual(dedupeMundakaCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeMundakaCalls([structured,legacy]).map(call=>call.id),[structured.id]);
});

test('Mundaka maps the 2024 coordinator and 2023 stabilization records and keeps distinct processes separate',()=>{
  const coordinator2024=parseMundakaDetail(detailCoordinator2024Html(),parseMundakaSearch(cardCoordinator2024())[0],now);
  assert.equal(coordinator2024.title,'Coordinador/a cultural y deportivo (concurso)');
  assert.equal(coordinator2024.places,1);
  assert.equal(coordinator2024.deadline,'2025-01-10');
  assert.equal(coordinator2024.status,'Cerrada');
  assert.deepEqual(coordinator2024.documents.map(doc=>doc.url),[general2022,specific2024]);

  const stabilization2023=parseMundakaDetail(detailStabilization2023Html(),parseMundakaSearch(cardStabilization2023())[0],now);
  assert.equal(stabilization2023.title,'Procesos selectivos de estabilización de empleo temporal');
  assert.equal(stabilization2023.places,4);
  assert.equal(stabilization2023.deadline,'2024-01-10');
  assert.equal(stabilization2023.status,'Cerrada');
  assert.deepEqual(stabilization2023.documents.map(doc=>doc.url),[specific2022,general2022Stab]);

  const coordinator2025=parseMundakaDetail(detailCoordinator2025Html(),parseMundakaSearch(cardCoordinator2025())[0],now);
  assert.deepEqual(dedupeMundakaCalls([coordinator2025,coordinator2024,stabilization2023]).map(call=>call.id),[
    coordinator2025.id,coordinator2024.id,stabilization2023.id,
  ]);
});

test('Mundaka maps the 2020 administrative work pool and its accented IVAP field labels',()=>{
  const call=parseMundakaDetail(detailAdminPool2020Html(),parseMundakaSearch(cardAdminPool2020())[0],now);
  assert.equal(call.organization,'Ayuntamiento de Mundaka');
  assert.equal(call.title,'Bolsas de trabajo de administrativo/a');
  assert.equal(call.group,'C1');
  assert.equal(call.places,null);
  assert.equal(call.deadline,'2020-02-04');
  assert.equal(call.status,'Cerrada');
  assert.match(call.educationText,/Bachillerato/);
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.equal(call.requirements.some(text=>/perfil lingüístico de euskera 3/i.test(text)),true);
  assert.equal(call.requirements.some(text=>/nacionalidad/i.test(text)),true);
  assert.deepEqual(call.documents.map(doc=>doc.url),[poolBases]);
});

test('Mundaka marks a future IVAP window as upcoming and an open one as open',()=>{
  const future=parseMundakaSearch(card(
    coordinator2025Url,
    'Coordinador/a cultural y deportivo',
    'Coordinador/a cultural y deportivo Ofertante: Ayuntamiento de Mundaka (Bizkaia) Nº Plazas: 1 Plazo sin comenzar (04/01/2027 - 31/01/2027)',
    `<div class="r01srItemMetaData"><a href="${bob2025}">BASES</a></div>`,
  ))[0];
  assert.equal(future.deadline,'2027-01-31');
  assert.equal(future.startDate,'2027-01-04');
  assert.equal(parseMundakaDetail(detailCoordinator2025Html(),future,now).status,'Próximamente');
  assert.equal(parseMundakaDetail(detailCoordinator2025Html(),future,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMundakaDetail(detailCoordinator2025Html(),future,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Mundaka scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('mundaka'));
  assert.equal(sources.find(source=>source.id==='mundaka')?.url,MUNDAKA_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-mundaka');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('mundaka'));
  assert.equal(entry?.officialEmploymentUrl,MUNDAKA_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['mundaka']);
});
