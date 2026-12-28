import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  URZAINQUI_IVAP_SEARCH,
  URZAINKI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_IVAP_SEARCH,
  UDALA_DE_URZAINQUI_IVAP_SEARCH,
  UDALA_DE_URZAINKI_IVAP_SEARCH,
  URZAINQUIKO_UDALA_IVAP_SEARCH,
  URZAINKIKO_UDALA_IVAP_SEARCH,
  URZAINQUI_URZAINKI_IVAP_SEARCH,
  URZAINQUI_URZAINKI_UNSPACED_IVAP_SEARCH,
  URZAINKI_URZAINQUI_IVAP_SEARCH,
  URZAINKI_URZAINQUI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_URZAINKI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_URZAINKI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_URZAINQUI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_URZAINQUI_UNSPACED_IVAP_SEARCH,
  URZAINQUI_IVAP_SEARCHES,
  parseUrzainquiSearch,
  parseUrzainquiDetail,
  dedupeUrzainquiCalls,
  scrapeUrzainqui,
} from '../scripts/scrapers/urzainqui';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-urzainqui/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/113/Anuncio-44/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/urzainqui_peon/es_def/adjuntos/Temario_Urzainqui.pdf';
const municipalBasesHttp='http://www.urzainqui.es/media/2027/01/bases.pdf#page=2';
const sedeBases='http://urzainqui-urzainki.sedelectronica.es/media/bases.pdf';

const variantLabels=[
  'URZAINQUI',
  'URZAINKI',
  'AYUNTAMIENTO DE URZAINQUI',
  'AYUNTAMIENTO DE URZAINKI',
  'UDALA DE URZAINQUI',
  'UDALA DE URZAINKI',
  'URZAINQUIKO UDALA',
  'URZAINKIKO UDALA',
  'URZAINQUI / URZAINKI',
  'URZAINQUI/URZAINKI',
  'URZAINKI / URZAINQUI',
  'URZAINKI/URZAINQUI',
  'AYUNTAMIENTO DE URZAINQUI / URZAINKI',
  'AYUNTAMIENTO DE URZAINQUI/URZAINKI',
  'AYUNTAMIENTO DE URZAINKI / URZAINQUI',
  'AYUNTAMIENTO DE URZAINKI/URZAINQUI',
];
const activeHashes=[
  '15320cad914c0f7e1f2cbafe9e5fb44985bdfa29319db61527a296fc053fdf82',
  'bbbcfbd1da841e9a60c7f3fe59e63408f671a75953a146d87013118aacce0680',
  '5114d4ad21805f11bbdd3bead3d76fb86f2259ee94e3561d89395d46ad38d7b1',
  '23b49b3078dd7d81d6909e38bd20ed4aa2dca9d0082e617acfd9d60f9b5a6de3',
  'ba7cdedfa5e137ce764423a067d66723bf1b7e0e33d722b01e58a4338bac41c1',
  'cc5e24157ee6912a5cd26381c5a24546494e914bfb362e12e5c1636254abe3be',
  '8f27a90005d85414e269a4ee11ce470dc5e7fec2735bca5e8c90c13f11156b74',
  'c40e3a9658f9e38f66ef96bb63225376675e91365f38741cde8aeebfc2c0d049',
  'cc5c186c29b96adabf3d1c38988ca27f61a065970397dc694704d144d33bedb9',
  'a4c73c986c6459a19a43eb534539a7bfe877245b983dd18af4007c5dc566107c',
  'b7fbe5a932044be0407b6379ef259ad3b3d664594fa76362f71c064bf4dd6e90',
  '88b089735e84a878836e154995bd2396e2b3da2b1c6595943699d624d6f6d5cb',
  'bf7a2ad6065c106894b091d0080dad58d3250feb4961cdec4f28be598f793f09',
  'd9460708955a4b65c0c9a7b233869a299aeed0079ab2ace4af478c1a3fd6492c',
  '9617ae8bdda153a97d6f906434af6d2a62da9172d0216397600eeeec050f4f27',
  '480d40686c3c4e64df7e2baf21bb6b85cb696ee1aef04a048f63310047a40971',
];
const allTimeHashes=[
  '525c2102966c79b2edba8f1cb9b75bc4d7cff50f787f239a800e37680bb1401a',
  '58a98f0cf1d1c6d94210897d06de31cfb2328b09b19d1708e4e1f467b976ff46',
  'fda75e63d6e244e76996fc5422fbe19084458885076c5b42e3b1657597384fc2',
  '1ec9d295e1385645436532ffa504f4599ef705e13ff76dbe1bba7e3dd29d38a1',
  'aad81028b1ead6fbb25be4bab9887db1f1705e9e5b7707bc03b63dee7ec798d8',
  '1965a46b47bd1ba1ef621219597853d06ad8769c9ba9d8db2cc13e69b549c877',
  'bbc3d940ddce9c38a39db0b4ab9b503b339dc8166372f9e3218a5bbd8c3136c3',
  '7648d20769f5043f845699348ca376612852aef30a5e022459530b803b7dd73b',
  '22521ed648e25aa3e2402d1748b9c8b7485d3e1bf93d7a6e80e9967aeb5b4de7',
  '47912e815ee3407923255d281395778e52858bbbfcbac935a3c855454b85270d',
  'cfae3e020c099e33425ba2384fc91ec6f4bf8da61eb6470dea4393e4eaf6b727',
  '9a61d8c7b80e7ca05d33299f4b7e94228df2c79ce3d78ce0c71baa90207ecb54',
  'd4842fe832d06294aef51104b7d9494c121b7f01f77782df08b55f3a2ddb1195',
  '073aa262f559121d03f892aa121812a4f8da025c375dec5db9f3ab5a4fc1fed3',
  '10d49ba59665b54563f71fd0c5e6362ec39e15fc0649c581f735d9c7199cf62e',
  'e00d61a5f3f5228b8915fd6adf0a3fa1143e21f8b1fba66289367e458fc4b64e',
];
const searchUrls=[
  URZAINQUI_IVAP_SEARCH,
  URZAINKI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_IVAP_SEARCH,
  UDALA_DE_URZAINQUI_IVAP_SEARCH,
  UDALA_DE_URZAINKI_IVAP_SEARCH,
  URZAINQUIKO_UDALA_IVAP_SEARCH,
  URZAINKIKO_UDALA_IVAP_SEARCH,
  URZAINQUI_URZAINKI_IVAP_SEARCH,
  URZAINQUI_URZAINKI_UNSPACED_IVAP_SEARCH,
  URZAINKI_URZAINQUI_IVAP_SEARCH,
  URZAINKI_URZAINQUI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_URZAINKI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINQUI_URZAINKI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_URZAINQUI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URZAINKI_URZAINQUI_UNSPACED_IVAP_SEARCH,
];

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE URZAINQUI')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Urzainqui - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral fijo Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui Ofertante: Ayuntamiento de Urzainqui (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE URZAINQUI')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Laboral fijo')+
  field('Tipo de contrato','Laboral fijo')+
  field('Grupo','D')+
  field('Titulación','Graduado escolar o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 15 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${sedeBases}">Bases</a><a href="http://www.izaga.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Urzainqui'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso de méritos libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Urzainqui IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(URZAINQUI_IVAP_SEARCHES.length,16);
  assert.deepEqual([...URZAINQUI_IVAP_SEARCHES],searchUrls);
  const encoded=[
    'URZAINQUI','URZAINKI','AYUNTAMIENTO%20DE%20URZAINQUI','AYUNTAMIENTO%20DE%20URZAINKI',
    'UDALA%20DE%20URZAINQUI','UDALA%20DE%20URZAINKI','URZAINQUIKO%20UDALA','URZAINKIKO%20UDALA',
    'URZAINQUI%20%2F%20URZAINKI','URZAINQUI%2FURZAINKI','URZAINKI%20%2F%20URZAINQUI','URZAINKI%2FURZAINQUI',
    'AYUNTAMIENTO%20DE%20URZAINQUI%20%2F%20URZAINKI','AYUNTAMIENTO%20DE%20URZAINQUI%2FURZAINKI',
    'AYUNTAMIENTO%20DE%20URZAINKI%20%2F%20URZAINQUI','AYUNTAMIENTO%20DE%20URZAINKI%2FURZAINQUI',
  ];
  searchUrls.forEach((url,index)=>{
    assert.equal(new URL(url).hostname,'www.ivap.euskadi.eus');
    assert.ok(url.includes(`rrhhSponsor.EQ.${encoded[index]},rrhhEndDate.GTE.TODAY`),encoded[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('urzainqui'));
  const source=sources.find(item=>item.id==='urzainqui');
  assert.equal(source?.url,URZAINQUI_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/URZAINQUIKO UDALA/);
  assert.match(source?.coverage??'',/Roncal \/ Erronkari/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,any>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-245');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('urzainqui'));
  assert.equal(entry?.officialEmploymentUrl,URZAINQUI_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hamasei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2022ko konkurtsopeko deialdi historikoa/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,URZAINQUI_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,URZAINQUI_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['urzainqui']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/source-access-limited/);
  assert.match(review?.priorReview??'',/urzainqui-urzainki\.sedelectronica\.es\/info\.0/);
  assert.match(review?.note??'',/sixteen exact sponsor labels/);
  assert.match(review?.note??'',/Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado/);
  assert.match(review?.note??'',/BON 2022\/243\/29/);
  assert.match(review?.note??'',/L2215693/);
  assert.match(review?.note??'',/62\.5% jornada/);
  assert.match(review?.note??'',/BON 2022\/95\/31/);
  assert.match(review?.note??'',/L2206804/);
  assert.match(review?.note??'',/L2301884/);
  assert.match(review?.note??'',/fourteen notices/);
  assert.match(review?.note??'',/historical closed calls/);
  assert.match(review?.note??'',/No current or open municipal staff selection call was found/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,URZAINQUI_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,activeHashes[0]);
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URZAINQUI;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,allTimeHashes[0]);
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,16);
  assert.deepEqual(review?.ivapSearchVariants?.map((row:any)=>row.label),variantLabels);
  (review?.ivapSearchVariants??[]).forEach((variant:any,index:number)=>{
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.equal(variant.activeSearchSha256,activeHashes[index]);
    assert.equal(variant.allTimeSearchSha256,allTimeHashes[index]);
    assert.equal(variant.activeSearchUrl,searchUrls[index]);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  });
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,2);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,2);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Vacante Juez de Paz en Urzainqui.');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/vacante-juez-de-paz-en-urzainqui/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'3b879c0946ee3d219e82f2e164fe07c7d101d1661d5a0cf7cdbbdd345d6068cf');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_urzain_juezpaz/es_def/data/es_r01dpd01468aaa8e5b36e3392c8ab464ab51708a7');
  assert.equal(historical[0]?.dataSha256,'e3c435fa44b1addecc3f37c9c4331cc569e631f7d14f9743771b58222a8a6e15');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/113/44');
  assert.equal(historical[0]?.bulletinSha256,'84b006ea77a567a97d07fc72ee157b2ab32b1dd290d66d307f402aca4f74512c');
  assert.equal(historical[0]?.noticeCode,'L1408204');
  assert.equal(historical[0]?.publishedAt,'2014-06-11');
  assert.equal(historical[0]?.startDate,'2014-06-11');
  assert.equal(historical[0]?.endDate,'2014-06-26');
  assert.match(historical[0]?.note??'',/José María Baines Conget/);
  assert.equal(historical[1]?.year,2016);
  assert.equal(historical[1]?.title,'Juez de Paz titular y suplente en Urzainqui');
  assert.equal(historical[1]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-urzainqui/webivap00-a2enpleg/es/');
  assert.equal(historical[1]?.detailSha256,'c7a99cc77f5af8a4599b73c595b2c22716c0961d62da5b12872e0ea3a7b6741b');
  assert.equal(historical[1]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/urzainki_bakeepai_tit_ordezko/es_def/data/es_r01dtpd1592aebc24718dce0d730399a5fd5e4efb0');
  assert.equal(historical[1]?.dataSha256,'4f5fa9fd897da1b08a8c3c18ecc737c177b01f4d1262ea9afab31db5fc23a5f9');
  assert.equal(historical[1]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2016/246/91');
  assert.equal(historical[1]?.bulletinSha256,'7e44f6e1b07d1e3bfb87e095933c3e760d1b7d42028102dcab6631e7f6c1affe');
  assert.equal(historical[1]?.noticeCode,'L1614098');
  assert.equal(historical[1]?.publishedAt,'2016-12-23');
  assert.equal(historical[1]?.startDate,'2016-12-26');
  assert.equal(historical[1]?.endDate,'2017-01-16');
  assert.match(historical[1]?.note??'',/two vacancies/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,14);
  assert.equal(bon?.municipalTitleResults,1);
  assert.equal(bon?.organoSearchSha256,'41f02f9e5abffd315aa0c29ede12980b921467ee75860a934fd4ab9122fa50ff');
  assert.equal(bon?.titleSearchSha256,'bc1c5b61986db8a30eed6095d90fe00b9190d9ccb116a20ec7bd4c4f26b4ffa3');
  assert.equal(bon?.urzainkiOrganoResults,0);
  assert.equal(bon?.urzainkiOrganoSearchSha256,'a47fc65ea279ece118028810be24cc5f5d4bd0ce3a5eebd02206902f14f016c8');
  assert.equal(bon?.ayuntamientoOrganoResults,0);
  assert.equal(bon?.ayuntamientoOrganoSearchSha256,'2aa57cea6f28cae616498f43566efe9a3063d2c12ab63fa5c6a87aee4cdcd1a3');
  assert.equal(bon?.ayuntamientoUrzainkiOrganoResults,0);
  assert.equal(bon?.ayuntamientoUrzainkiOrganoSearchSha256,'23d1e49a18b36cd3798792130250a1c9b81ee7a8083d23151cd8c08363431e4c');
  assert.equal(bon?.urzainkiTitleSearchSha256,'00e4a72fa9ead432ad6c60e862eac55a3e7b1a898937bdd48c2df6e9f26b3942');
  assert.equal(bon?.allAnnouncementOrganoResults,175);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'33ee2bbe7423ccc33388d9747eb7371abb410342da8ee14a87af6d679417392e');
  assert.equal(bon?.municipalOrganoNotices?.length,14);
  assert.deepEqual(bon?.municipalOrganoNotices?.map((row:any)=>row.noticeCode),[
    'L2301884','L2215693','L2206804','L0913129','L0901227','L0812607','L0810245','L0804064','L0801114','L0705382','L0700589','L0606258','L0511782','L0408643',
  ]);
  assert.equal(bon?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2023/34/20');
  assert.equal(bon?.municipalOrganoNotices?.[0]?.sha256,'7f4fc49043a7a65f2f507d8c9cc48edc1dd00fc8e35e9cea71bad9ebfa55d49a');
  assert.equal(bon?.municipalOrganoNotices?.[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/243/29');
  assert.equal(bon?.municipalOrganoNotices?.[1]?.sha256,'97ad64ab54dcfe28beaeaa75750407898ff20b9db1b94a7e9561af890e0109ec');
  assert.equal(bon?.municipalOrganoNotices?.[1]?.publishedAt,'2022-12-05');
  assert.match(bon?.municipalOrganoNotices?.[1]?.note??'',/Peón de servicios múltiples/);
  assert.match(bon?.municipalOrganoNotices?.[1]?.note??'',/15 natural days/);
  assert.equal(bon?.municipalOrganoNotices?.[2]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/95/31');
  assert.equal(bon?.municipalOrganoNotices?.[2]?.sha256,'b68eb304ca8dbd33060ebcd7ca6c437e4b1afe0486f17928f208015ab2edb992');
  assert.equal(bon?.municipalTitleNotices?.length,1);
  assert.equal(bon?.municipalTitleNotices?.[0]?.noticeCode,'L2215693');
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2450000');
  assert.equal(review?.directorySha256,'e900d6bc44fe1bcfa1c05fcf4a0a66f11b19bc58327d803ec976fb8766f2682d');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.urzainqui.es/');
  assert.equal(review?.municipalHomepageOutcome,'https-connection-reset-http-200');
  assert.equal(review?.municipalHomepageSha256,'e9a519288d863280cd3402d5738a0ab3773ba3eb5cc5f21cdd9e67500a35a7bf');
  assert.equal(review?.municipalRobotsSha256,'e9b193abda2b7f491b686cfb5bcabaa5b632eb1c6abe7fa98bdad70df6a4dc60');
  assert.equal(review?.municipalCategoriesApiCount,1);
  assert.equal(review?.municipalPostsApiCount,1);
  assert.equal(review?.municipalPagesApiCount,22);
  assert.equal(review?.municipalMediaApiCount,21);
  assert.equal(review?.municipalSitemapSha256,'6f70b3fff4d01d183737976714081cb2aef5b7abd7989fb5d07ce0e124d611c5');
  assert.equal(review?.municipalPageSitemapSha256,'d21d81d0bb8c8e5f254197643cefbfc850cd6fbae428e11ccd34361fbae72a54');
  assert.equal(review?.municipalNewsSitemapSha256,'f97ccf277507cff2ca9f939f2abdd707a371fca50f382b24000288a8a750aa59');
  assert.equal(review?.municipalNewsSitemapUrlCount,3);
  assert.equal(review?.municipalPosts365Count,1);
  assert.match(review?.municipalEmploymentListingNote??'',/No dedicated reusable employment category or listing/);
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.equal(review?.electronicOfficeUrl,'https://urzainqui-urzainki.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'http-200-after-same-url-redirect-with-session-cookie');
  assert.equal(review?.electronicOfficeHomeSha256,'e4053ed49f567176026d56e49db1f6d22d29ffb17232e0176277c7c2848165c9');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Urzainqui accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUrzainquiSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUrzainquiSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUrzainquiSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUrzainquiSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'URZAINQUI',
    'URZAINKI',
    'URZAINQUI / URZAINKI',
    'URZAINQUI/URZAINKI',
    'URZAINKI / URZAINQUI',
    'URZAINKI/URZAINQUI',
    'AYUNTAMIENTO DE URZAINQUI',
    'AYUNTAMIENTO DE URZAINKI',
    'AYUNTAMIENTO DE URZAINQUI / URZAINKI',
    'AYUNTAMIENTO DE URZAINQUI/URZAINKI',
    'AYUNTAMIENTO DE URZAINKI / URZAINQUI',
    'AYUNTAMIENTO DE URZAINKI/URZAINQUI',
    'URZAINQUIKO UDALA',
    'URZAINKIKO UDALA',
    'UDALA DE URZAINQUI',
    'UDALA DE URZAINKI',
    'Ayuntamiento de Urzainqui',
    'Ayuntamiento de Urzainki',
    'Ayuntamiento de la Villa de Urzainqui',
    'Urzainqui (Navarra)',
    'Ayuntamiento de Urzainqui (Navarra)',
    'Urzainqui / Urzainki (Navarra)',
  ])
    assert.equal(parseUrzainquiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Residuos Sólidos Urbanos Irati',
    'Agrupación de Ayuntamientos de Urzainqui y Urzainqui',
    'Ayuntamiento de Isaba',
    'Ayuntamiento de Ezcároz',
    'Ayuntamiento de Roncal',
    'Concejo de Urzainqui',
    'Valle de Roncal',
    'Urzainqui / Otro',
    'Ayuntamiento de Urzainqui de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUrzainquiSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Urzainqui maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUrzainquiSearch(cardAdmin())[0];
  const call=parseUrzainquiDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'urzainqui');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Urzainqui / Urzainki');
  assert.equal(call.location,'Urzainqui / Urzainki');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'D');
  assert.match(call.educationText,/Graduado escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/113/Anuncio-44/','bases'],
    ['https://www.urzainqui.es/media/2027/01/bases.pdf','bases'],
    ['https://urzainqui-urzainki.sedelectronica.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('izaga.es')||doc.url===callUrl),false);
  assert.equal(parseUrzainquiDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUrzainquiDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.equal(parseUrzainquiDetail(detailStructured('URZAINKI'),listing,now).organization,'Ayuntamiento de Urzainqui / Urzainki');
  assert.equal(parseUrzainquiDetail(detailStructured('URZAINQUIKO UDALA'),listing,now).organization,'Ayuntamiento de Urzainqui / Urzainki');
  assert.equal(parseUrzainquiDetail(detailStructured('URZAINKIKO UDALA'),listing,now).organization,'Ayuntamiento de Urzainqui / Urzainki');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Urzainqui',
    'Ayuntamiento de Isaba',
    'Valle de Roncal',
    'Ayuntamiento de Urzainqui de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUrzainquiDetail(detailStructured(offerer),listing,now),offerer);
});

test('Urzainqui keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUrzainquiSearch(cardLegacy())[0];
  const mismatched=parseUrzainquiDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Urzainqui'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui');
  assert.equal(mismatched.organization,'Ayuntamiento de Urzainqui / Urzainki');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUrzainquiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUrzainquiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUrzainquiSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE URZAINQUI (Urzainqui - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUrzainquiDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUrzainquiDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urzainqui',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUrzainquiCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUrzainquiCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Urzainqui rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUrzainqui(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Urzainqui accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(URZAINQUI_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUrzainqui(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [URZAINQUI_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...URZAINQUI_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUrzainqui(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
