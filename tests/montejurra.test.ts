import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MONTEJURRA_IVAP_SEARCH,
  MANCOMUNIDAD_MONTEJURRA_IVAP_SEARCH,
  JURRAMENDIKO_MANKOMUNITATEA_IVAP_SEARCH,
  MONTEJURRAKO_MANKOMUNITATEA_IVAP_SEARCH,
  BILINGUAL_PAIR_IVAP_SEARCH,
  BILINGUAL_PAIR_UNSPACED_IVAP_SEARCH,
  REVERSED_BILINGUAL_PAIR_IVAP_SEARCH,
  REVERSED_BILINGUAL_PAIR_UNSPACED_IVAP_SEARCH,
  MONTEJURRA_IVAP_SEARCHES,
  parseMontejurraSearch,
  parseMontejurraDetail,
  dedupeMontejurraCalls,
  scrapeMontejurra,
} from '../scripts/scrapers/montejurra';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/tecnico-oficina-tecnica-montejurra/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/75/49';
const companyPdf='https://www.montejurra.com/wp-content/uploads/2026/06/Anuncio-Tecnico-O.T.pdf';
const temario='https://www.montejurra.com/wp-content/uploads/2026/06/Temario.pdf';
const municipalBasesHttp='http://sedeelectronica.montejurra.com/media/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='MANCOMUNIDAD DE MONTEJURRA')=>card(
  callUrl,
  'Técnico/a de oficina técnica',
  `Técnico/a de oficina técnica Ofertante: ${offerer} (Estella-Lizarra - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra',
  '1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra Ofertante: Mancomunidad de Montejurra (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionaria/o Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='MANCOMUNIDAD DE MONTEJURRA')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Técnico/a de oficina técnica')+
  field('Puesto','Técnico/a de oficina técnica')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','A2')+
  field('Titulación','Título de Grado en Arquitectura, Ingeniería de Caminos o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${companyPdf}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Mancomunidad de Montejurra'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Técnico/a de Oficina Técnica por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Montejurra IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MONTEJURRA_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MANCOMUNIDAD%20DE%20MONTEJURRA','MANCOMUNIDAD%20MONTEJURRA',
    'JURRAMENDIKO%20MANKOMUNITATEA','MONTEJURRAKO%20MANKOMUNITATEA',
    'MANCOMUNIDAD%20DE%20MONTEJURRA%20%2F%20JURRAMENDIKO%20MANKOMUNITATEA',
    'MANCOMUNIDAD%20DE%20MONTEJURRA%2FJURRAMENDIKO%20MANKOMUNITATEA',
    'JURRAMENDIKO%20MANKOMUNITATEA%20%2F%20MANCOMUNIDAD%20DE%20MONTEJURRA',
    'JURRAMENDIKO%20MANKOMUNITATEA%2FMANCOMUNIDAD%20DE%20MONTEJURRA',
  ];
  const urls=[
    MONTEJURRA_IVAP_SEARCH,MANCOMUNIDAD_MONTEJURRA_IVAP_SEARCH,
    JURRAMENDIKO_MANKOMUNITATEA_IVAP_SEARCH,MONTEJURRAKO_MANKOMUNITATEA_IVAP_SEARCH,
    BILINGUAL_PAIR_IVAP_SEARCH,BILINGUAL_PAIR_UNSPACED_IVAP_SEARCH,
    REVERSED_BILINGUAL_PAIR_IVAP_SEARCH,REVERSED_BILINGUAL_PAIR_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MONTEJURRA_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MONTEJURRA_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('montejurra'));
  const source=sources.find(item=>item.id==='montejurra');
  assert.equal(source?.url,MONTEJURRA_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Servicios de Montejurra S.A./);
  assert.match(source?.coverage??'',/SERTECMA S.L./);
  assert.match(source?.coverage??'',/MONTEJURRAKO MANKOMUNITATEA/);

  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
    id:string;status:string;sourceIds?:string[];officialEmploymentUrl?:string;note?:string;
    employmentFollowup?:{
      checkedAt?:string;status?:string;
      officialSite?:{httpStatus?:number;sha256?:string;note?:string};
      electronicOffice?:{httpStatus?:number;catalogHttpStatus?:number;note?:string};
      transparencyPortal?:{httpStatus?:number;note?:string};
      ivapSearch?:{outcome?:string;variantsChecked?:number;robotsSha256?:string;variants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;allTimeSearchUrl:string;allTimeSearchSha256:string}[];note?:string};
      euskadiOpenDataCatalog?:{sha256?:string;rows?:number;montejurraMatches?:number;serviciosMontejurraMatches?:number;sertecmaMatches?:number;existingRecurringSourceId?:string};
      bon?:{robotsSha256?:string;note?:string};
      scraper?:{id?:string;file?:string;registeredIn?:string;focusedTests?:string};
      note?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='institution-mancomunidad-de-montejurra');
  assert.equal(entry?.status,'connected-partial');
  assert.deepEqual(entry?.sourceIds,['montejurra']);
  assert.equal(entry?.officialEmploymentUrl,MONTEJURRA_IVAP_SEARCH);
  assert.match(entry?.note??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(entry?.note??'',/Servicios de Montejurra S.A./);
  assert.match(entry?.note??'',/connected-partial|Estaldura partziala/);
  const review=entry?.employmentFollowup;
  assert.equal(review?.checkedAt,'2026-12-29');
  assert.equal(review?.status,'ivap-search-connected-official-site-challenge-company-listing-separate-no-verified-call');
  assert.equal(review?.officialSite?.httpStatus,202);
  assert.equal(review?.officialSite?.sha256,'e335258f89edab80e54a2637101fe344b9ca6401d50dda6289130bcbb6668824');
  assert.match(review?.officialSite?.note??'',/not attributed to the Mancomunidad/);
  assert.equal(review?.electronicOffice?.catalogHttpStatus,200);
  assert.match(review?.electronicOffice?.note??'',/tablondeanuncios/);
  assert.equal(review?.transparencyPortal?.httpStatus,200);
  assert.match(review?.transparencyPortal?.note??'',/information-request/);
  assert.equal(review?.ivapSearch?.outcome,'service-unavailable-generic');
  assert.equal(review?.ivapSearch?.variantsChecked,8);
  assert.equal(review?.ivapSearch?.robotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.deepEqual(review?.ivapSearch?.variants?.map(row=>row.label),[
    'MANCOMUNIDAD DE MONTEJURRA','MANCOMUNIDAD MONTEJURRA',
    'JURRAMENDIKO MANKOMUNITATEA','MONTEJURRAKO MANKOMUNITATEA',
    'MANCOMUNIDAD DE MONTEJURRA / JURRAMENDIKO MANKOMUNITATEA',
    'MANCOMUNIDAD DE MONTEJURRA/JURRAMENDIKO MANKOMUNITATEA',
    'JURRAMENDIKO MANKOMUNITATEA / MANCOMUNIDAD DE MONTEJURRA',
    'JURRAMENDIKO MANKOMUNITATEA/MANCOMUNIDAD DE MONTEJURRA',
  ]);
  assert.equal(review?.ivapSearch?.variants?.[0]?.activeSearchUrl,MONTEJURRA_IVAP_SEARCH);
  assert.equal(review?.ivapSearch?.variants?.[0]?.activeSearchSha256,'d0708d58c08be18c67523e84539fc49ecba5a48309beac53206d378d81ca95f1');
  assert.equal(review?.ivapSearch?.variants?.[0]?.allTimeSearchSha256,'da29ab1d08ea6434034c4e89fac42fecee430ebde41039ce068047b238519fc6');
  assert.equal(review?.ivapSearch?.variants?.[7]?.activeSearchUrl,REVERSED_BILINGUAL_PAIR_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearch?.variants?.[7]?.activeSearchSha256,'ddaac7b27c071183b007a49c297d63b82a739d0dd14720ca40e500d28a88e35b');
  assert.equal(review?.euskadiOpenDataCatalog?.sha256,'cbce762d2d6882679c6024c5475c51207236d7e15273f43696e3c828f9482759');
  assert.equal(review?.euskadiOpenDataCatalog?.rows,9377);
  assert.equal(review?.euskadiOpenDataCatalog?.montejurraMatches,0);
  assert.equal(review?.euskadiOpenDataCatalog?.serviciosMontejurraMatches,0);
  assert.equal(review?.euskadiOpenDataCatalog?.sertecmaMatches,0);
  assert.equal(review?.euskadiOpenDataCatalog?.existingRecurringSourceId,'euskadi');
  assert.equal(review?.bon?.robotsSha256,'8f821823a8aadfa6386e6bf444f5e3c546b4133385db70db4c93ff0364340a32');
  assert.match(review?.bon?.note??'',/BON 2018\/45\/12/);
  assert.match(review?.bon?.note??'',/L1802343/);
  assert.equal(review?.scraper?.id,'montejurra');
  assert.equal(review?.scraper?.registeredIn,'scripts/recurring-sources.ts');
  assert.equal(review?.scraper?.focusedTests,'tests/montejurra.test.ts');
  assert.match(review?.note??'',/service-unavailable/);
  assert.match(review?.note??'',/Servicios de Montejurra S.A./);
});

test('Montejurra accepts explicit empty IVAP results and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMontejurraSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMontejurraSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMontejurraSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMontejurraSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Técnico/a de oficina técnica',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MANCOMUNIDAD DE MONTEJURRA',
    'MANCOMUNIDAD MONTEJURRA',
    'MANCOMUNIDAD DE MONTEJURRA / JURRAMENDIKO MANKOMUNITATEA',
    'MANCOMUNIDAD DE MONTEJURRA/JURRAMENDIKO MANKOMUNITATEA',
    'JURRAMENDIKO MANKOMUNITATEA / MANCOMUNIDAD DE MONTEJURRA',
    'JURRAMENDIKO MANKOMUNITATEA',
    'MONTEJURRAKO MANKOMUNITATEA',
    'Mancomunidad de Montejurra',
    'Mancomunidad de Montejurra (Navarra)',
    'Jurramendiko Mankomunitatea',
    'Montejurrako Mankomunitatea',
  ])
    assert.equal(parseMontejurraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Servicios de Montejurra S.A.',
    'SERVICIOS DE MONTEJURRA, S.A.',
    'SERTECMA S.L.',
    'SERTECMA',
    'Estella / Lizarra',
    'Ayuntamiento de Estella-Lizarra',
    'Mancomunidad de la Ribera',
    'Mancomunidad de Sakana',
    'Concejo de Montejurra',
    'Agrupación de Ayuntamientos de Montejurra y Otro',
    'Mancomunidad de Montejurra / Servicios de Montejurra S.A.',
    'Mancomunidad de Montejurra de Otro',
    'Mancomunidad de Otro',
  ])
    assert.throws(()=>parseMontejurraSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Montejurra maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseMontejurraSearch(cardAdmin())[0];
  const call=parseMontejurraDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'montejurra');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Mancomunidad de Montejurra');
  assert.equal(call.location,'Navarra');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Técnico/a de oficina técnica');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'A2');
  assert.match(call.educationText,/Grado en Arquitectura/i);
  assert.deepEqual(call.acceptedQualifications,['arquitectura']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    ['https://www.montejurra.com/wp-content/uploads/2026/06/Anuncio-Tecnico-O.T.pdf','bases'],
    [bases,'bases'],
    ['https://sedeelectronica.montejurra.com/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Servicios de Montejurra S.A./);
  assert.match(call.description,/SERTECMA S.L./);
  assert.equal(parseMontejurraDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMontejurraDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Servicios de Montejurra S.A.',
    'SERTECMA S.L.',
    'Estella / Lizarra',
    'Ayuntamiento de Estella-Lizarra',
    'Concejo de Montejurra',
    'Mancomunidad de Montejurra de Otro',
    'Mancomunidad de Otro',
  ])
    assert.throws(()=>parseMontejurraDetail(detailStructured(offerer),listing,now),offerer);
});

test('Montejurra keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseMontejurraSearch(cardLegacy())[0];
  const mismatched=parseMontejurraDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples de la Mancomunidad de Montejurra'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra');
  assert.equal(mismatched.organization,'Mancomunidad de Montejurra');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseMontejurraDetail(legacyDetail({heading:'1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra',offerer:'Servicios de Montejurra S.A.'}),legacyListing,now));

  const matching=parseMontejurraDetail(legacyDetail({heading:'1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseMontejurraSearch(card(
    callUrl,
    'Técnico/a de oficina técnica',
    'Técnico/a de oficina técnica Ofertante: MANCOMUNIDAD DE MONTEJURRA (Estella-Lizarra - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseMontejurraDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseMontejurraDetail(legacyDetail({heading:'1 plaza de técnico/a de oficina técnica de la Mancomunidad de Montejurra',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeMontejurraCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeMontejurraCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Montejurra rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMontejurra(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Montejurra accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(MONTEJURRA_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeMontejurra(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [MONTEJURRA_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...MONTEJURRA_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeMontejurra(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Técnico/a de oficina técnica',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
