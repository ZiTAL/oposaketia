import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  ARTAZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ARTAZU_IVAP_SEARCH,
  ARTAZUKO_UDALA_IVAP_SEARCH,
  ARTAZU_ARTAZU_IVAP_SEARCH,
  AYUNTAMIENTO_DE_ARTAZU_ARTAZU_IVAP_SEARCH,
  UDALA_DE_ARTAZU_IVAP_SEARCH,
  ARTAZU_IVAP_SEARCHES,
  parseArtazuSearch,
  parseArtazuDetail,
  dedupeArtazuCalls,
  scrapeArtazu,
} from '../scripts/scrapers/artazu';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-artazu/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/artazu_aux_adm/es_def/adjuntos/Bases_Artazu.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/artazu_aux_adm/es_def/adjuntos/Bases_Artazu.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/artazu_aux_adm/es_def/adjuntos/Temario_Artazu.pdf';
const municipalBasesHttp='http://www.artazu.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE ARTAZU')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Artazu - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu Ofertante: Ayuntamiento de Artazu (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE ARTAZU')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Auxiliar administrativo/a')+
  field('Puesto','Auxiliar administrativo/a')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','C2')+
  field('Titulación','Título de Graduado en ESO, Graduado Escolar, FP1 o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Indicados en las bases de la convocatoria.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días hábiles desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Artazu'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Artazu IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(ARTAZU_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(ARTAZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARTAZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ARTAZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARTAZU,rrhhEndDate/);
  assert.match(ARTAZUKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARTAZUKO%20UDALA,rrhhEndDate/);
  assert.match(ARTAZU_ARTAZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.ARTAZU%20%2F%20ARTAZU,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_ARTAZU_ARTAZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20ARTAZU%20%2F%20ARTAZU,rrhhEndDate/);
  assert.match(UDALA_DE_ARTAZU_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20ARTAZU,rrhhEndDate/);
  assert.equal(ARTAZU_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('artazu'));
  const source=sources.find(item=>item.id==='artazu');
  assert.equal(source?.url,ARTAZU_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;
      ivapAllTimePaginationPresent?:boolean;ivapRobotsSha256?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;allTimeSearchSha256:string;activeRecordCount:number;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageSha256?:string;municipalRobotsSha256?:string;
      municipalPageSitemapSha256?:string;municipalPostSitemapSha256?:string;
      municipalPagesFeedSha256?:string;municipalPostsFeedSha256?:string;
      municipalTransparencyPageSha256?:string;
      electronicOfficeSha256?:string;electronicOfficeRobotsSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-039');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('artazu'));
  assert.equal(entry?.officialEmploymentUrl,ARTAZU_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['artazu']);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'f1c343e72916f2f3eadfc863e384b344f719f404d983ac046fc53844b8ba2095');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'1a993367e8051c885ab9acc5473cd8d25564305dac1062b2762f58c0b5d6a794');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'ARTAZU','AYUNTAMIENTO DE ARTAZU','ARTAZUKO UDALA','ARTAZU / ARTAZU','AYUNTAMIENTO DE ARTAZU / ARTAZU','UDALA DE ARTAZU',
  ]);
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[2]?.activeSearchSha256,'5c9d955fe0f21934f87c54500ae93c7d8060ac02f5744b2cb3f5e39ab538ffe3');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.[4]?.allTimeSearchSha256,'a3207a29bb944ed5434b48461fe00141ed3ece6bdd17139098784d35b7317c0c');
  assert.ok(entry?.employmentPageReview?.ivapSearchVariants?.every(row=>row.activeRecordCount===0&&row.allTimeFirstPageRecordCount===0&&row.allTimePaginationPresent===false));
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'868757c179a616e31343018e1a6926d1c983e7eb74e9853d1a5ab3c15d444f9c');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'bc80742702a81c39ec49195a139cfa7ec16189201aeea9f61ec1174bd08f97f6');
  assert.equal(entry?.employmentPageReview?.municipalPageSitemapSha256,'2d7cfad121348b5190a24e31fcf1d40eddac1fa753390c7a62cfb1fc173ffbf5');
  assert.equal(entry?.employmentPageReview?.municipalPostSitemapSha256,'4e1b82e4afc9a8a9cd50df9e130b0c4609ba858968ab9cee3944ab6edd5a7a5e');
  assert.equal(entry?.employmentPageReview?.municipalPagesFeedSha256,'04ab8cbe9866f44c3ed61af026ebbf836faf76c32667a090d30e7bb02fea49d0');
  assert.equal(entry?.employmentPageReview?.municipalPostsFeedSha256,'bbe83ea3b2985404a0ecc5ea6ba412015ab076d1e03e1edcc000948e946f314f');
  assert.equal(entry?.employmentPageReview?.municipalTransparencyPageSha256,'c76b4d216766318e162b55c89016725e60d828f998d1add3ab6e5007b6780615');
  assert.equal(entry?.employmentPageReview?.electronicOfficeSha256,'1916539f3accc10c188460155820ef5909eef3400cd06db058f41b70a616ad1a');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
});

test('Artazu accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseArtazuSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseArtazuSearch('<body>Menú de empleo</body>'));
  const listings=parseArtazuSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of ['ARTAZU','AYUNTAMIENTO DE ARTAZU','ARTAZU / ARTAZU','AYUNTAMIENTO DE ARTAZU / ARTAZU','ARTAZUKO UDALA','UDALA DE ARTAZU','Artazu (Navarra)','Artazuko Udala'])
    assert.equal(parseArtazuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Artajona','Concejo de Artazu','Mancomunidad de Servicios Sociales de Valdizarbe','Ayuntamiento de Artazu de Otro','Artazu / Otro'])
    assert.throws(()=>parseArtazuSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Artazu maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseArtazuSearch(cardAdmin())[0];
  const call=parseArtazuDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'artazu');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Artazu');
  assert.equal(call.location,'Artazu');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Auxiliar administrativo/a');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'C2');
  assert.match(call.educationText,/Graduado en ESO/i);
  assert.deepEqual(call.acceptedQualifications,['eso','fp-medio']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [bases,'bases'],
    [temario,'temario'],
    ['https://www.artazu.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseArtazuDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseArtazuDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.throws(()=>parseArtazuDetail(detailStructured('Concejo de Artazu'),listing,now));
  assert.throws(()=>parseArtazuDetail(detailStructured('Ayuntamiento de Artajona'),listing,now));
  assert.throws(()=>parseArtazuDetail(detailStructured('Mancomunidad de Servicios Sociales de Valdizarbe'),listing,now));
  assert.throws(()=>parseArtazuDetail(detailStructured('Ayuntamiento de Otro'),listing,now));
});

test('Artazu keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseArtazuSearch(cardLegacy())[0];
  const mismatched=parseArtazuDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Artazu'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu');
  assert.equal(mismatched.organization,'Ayuntamiento de Artazu');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseArtazuDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseArtazuDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseArtazuDetail(detailStructured(),parseArtazuSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseArtazuDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Artazu',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeArtazuCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeArtazuCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Artazu accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(ARTAZU_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeArtazu(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [ARTAZU_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_ARTAZU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARTAZUKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [ARTAZU_ARTAZU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_ARTAZU_ARTAZU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_ARTAZU_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeArtazu(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
