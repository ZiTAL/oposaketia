import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {IBARRANGELU_IVAP_SEARCH,parseIbarrangeluSearch,parseIbarrangeluDetail,dedupeIbarrangeluCalls} from '../scripts/scrapers/ibarrangelu';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const biblioUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/ibarrangelu_biblio/es_def/index.shtml';
const auxAdminUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/ibarrangelu_aux_adminis/es_def/index.shtml';
const adminisUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/ibarrangelu_adminis/es_def/index.shtml';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1641204408398/es_def/index.shtml';
const biblioBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ibarrangelu_biblio/es_def/adjuntos/IBARRANGELU-auxbiblio.pdf';
const auxAdminBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ibarrangelu_aux_adminis/es_def/adjuntos/IBARRANGELUauxadminis.pdf';
const adminBases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ibarrangelu_adminis/es_def/adjuntos/Bases_Ibarrangelu_Administrativo.pdf';
const rawBob='http://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/11/26/II-4407_cas.pdf#page=1';
const bobPdf='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2021/11/26/II-4407_cas.pdf';
const rawBoe='http://www.boe.es/boe/dias/2022/01/03/pdfs/BOE-A-2022-77.pdf#page=1';
const boePdf='https://www.boe.es/boe/dias/2022/01/03/pdfs/BOE-A-2022-77.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const basesMeta=(url:string)=>`<div class="r01srItemMetaData"><a href="${url}">BASES (PDF, 1 MB)</a></div>`;

const card2023=(href:string,title:string,places:number,basesUrl:string,state='cerrado')=>card(
  href,
  title,
  `${title} Ofertante: Ayuntamiento de Ibarrangelu (Bilbao - Bizkaia) Nº Plazas: ${places} Tipo de contrato: Laboral temporal Plazo de inscripción ${state==='cerrado'?'cerrado (16/05/2023 - 12/06/2023)':'sin comenzar (04/01/2027 - 31/01/2027)'}`,
  basesMeta(basesUrl),
);

const cardAdmin2022=()=>card(
  adminisUrl,
  'Administrativo/a',
  'Administrativo/a Ofertante: Ayuntamiento de Ibarrangelu (Elexalde - Bizkaia) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (04/01/2022 - 25/01/2022)',
  basesMeta(adminBases),
);

const cardLegacy2022=()=>card(
  legacyUrl,
  '1 plaza de administrativo/a en el Ayuntamiento de Ibarrangelu',
  '1 plaza de administrativo/a en el Ayuntamiento de Ibarrangelu Ofertante: Ayuntamiento de Ibarrangelu (Ibarrangelu - Comunidad Autónoma del País Vasco) Nº Plazas: 0 Tipo de contrato: Plazo de inscripción cerrado (03/01/2022 - 25/01/2022)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const legacyField=(label:string,value:string)=>
  `<div class="bloqueInfo"><div class="cabecera">${label}:</div><div class="info">${value}</div></div>`;

const detail2023Html=(title='Auxiliar de Biblioteca',offerer='AYUNTAMIENTO DE IBARRANGELU',basesUrl=biblioBases,education='En relación a lo dispuesto en el apartado 2. h) de las bases generales, no se exige titulación específica.')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza',title)+
  field('Puesto',title)+
  field('Nº Plazas','1')+
  field('Clase','Laboral temporal')+
  field('Grupo','AP')+
  field('Titulación',education)+
  field('Perfil lingüístico','Perfil lingüístico 1 de euskera: Fecha de preceptivida : 2022/11/01')+
  field('Otros requisitos','Tener la nacionalidad española o la de un Estado miembro de la Unión Europea.')+
  field('Bases',`<a href="${basesUrl}">BASES (PDF, 1 MB)</a>`)+
  '<a href="#body_convocatoria">Convocatoria</a>';

const detailAdmin2022Html=()=>
  field('¿Quién oferta?','AYUNTAMIENTO DE IBARRANGELU')+
  field('Plaza','Administrativo/a')+
  field('Puesto','Administrativo/a')+
  field('Nº Plazas','1')+
  field('Grupo','C1')+
  field('Titulación','Hallarse en posesión del título oficial de Bachiller o Técnico o equivalente.')+
  field('Perfil lingüístico','Acreditar estar en posesión del Perfil Lingüístico 3 (C1) de euskera o equivalente.')+
  field('Otros requisitos','Poseer la nacionalidad española y tener cumplidos 16 años.')+
  field('Bases',`<a href="${adminBases}">BASES (PDF, 475 KB)</a>`);

const detailLegacy2022Html=()=>
  '<div id="divContenido"><h3>1 plaza de administrativo/a en el Ayuntamiento de Ibarrangelu</h3>'+
  legacyField('Convoca','Ayuntamiento de Ibarrangelu')+
  legacyField('Requisitos','Bachiller o equivalente. Euskera: PL3.')+
  legacyField('Contenido','Constituye el objeto de la presente convocatoria aprobar las bases que regulan el proceso selectivo para la provisión como funcionario de carrera de una plaza de administrativo con perfil lingüístico 3 (C1).')+
  legacyField('Plazo','25/01/2022')+
  legacyField('Enlaces de Interés',`<a href="${rawBob}">Convocatoria</a> <a href="${rawBoe}">Plazo</a> <a href="https://example.com/falsa.pdf">Bases falsas</a>`)+
  '</div>';

test('Ibarrangelu discovery reads only Ibarrangelu calls from the official IVAP search',()=>{
  assert.equal(new URL(IBARRANGELU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(IBARRANGELU_IVAP_SEARCH,/Ayuntamiento%20de%20Ibarrangelu/);
  const listings=parseIbarrangeluSearch(
    card2023(biblioUrl,'Auxiliar de Biblioteca',1,biblioBases)+
    card2023(auxAdminUrl,'Auxiliar administrativo',1,auxAdminBases)+
    cardAdmin2022()+
    cardLegacy2022(),
  );
  assert.equal(listings.length,4);
  assert.deepEqual(listings.map(listing=>[listing.title,listing.places,listing.startDate,listing.deadline]),[
    ['Auxiliar de Biblioteca',1,'2023-05-16','2023-06-12'],
    ['Auxiliar administrativo',1,'2023-05-16','2023-06-12'],
    ['Administrativo/a',1,'2022-01-04','2022-01-25'],
    ['1 plaza de administrativo/a en el Ayuntamiento de Ibarrangelu',null,'2022-01-03','2022-01-25'],
  ]);

  const basque=card(
    biblioUrl,
    'Auxiliar de Biblioteca',
    'Auxiliar de Biblioteca Ofertante: Ibarrangeluko Udala (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.equal(parseIbarrangeluSearch(basque).length,1);

  const other=card(
    biblioUrl,
    'Auxiliar de Biblioteca',
    'Auxiliar de Biblioteca Ofertante: Ayuntamiento de Otro (Bizkaia) Nº Plazas: 1 Plazo de inscripción abierto (01/12/2026 - 31/12/2026)',
  );
  assert.throws(()=>parseIbarrangeluSearch(other));
});

test('Ibarrangelu accepts the explicit empty IVAP result and fails on an unrecognized empty page',()=>{
  assert.deepEqual(parseIbarrangeluSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseIbarrangeluSearch('<body>Menú de empleo</body>'));
});

test('Ibarrangelu maps a 2023 structured call and its official bases PDF',()=>{
  const listing=parseIbarrangeluSearch(card2023(biblioUrl,'Auxiliar de Biblioteca',1,biblioBases))[0];
  const call=parseIbarrangeluDetail(detail2023Html(),listing,now);
  assert.equal(call.sourceId,'ibarrangelu');
  assert.equal(call.organization,'Ayuntamiento de Ibarrangelu');
  assert.equal(call.location,'Ibarrangelu');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'Auxiliar de Biblioteca');
  assert.equal(call.group,'AP');
  assert.equal(call.deadline,'2023-06-12');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[[biblioBases,'bases']]);
  assert.throws(()=>parseIbarrangeluDetail(detail2023Html('Auxiliar de Biblioteca','AYUNTAMIENTO DE OTRO'),listing,now));
});

test('Ibarrangelu reads the 2023 Auxiliar administrativo qualification text',()=>{
  const listing=parseIbarrangeluSearch(card2023(auxAdminUrl,'Auxiliar administrativo',1,auxAdminBases))[0];
  const call=parseIbarrangeluDetail(detail2023Html('Auxiliar administrativo','AYUNTAMIENTO DE IBARRANGELU',auxAdminBases,'En relación a lo dispuesto en el apartado 2. h) de las bases generales, se exige graduado en ESO, graduado escolar, FP1 o equivalente.'),listing,now);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.match(call.educationText,/graduado en ESO/);
  assert.deepEqual(call.documents.map(doc=>doc.url),[auxAdminBases]);
});

test('Ibarrangelu maps the 2022 legacy record, upgrades HTTP official notices and skips nonofficial PDFs',()=>{
  const listing=parseIbarrangeluSearch(cardLegacy2022())[0];
  const call=parseIbarrangeluDetail(detailLegacy2022Html(),listing,now);
  assert.equal(call.organization,'Ayuntamiento de Ibarrangelu');
  assert.equal(call.location,'Ibarrangelu');
  assert.equal(call.province,'Bizkaia');
  assert.equal(call.title,'1 plaza de administrativo/a en el Ayuntamiento de Ibarrangelu');
  assert.equal(call.deadline,'2022-01-25');
  assert.equal(call.status,'Cerrada');
  assert.equal(call.places,1);
  assert.equal(call.educationText,'Bachiller o equivalente. Euskera: PL3.');
  assert.deepEqual(call.acceptedQualifications,['bachiller']);
  assert.equal(call.requirements.some(text=>/Constituye el objeto/.test(text)),true);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bobPdf,'bases'],
    [boePdf,'bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('example.com')),false);
});

test('Ibarrangelu dedupes the 2022 legacy/structured pair while keeping same-deadline 2023 posts separate',()=>{
  const adminListing=parseIbarrangeluSearch(cardAdmin2022())[0];
  const structured=parseIbarrangeluDetail(detailAdmin2022Html(),adminListing,now);
  const legacyListing=parseIbarrangeluSearch(cardLegacy2022())[0];
  const legacy=parseIbarrangeluDetail(detailLegacy2022Html(),legacyListing,now);
  assert.equal(structured.title,'Administrativo/a');
  assert.deepEqual(structured.acceptedQualifications,['bachiller']);
  assert.equal(structured.deadline,'2022-01-25');
  assert.deepEqual(structured.documents.map(doc=>doc.url),[adminBases]);

  assert.deepEqual(dedupeIbarrangeluCalls([legacy,structured]).map(call=>call.id),[structured.id]);
  assert.deepEqual(dedupeIbarrangeluCalls([structured,legacy]).map(call=>call.id),[structured.id]);

  const biblio=parseIbarrangeluDetail(
    detail2023Html('Auxiliar de Biblioteca','AYUNTAMIENTO DE IBARRANGELU',biblioBases),
    parseIbarrangeluSearch(card2023(biblioUrl,'Auxiliar de Biblioteca',1,biblioBases))[0],
    now,
  );
  const auxAdmin=parseIbarrangeluDetail(
    detail2023Html('Auxiliar administrativo','AYUNTAMIENTO DE IBARRANGELU',auxAdminBases),
    parseIbarrangeluSearch(card2023(auxAdminUrl,'Auxiliar administrativo',1,auxAdminBases))[0],
    now,
  );
  const deduped=dedupeIbarrangeluCalls([legacy,structured,biblio,auxAdmin]);
  assert.equal(deduped.length,3);
  assert.deepEqual(new Set(deduped.map(call=>call.id)),new Set([structured.id,biblio.id,auxAdmin.id]));
});

test('Ibarrangelu marks a future IVAP window as upcoming and an open one as open',()=>{
  const listing=parseIbarrangeluSearch(card2023(biblioUrl,'Auxiliar de Biblioteca',1,biblioBases,'sin comenzar'))[0];
  assert.equal(listing.deadline,'2027-01-31');
  assert.equal(listing.startDate,'2027-01-04');
  assert.equal(parseIbarrangeluDetail(detail2023Html(),listing,now).status,'Próximamente');
  assert.equal(parseIbarrangeluDetail(detail2023Html(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseIbarrangeluDetail(detail2023Html(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
});

test('Ibarrangelu scraper is registered as a recurring official source',()=>{
  assert.ok(recurringSourceIds.includes('ibarrangelu'));
  assert.equal(sources.find(source=>source.id==='ibarrangelu')?.url,IBARRANGELU_IVAP_SEARCH);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;employmentPageReview?:{sourceIds?:string[];outcome?:string}}>;
  const entry=entries.find(item=>item.id==='municipality-ibarrangelu');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('ibarrangelu'));
  assert.equal(entry?.officialEmploymentUrl,IBARRANGELU_IVAP_SEARCH);
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['ibarrangelu']);
});
