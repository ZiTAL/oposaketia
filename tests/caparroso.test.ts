import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CAPARROSO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CAPARROSO_IVAP_SEARCH,
  CAPARROSOKO_UDALA_IVAP_SEARCH,
  UDALA_DE_CAPARROSO_IVAP_SEARCH,
  CAPARROSO_CAPARROSO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_CAPARROSO_CAPARROSO_IVAP_SEARCH,
  CAPARROSO_IVAP_SEARCHES,
  parseCaparrosoSearch,
  parseCaparrosoDetail,
  dedupeCaparrosoCalls,
  scrapeCaparroso,
} from '../scripts/scrapers/caparroso';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-23T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/auxiliar-administrativo-caparroso/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://www.ivap.euskadi.eus/contenidos/empleo_publico/caparroso_aux_adm/es_def/adjuntos/Bases_Caparroso.pdf';
const basesHttp='http://www.ivap.euskadi.eus/contenidos/empleo_publico/caparroso_aux_adm/es_def/adjuntos/Bases_Caparroso.pdf#page=2';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/caparroso_aux_adm/es_def/adjuntos/Temario_Caparroso.pdf';
const municipalBasesHttp='http://www.caparroso.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE CAPARROSO')=>card(
  callUrl,
  'Auxiliar administrativo/a',
  `Auxiliar administrativo/a Ofertante: ${offerer} (Caparroso - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso',
  '1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso Ofertante: Ayuntamiento de Caparroso (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (02/05/2023 - 29/05/2023)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE CAPARROSO')=>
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
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Caparroso'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado en ESO, Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Auxiliar Administrativo/a por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'29/05/2023'}</div></div>`+
  (options.links??`<a href="${basesHttp}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Caparroso IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(CAPARROSO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  assert.match(CAPARROSO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CAPARROSO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CAPARROSO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CAPARROSO,rrhhEndDate/);
  assert.match(CAPARROSOKO_UDALA_IVAP_SEARCH,/rrhhSponsor\.EQ\.CAPARROSOKO%20UDALA,rrhhEndDate/);
  assert.match(UDALA_DE_CAPARROSO_IVAP_SEARCH,/rrhhSponsor\.EQ\.UDALA%20DE%20CAPARROSO,rrhhEndDate/);
  assert.match(CAPARROSO_CAPARROSO_IVAP_SEARCH,/rrhhSponsor\.EQ\.CAPARROSO%20%2F%20CAPARROSO,rrhhEndDate/);
  assert.match(AYUNTAMIENTO_DE_CAPARROSO_CAPARROSO_IVAP_SEARCH,/rrhhSponsor\.EQ\.AYUNTAMIENTO%20DE%20CAPARROSO%20%2F%20CAPARROSO,rrhhEndDate/);
  assert.equal(CAPARROSO_IVAP_SEARCHES.length,6);
  assert.ok(recurringSourceIds.includes('caparroso'));
  const source=sources.find(item=>item.id==='caparroso');
  assert.equal(source?.url,CAPARROSO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;
    employmentPageReview?:{
      outcome?:string;sourceIds?:string[];priorReview?:string;
      ivapActiveSearchSha256?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapRobotsSha256?:string;ivapOpenCallUrl?:string;ivapOpenCallDetailSha256?:string;ivapOpenCallBasesUrl?:string;
      ivapSearchVariants?:{label:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHttpsError?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;
      municipalEmploymentPageUrl?:string;municipalEmploymentPageSha256?:string;
      municipalPagesApiCount?:number;municipalPagesApiSha256?:string;municipalPagesApiPage2Sha256?:string;
      municipalPostsApiCount?:number;municipalPostsApiSha256?:string;
      municipalCurrentCallPageSha256?:string;municipalCurrentCallBasesSha256?:string;municipalCurrentCallAnnexSha256?:string;
      municipalRecentCallPageSha256?:string;municipalRecentCallBasesSha256?:string;municipalRecentCallAnnexSha256?:string;
      municipalTemporaryCallPageSha256?:string;municipalTemporaryCallBandoSha256?:string;municipalTemporaryCallBasesSha256?:string;
      electronicOfficeHomepageSha256?:string;electronicOfficeRobotsSha256?:string;entityRecordSha256?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-065');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('caparroso'));
  assert.equal(entry?.officialEmploymentUrl,CAPARROSO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-23');
  assert.equal(entry?.employmentPageReview?.outcome,'connected-partial');
  assert.deepEqual(entry?.employmentPageReview?.sourceIds,['caparroso']);
  assert.match(entry?.employmentPageReview?.priorReview??'',/2026-12-20T17:37:47Z/);
  assert.equal(entry?.employmentPageReview?.ivapActiveSearchSha256,'55742140cc583049f1ea538815e5c735273422679347f6d43a75f341ecb2996e');
  assert.equal(entry?.employmentPageReview?.ivapAllTimeSearchSha256,'4c97402abb18d781e9a41fe8ae4fe348bfc18b9128ad5e1a790d776d6981c2ac');
  assert.equal(entry?.employmentPageReview?.ivapActiveRecordCount,0);
  assert.equal(entry?.employmentPageReview?.ivapAllTimeFirstPageRecordCount,1);
  assert.equal(entry?.employmentPageReview?.ivapAllTimePaginationPresent,false);
  assert.equal(entry?.employmentPageReview?.ivapRobotsSha256,'5aabe932141b62afb6a5d5f97a08b9dd9278f7060d31284075d20bf52532d429');
  assert.equal(entry?.employmentPageReview?.ivapSearchVariants?.length,6);
  assert.deepEqual(entry?.employmentPageReview?.ivapSearchVariants?.map(row=>row.label),[
    'CAPARROSO','AYUNTAMIENTO DE CAPARROSO','CAPARROSOKO UDALA',
    'UDALA DE CAPARROSO','CAPARROSO / CAPARROSO','AYUNTAMIENTO DE CAPARROSO / CAPARROSO',
  ]);
  const variants=entry?.employmentPageReview?.ivapSearchVariants??[];
  assert.deepEqual(variants.map(row=>[row.label,row.activeSearchOutcome,row.activeRecordCount,row.allTimeSearchOutcome,row.allTimeFirstPageRecordCount,row.allTimePaginationPresent]),[
    ['CAPARROSO','explicit-empty',0,'records',1,false],
    ['AYUNTAMIENTO DE CAPARROSO','records',1,'records',7,false],
    ['CAPARROSOKO UDALA','explicit-empty',0,'explicit-empty',0,false],
    ['UDALA DE CAPARROSO','explicit-empty',0,'explicit-empty',0,false],
    ['CAPARROSO / CAPARROSO','explicit-empty',0,'explicit-empty',0,false],
    ['AYUNTAMIENTO DE CAPARROSO / CAPARROSO','explicit-empty',0,'explicit-empty',0,false],
  ]);
  assert.equal(variants[1]?.activeSearchSha256,'72584c10b76b393476cadd11d0e15df7306eef19e42141062b89aa141aba4961');
  assert.equal(variants[1]?.allTimeSearchSha256,'a839e98dbaff6954461554b55c4268799285bd5b1c611bcdf93e6024f2974b66');
  assert.equal(variants[5]?.allTimeSearchSha256,'5a6a55314492bdfaceca667d823d8d7f94f20e5d03e66fde4a11c21d200c3400');
  assert.equal(entry?.employmentPageReview?.ivapOpenCallUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1796883611276/es_def/index.shtml');
  assert.equal(entry?.employmentPageReview?.ivapOpenCallDetailSha256,'03bd3d0e7c837c904f60e9dc06c848553f91bb7440089c5b97be01c59df7cb91');
  assert.equal(entry?.employmentPageReview?.ivapOpenCallBasesUrl,'https://bon.navarra.es/es/anuncio/-/texto/2026/246/18');
  assert.equal(entry?.employmentPageReview?.municipalHomepageUrl,'http://www.caparroso.es/');
  assert.equal(entry?.employmentPageReview?.municipalHomepageSha256,'e2121eeb9ddb0b1cc328d1f18b46bc4376b18cb5cdcad08f83d74f23d7175ef8');
  assert.equal(entry?.employmentPageReview?.municipalHttpsError,'connection reset by peer');
  assert.equal(entry?.employmentPageReview?.municipalRobotsUrl,'http://www.caparroso.es/robots.txt');
  assert.equal(entry?.employmentPageReview?.municipalRobotsSha256,'8165debeafd708ade7d804ddddcb216dda995146111861959173c8f5e852d911');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPageUrl,'http://www.caparroso.es/empleo-publico/');
  assert.equal(entry?.employmentPageReview?.municipalEmploymentPageSha256,'c16d40c07a093c734d66e51ec2226988eee374fb869a7ee1f40eb69d3ea05e59');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiCount,125);
  assert.equal(entry?.employmentPageReview?.municipalPagesApiSha256,'9f296be4628260768c4e4a23f142055215fc04bafc04d66940490a8f8e334577');
  assert.equal(entry?.employmentPageReview?.municipalPagesApiPage2Sha256,'1c2df75ca93720130586af59e67c4a51672a2e1f25f550e2c370a05218217e68');
  assert.equal(entry?.employmentPageReview?.municipalPostsApiCount,44);
  assert.equal(entry?.employmentPageReview?.municipalPostsApiSha256,'36a5c5073fe63f3759378408273123e4c7b79bd6ed5867a4bb77228e4122d53d');
  assert.equal(entry?.employmentPageReview?.municipalCurrentCallPageSha256,'a03f403899707da0c81dfb4618e56c47e642ab1e5139c38d5102ec406d014f70');
  assert.equal(entry?.employmentPageReview?.municipalCurrentCallBasesSha256,'0b474e4319685082fafbe62948b4675cbc790505ed6730c8507782d53855d4ce');
  assert.equal(entry?.employmentPageReview?.municipalCurrentCallAnnexSha256,'7ae59d479429d895c58f3c64790a5a8ab0e98fa6631ad29bab27d929d870b57e');
  assert.equal(entry?.employmentPageReview?.municipalRecentCallPageSha256,'54b161cf5e6c3661146c628eefb2bcab83b677b24fc8023f5b59d4632bf5f333');
  assert.equal(entry?.employmentPageReview?.municipalRecentCallBasesSha256,'6590b86338e9d5a81c0f2dd84eac32db3ea231f3a0a84ef18b11897f87efa105');
  assert.equal(entry?.employmentPageReview?.municipalRecentCallAnnexSha256,'6275032521d8c9f86ea2c49d01e0c835934c643bf97d8aa1f58cb22ebeec044d');
  assert.equal(entry?.employmentPageReview?.municipalTemporaryCallPageSha256,'0def3d0247125ff24ca22dacd8b634f699ca09e597e15fcd0e3dfe317a854e34');
  assert.equal(entry?.employmentPageReview?.municipalTemporaryCallBandoSha256,'e5fd99b7159b07451c1e9808a7c3f2346f6b78cfdc3728a34664520ab07001b0');
  assert.equal(entry?.employmentPageReview?.municipalTemporaryCallBasesSha256,'660c7f09f55d8640edf17f7f6bcc493a540da064ac64fa00b43bce2b459306b3');
  assert.equal(entry?.employmentPageReview?.electronicOfficeHomepageSha256,'3854f4a0ca1c46f302d08af0323491e95b0481685e8c656ebb4b90b26574ea9c');
  assert.equal(entry?.employmentPageReview?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.equal(entry?.employmentPageReview?.entityRecordSha256,'f8afa42425a9b8a648acae21c2ba1b74afc69653798e6219b116b41ebc458259');
});
test('Caparroso accepts the explicit empty IVAP result and reads only target records with future windows',()=>{
  assert.deepEqual(parseCaparrosoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseCaparrosoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseCaparrosoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseCaparrosoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Auxiliar administrativo/a',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'CAPARROSO',
    'AYUNTAMIENTO DE CAPARROSO',
    'CAPARROSOKO UDALA',
    'UDALA DE CAPARROSO',
    'CAPARROSO / CAPARROSO',
    'AYUNTAMIENTO DE CAPARROSO / CAPARROSO',
    'Caparroso (Navarra)',
    'Caparrosoko Udala',
  ])
    assert.equal(parseCaparrosoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ['Caparroso del Campo','Concejo de Caparroso','Mancomunidad de Caparroso','Ayuntamiento de Caparroso de Otro','Caparroso / Otro'])
    assert.throws(()=>parseCaparrosoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Caparroso maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseCaparrosoSearch(cardAdmin())[0];
  const call=parseCaparrosoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'caparroso');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Caparroso');
  assert.equal(call.location,'Caparroso');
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
    ['https://www.caparroso.es/wp-content/uploads/2027/01/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseCaparrosoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseCaparrosoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Concejo de Caparroso','Mancomunidad de Caparroso','Ayuntamiento de Caparroso de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseCaparrosoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Caparroso keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseCaparrosoSearch(cardLegacy())[0];
  const mismatched=parseCaparrosoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Caparroso'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso');
  assert.equal(mismatched.organization,'Ayuntamiento de Caparroso');
  assert.equal(mismatched.deadline,'2023-05-29');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseCaparrosoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseCaparrosoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado en ESO/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const sameStructured=parseCaparrosoDetail(detailStructured(),parseCaparrosoSearch(cardAdmin('cerrado','02/05/2023 - 29/05/2023'))[0],now);
  const matchingWithBases=parseCaparrosoDetail(legacyDetail({heading:'1 plaza de Auxiliar Administrativo/a en el Ayuntamiento de Caparroso',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeCaparrosoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeCaparrosoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Caparroso rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeCaparroso(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Caparroso accepts the explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(CAPARROSO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeCaparroso(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [CAPARROSO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    [AYUNTAMIENTO_DE_CAPARROSO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CAPARROSOKO_UDALA_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [UDALA_DE_CAPARROSO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [CAPARROSO_CAPARROSO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [AYUNTAMIENTO_DE_CAPARROSO_CAPARROSO_IVAP_SEARCH,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'],
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeCaparroso(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Auxiliar administrativo/a',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
