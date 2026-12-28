import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  VIDANGOZ_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_IVAP_SEARCH,
  UDALA_DE_VIDANGOZ_IVAP_SEARCH,
  UDALA_DE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZKO_UDALA_IVAP_SEARCH,
  VIDANGOZKO_UDALA_UNACCENTED_IVAP_SEARCH,
  BIDANKOZEKO_UDALA_IVAP_SEARCH,
  VIDANGOZ_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZ_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNSPACED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNACCENTED_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNACCENTED_UNSPACED_IVAP_SEARCH,
  VIDANGOZ_IVAP_SEARCHES,
  parseVidangozSearch,
  parseVidangozDetail,
  dedupeVidangozCalls,
  scrapeVidangoz,
} from '../scripts/scrapers/vidangoz';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-vidangoz/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/129/Anuncio-74/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/vidangoz_peon/es_def/adjuntos/Temario_Vidangoz.pdf';
const municipalBasesHttp='http://ayuntamientodevidangoz.es/media/2027/01/bases.pdf#page=2';
const sedeBases='http://vidangoz-bidankoze.sedelectronica.es/media/bases.pdf';

const variantLabels=[
  'VIDÁNGOZ',
  'VIDANGOZ',
  'BIDANKOZE',
  'AYUNTAMIENTO DE VIDÁNGOZ',
  'AYUNTAMIENTO DE VIDANGOZ',
  'AYUNTAMIENTO DE BIDANKOZE',
  'UDALA DE VIDÁNGOZ',
  'UDALA DE VIDANGOZ',
  'UDALA DE BIDANKOZE',
  'VIDÁNGOZKO UDALA',
  'VIDANGOZKO UDALA',
  'BIDANKOZEKO UDALA',
  'VIDÁNGOZ / BIDANKOZE',
  'VIDÁNGOZ/BIDANKOZE',
  'VIDANGOZ / BIDANKOZE',
  'VIDANGOZ/BIDANKOZE',
  'BIDANKOZE / VIDÁNGOZ',
  'BIDANKOZE/VIDÁNGOZ',
  'BIDANKOZE / VIDANGOZ',
  'BIDANKOZE/VIDANGOZ',
  'AYUNTAMIENTO DE VIDÁNGOZ / BIDANKOZE',
  'AYUNTAMIENTO DE VIDÁNGOZ/BIDANKOZE',
  'AYUNTAMIENTO DE VIDANGOZ / BIDANKOZE',
  'AYUNTAMIENTO DE VIDANGOZ/BIDANKOZE',
  'AYUNTAMIENTO DE BIDANKOZE / VIDÁNGOZ',
  'AYUNTAMIENTO DE BIDANKOZE/VIDÁNGOZ',
  'AYUNTAMIENTO DE BIDANKOZE / VIDANGOZ',
  'AYUNTAMIENTO DE BIDANKOZE/VIDANGOZ',
];
const activeHashes=[
  '121b68e1c61d81ed291c9349f37d8fdb126cd7be602d01fa8322ef7b4aab9d08',
  'c896c2173bdc4b879a7ae6cce1b42c0b66a7c53275ea8390441f06e27e41b85f',
  'a2156abcb84e9bfd46beb8f9fcc1dfb547d531f10b1cc2d2378398c101d38a98',
  '668a85f417c8e4948f8f99699be272acaa0d9df7c023a47d3c132da5c4931432',
  'b56915110d360c0ed7a457b797813efcc126cb7c53d5a27b3c454d5fceb0a2bd',
  '14330a366af928bff123e7bd92c4b0775aa62b9f315cbf0b6d08828749f74abf',
  'dde6ab2ebb0baba6a13c28771f0999aab1f178ffaa6bec2ea7c11ce5746189fa',
  '0a27656d88f93b07b999f1cd2b6781b3d9e2828cc49d5ba8837dd3829ab37d98',
  'cf5eee52290bc4b26ad90e50ca3a2fe73a453b6eb5b0ba5b281c4b72b9e1447a',
  '256ccdd97d084e7470a1f776ed7a608f127964d7309f39ef7b140c844279256b',
  '001c4b620e520ea27a49c21d5292f624b35fd9a58364c8667ab0ed9162ac42cc',
  '73c3aed32561b83668f07379af9aa89ee27f5259b6f987298cd45a7965040921',
  '089fccf58298a47529c8673d254da22a6752f6aa5c6ef34187a0ca4cca2b098d',
  '6e7707aa7daf688dff556c4edcbfa2ca91fdfc6379a20f2daf201f9b242b650d',
  '092e8e759fade2d5adc5abf3722c6d9e00d1137dba275993216c3a3a49c433de',
  '26ad108c99b2315415fa903a029e3b7b7aa50c412b248d16084b66329ec422cc',
  '934e570cbee139e13379264b3ecbc9240fc6745427b60019f09f274655f84b98',
  'e9283d18f41b04179f7349f295a3aa9ee130d87a3539fbcbc76aa4c50a039f00',
  '6e22d317c2f760d8d30f79ffc8132292ae24d288f516fa98cef4a5d6ad492406',
  '6317beb2c9a41f7b00651b9348d4507d5ebe752d2db0d9917c40efd1412c4aa1',
  '3bf4b7b9e16c00c3d1e5fc12394f0bdb75d494d6e2a4401f4dacb234f99c5c8e',
  '33899aeabed35c2eff16f019b8c8215b7177b874369bb3e7efd9f75eb19bef88',
  'bfa24301acd6d82cbe4e9d62e6ed591b0986617e512caed7384ce821cb14ba72',
  'fb7d8b61023117e34e78b65c991d39b3ff109a73228d64920efda6f09e0ddfbb',
  '97a0b21907455136acbcda71598ab67b3be1070858cda06b6abc39fa7fc60f81',
  'df5799bb9d61841898a954cb2c40b47d2eced0b42eaec2b803c10d8cf892ab43',
  'a9f5239d2ec327d39c7b5dfa6abc8b610ae73743b24533e8070d091291008068',
  '0ed271f62c640385a629bc931fb1660c5a81c6701d73face5f50d1a811c45e4c',
];
const allTimeHashes=[
  '32e5d99ffa06cdd08aa55bff435654c56d97bf59af5eadacd127173f52e07a87',
  'baebd18b5c6734df5846103cb31b50068fa229a091d477ea538239a91e73f647',
  '396790631ac0fbb86566f9b62790b2cde9ef30e649c2811f6d0d6eedbd059b56',
  '827c61c25e8760f9681c7d7e34be64d674f32c4dbe41b066cde777414f8c86fe',
  'a9231eda2c0e1164ac96813091c72a20bd4b48ce96acb1f30e1dde59c8fee475',
  '85fd4f459c2ce0af0965590849c15399df7d55b9693b7d01998c9c8efecbef6d',
  'b6b197c6cef2c67a70239d4624e07f8fc64eb54f82055d8e7e858000970e8776',
  'b4bf8bb765066bab3d0a610595c95b4ae9663f1bcd41a30862b4ce164d5c7d05',
  '96b468f4cbaddc91a8f21c039bfbfd2cf8ae1306efc4f14021783ab1ddd08d34',
  'ef77387b52efe5ecebd98c8d43def9adb3f20cf0edefcc6d798da20e733adf79',
  '562f04590cfd25536d526e22eaf8da8abd03e32f871b7d8ae55bd50d5bacbb4a',
  '49d7fe340bf80489e519cbc2234685a91541813bc3b137996ee0ffa69f05645e',
  'a128c31b1902432f727a5aa4196176ad772ecaab46d56eb98fe3e10aa24e9d5e',
  'f4e4b79b57b38ee72ae64da9b67c91e6f248e7fb5b64ac5453e0a8e640b0f769',
  '9478569063b75988a1fb110339be8a74b7f7b64c6d4bab018f7201cae7ba6297',
  '7e2d9396b4b23e932b2cd0ae6bf048154070682b98c37db77fa90d8810a21d98',
  '66baec83fee52d83d741419b2c4e8935a9ba7660fd975cc342f8f10edd4bc4b6',
  '103aec056a3e36992fff87b63daf77b568bbd57f119305c6cfbbc06378783d0d',
  '20fbca19f4277982f1125a468da2c866e22a2839f95a9e084b189a3f5bf4d6cc',
  '5dea4de749293c8c69b71f4672433bbe484afc1483c5485ffa1b5655c47467a7',
  '2e424e8243edf8b9d6d2ee1d9f39412d5121ffb955f220c9191ff649feed7ca9',
  '75b5e1f5a50876cfbba41ab8cc8e057ea5bf4ee4fa645e620a4096e7b0787f4c',
  '333108d828dcefce473dd59ad747fab67e4cc40e076b00e67a31c4ba51378c2d',
  'dfc64f736baaded2eb3fedde211bb1f7969002de1c0723ab877863ea1c90d1d2',
  'f4269220999b6f22f65ee611c48d401306e34955c2ec1b1e6b17e2cfd469b044',
  '51517cae4235d0360486ea3ba7943f7038312f055fdf764c390d52adb00e6504',
  'b7f8a8e69f5e6061599608b5bf53ad523bca3e46529027322097f1dff4f28c1c',
  'c9df39e4c2ef9458e2c3c76141039887e073c8aec44220ce76cff26fcc400197',
];
const searchUrls=[
  VIDANGOZ_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_IVAP_SEARCH,
  UDALA_DE_VIDANGOZ_IVAP_SEARCH,
  UDALA_DE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZKO_UDALA_IVAP_SEARCH,
  VIDANGOZKO_UDALA_UNACCENTED_IVAP_SEARCH,
  BIDANKOZEKO_UDALA_IVAP_SEARCH,
  VIDANGOZ_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZ_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_BIDANKOZE_IVAP_SEARCH,
  VIDANGOZ_UNACCENTED_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNSPACED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  BIDANKOZE_VIDANGOZ_UNACCENTED_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_BIDANKOZE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_VIDANGOZ_UNACCENTED_BIDANKOZE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_BIDANKOZE_VIDANGOZ_UNACCENTED_UNSPACED_IVAP_SEARCH,
];

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE VIDANGOZ')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Vidangoz - Navarra) Nº Plazas: 1 Tipo de contrato: Laboral fijo Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz Ofertante: Ayuntamiento de Vidangoz (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE VIDANGOZ')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="${sedeBases}">Bases</a><a href="http://www.garde.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Vidangoz'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso de méritos libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

test('Vidangoz IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(VIDANGOZ_IVAP_SEARCHES.length,28);
  assert.deepEqual([...VIDANGOZ_IVAP_SEARCHES],searchUrls);
  const encoded=[
    'VID%C3%81NGOZ',
    'VIDANGOZ',
    'BIDANKOZE',
    'AYUNTAMIENTO%20DE%20VID%C3%81NGOZ',
    'AYUNTAMIENTO%20DE%20VIDANGOZ',
    'AYUNTAMIENTO%20DE%20BIDANKOZE',
    'UDALA%20DE%20VID%C3%81NGOZ',
    'UDALA%20DE%20VIDANGOZ',
    'UDALA%20DE%20BIDANKOZE',
    'VID%C3%81NGOZKO%20UDALA',
    'VIDANGOZKO%20UDALA',
    'BIDANKOZEKO%20UDALA',
    'VID%C3%81NGOZ%20%2F%20BIDANKOZE',
    'VID%C3%81NGOZ%2FBIDANKOZE',
    'VIDANGOZ%20%2F%20BIDANKOZE',
    'VIDANGOZ%2FBIDANKOZE',
    'BIDANKOZE%20%2F%20VID%C3%81NGOZ',
    'BIDANKOZE%2FVID%C3%81NGOZ',
    'BIDANKOZE%20%2F%20VIDANGOZ',
    'BIDANKOZE%2FVIDANGOZ',
    'AYUNTAMIENTO%20DE%20VID%C3%81NGOZ%20%2F%20BIDANKOZE',
    'AYUNTAMIENTO%20DE%20VID%C3%81NGOZ%2FBIDANKOZE',
    'AYUNTAMIENTO%20DE%20VIDANGOZ%20%2F%20BIDANKOZE',
    'AYUNTAMIENTO%20DE%20VIDANGOZ%2FBIDANKOZE',
    'AYUNTAMIENTO%20DE%20BIDANKOZE%20%2F%20VID%C3%81NGOZ',
    'AYUNTAMIENTO%20DE%20BIDANKOZE%2FVID%C3%81NGOZ',
    'AYUNTAMIENTO%20DE%20BIDANKOZE%20%2F%20VIDANGOZ',
    'AYUNTAMIENTO%20DE%20BIDANKOZE%2FVIDANGOZ',
  ];
  searchUrls.forEach((url,index)=>{
    assert.equal(new URL(url).hostname,'www.ivap.euskadi.eus');
    assert.ok(url.includes(`rrhhSponsor.EQ.${encoded[index]},rrhhEndDate.GTE.TODAY`),encoded[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('vidangoz'));
  const source=sources.find(item=>item.id==='vidangoz');
  assert.equal(source?.url,VIDANGOZ_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/BIDANKOZEKO UDALA/);
  assert.match(source?.coverage??'',/Junta General del Valle de Roncal/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,any>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-252');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('vidangoz'));
  assert.equal(entry?.officialEmploymentUrl,VIDANGOZ_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hogeita zortzi babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2014ko Juez de Paz titular eta suplentearen deialdia/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,VIDANGOZ_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,VIDANGOZ_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['vidangoz']);
  assert.match(review?.priorReview??'',/2026-12-04T12:45:58Z/);
  assert.match(review?.priorReview??'',/official-site-reviewed-no-municipal-call-verified/);
  assert.match(review?.priorReview??'',/ayuntamientodevidangoz\.es/);
  assert.match(review?.note??'',/twenty-eight exact sponsor labels/);
  assert.match(review?.note??'',/Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado/);
  assert.match(review?.note??'',/BON 2014\/129\/74/);
  assert.match(review?.note??'',/L1409416/);
  assert.match(review?.note??'',/Alberto Mainz Urzainqui/);
  assert.match(review?.note??'',/thirteen notices/);
  assert.match(review?.note??'',/No current or open municipal staff selection call was found/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,VIDANGOZ_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,activeHashes[0]);
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.VID%C3%81NGOZ;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,allTimeHashes[0]);
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,28);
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
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.equal(historical[0]?.year,2014);
  assert.equal(historical[0]?.title,'Convocatoria elección Juez Paz titular y sustituto en Vidangoz.');
  assert.equal(historical[0]?.sponsor,'AYUNTAMIENTO DE VIDANGOZ');
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/convocatoria-eleccion-juez-paz-titular-y-sustituto-en-vidangoz/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'8def492946563289361d46f369ed0bf0d426be7d8906e9bd376cf547fd7edb3e');
  assert.equal(historical[0]?.dataUrl,'https://www.ivap.euskadi.eus/contenidos/empleo_publico/2014_vidangoz_jdepaz/es_def/data/es_r01dpd0146faee3a2a15862e2419b54bd97e49919');
  assert.equal(historical[0]?.dataSha256,'d04ea8967d0fcdb91a262998c78a8bea96175d4528525fb97187a08866939504');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2014/129/74');
  assert.equal(historical[0]?.bulletinSha256,'73a11a6b0df311e7d8ce603173613c8b043b19573b757512a3df7d04f92e0c49');
  assert.equal(historical[0]?.noticeCode,'L1409416');
  assert.equal(historical[0]?.publishedAt,'2014-07-03');
  assert.equal(historical[0]?.startDate,'2014-07-04');
  assert.equal(historical[0]?.endDate,'2014-07-21');
  assert.match(historical[0]?.note??'',/Alberto Mainz Urzainqui/);
  assert.match(historical[0]?.note??'',/fifteen business days/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,13);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'71004dcf481e42baf1f4462458e65ead1b0da5418fa3db21ed681dcbebc7cc45');
  assert.equal(bon?.titleSearchSha256,'08a73e6bdd909b4d8dd1dc7ea67feb802506b7ad616ee912eee7643c2ec3c0a5');
  assert.equal(bon?.plainOrganoResults,13);
  assert.equal(bon?.bidankozeOrganoResults,0);
  assert.equal(bon?.ayuntamientoOrganoResults,0);
  assert.equal(bon?.ayuntamientoPlainOrganoResults,0);
  assert.equal(bon?.municipalOrganoNotices?.length,13);
  assert.deepEqual(bon?.municipalOrganoNotices?.map((row:any)=>row.noticeCode),[
    'L0916075','L0901166','L0813480','L0810352','L0804404','L0800791','L0707890','L0702669','L0606211','L0601449','L0515107','L0512167','L0409724',
  ]);
  assert.equal(bon?.municipalOrganoNotices?.[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2009/72/74');
  assert.equal(bon?.municipalOrganoNotices?.[0]?.sha256,'fdac8c21f26943cf7f5d3f2e2345634c107f3582671a8c5af5f7ca60f1b48052');
  assert.match(bon?.municipalOrganoNotices?.[0]?.note??'',/plantilla orgánica/);
  assert.equal(bon?.municipalTitleNotices?.length,0);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2520000');
  assert.equal(review?.directorySha256,'fba8aea3f0152693ee44bc8a79d03216db1de6926ed5eb6d4ed988d64ce9e5de');
  assert.equal(review?.municipalHomepageUrl,'https://ayuntamientodevidangoz.es/');
  assert.equal(review?.municipalHomepageSha256,'a1013b32405f00c726e08eb1a8d9b8bf92ef8b5b777dcfa207e533f75987eecd');
  assert.equal(review?.municipalRobotsUrl,'https://ayuntamientodevidangoz.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'cbbd70e80c866d15e8f3d7c30bb3dfe75ddb95a0f2960b204dc1401c88f83dc8');
  assert.equal(review?.electronicOfficeUrl,'https://vidangoz-bidankoze.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://vidangoz-bidankoze.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/notice board/);
});

test('Vidangoz accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseVidangozSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseVidangozSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseVidangozSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseVidangozSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'VIDANGOZ',
    'BIDANKOZE',
    'VIDANGOZ / BIDANKOZE',
    'VIDANGOZ/BIDANKOZE',
    'BIDANKOZE / VIDANGOZ',
    'BIDANKOZE/VIDANGOZ',
    'AYUNTAMIENTO DE VIDANGOZ',
    'AYUNTAMIENTO DE BIDANKOZE',
    'AYUNTAMIENTO DE VIDANGOZ / BIDANKOZE',
    'AYUNTAMIENTO DE VIDANGOZ/BIDANKOZE',
    'AYUNTAMIENTO DE BIDANKOZE / VIDANGOZ',
    'AYUNTAMIENTO DE BIDANKOZE/VIDANGOZ',
    'VIDANGOZKO UDALA',
    'BIDANKOZEKO UDALA',
    'UDALA DE VIDANGOZ',
    'UDALA DE BIDANKOZE',
    'Ayuntamiento de Vidangoz',
    'Ayuntamiento de Bidankoze',
    'Ayuntamiento de la Villa de Vidangoz',
    'Vidangoz (Navarra)',
    'Ayuntamiento de Vidangoz (Navarra)',
    'Vidangoz / Bidankoze (Navarra)',
  ])
    assert.equal(parseVidangozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Mancomunidad de Residuos Sólidos Urbanos Irati',
    'Agrupación de Ayuntamientos de Vidangoz y Vidangoz',
    'Ayuntamiento de Isaba',
    'Ayuntamiento de Ezcároz',
    'Ayuntamiento de Roncal',
    'Concejo de Vidangoz',
    'Valle de Roncal',
    'Junta General del Valle de Roncal',
    'Mancomunidad de Residuos Sólidos Esca-Salazar',
    'Ayuntamiento de Burgui',
    'Ayuntamiento de Garde',
    'Ayuntamiento de Vidangoz / Otro',
    'Vidangoz / Otro',
    'Ayuntamiento de Vidangoz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseVidangozSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Vidangoz maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseVidangozSearch(cardAdmin())[0];
  const call=parseVidangozDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'vidangoz');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Vidangoz / Bidankoze');
  assert.equal(call.location,'Vidangoz / Bidankoze');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2014/129/Anuncio-74/','bases'],
    ['https://ayuntamientodevidangoz.es/media/2027/01/bases.pdf','bases'],
    ['https://vidangoz-bidankoze.sedelectronica.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url.includes('garde.es')||doc.url===callUrl),false);
  assert.equal(parseVidangozDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseVidangozDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  assert.equal(parseVidangozDetail(detailStructured('BIDANKOZE'),listing,now).organization,'Ayuntamiento de Vidangoz / Bidankoze');
  assert.equal(parseVidangozDetail(detailStructured('VIDANGOZKO UDALA'),listing,now).organization,'Ayuntamiento de Vidangoz / Bidankoze');
  assert.equal(parseVidangozDetail(detailStructured('BIDANKOZEKO UDALA'),listing,now).organization,'Ayuntamiento de Vidangoz / Bidankoze');
  for(const offerer of [
    'Mancomunidad de Servicios Administrativos de Izaga',
    'Mancomunidad de la Comarca de Pamplona',
    'Concejo de Vidangoz',
    'Ayuntamiento de Isaba',
    'Ayuntamiento de Burgui',
    'Ayuntamiento de Garde',
    'Junta General del Valle de Roncal',
    'Mancomunidad de Residuos Sólidos Esca-Salazar',
    'Valle de Roncal',
    'Ayuntamiento de Vidangoz de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseVidangozDetail(detailStructured(offerer),listing,now),offerer);
});

test('Vidangoz keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseVidangozSearch(cardLegacy())[0];
  const mismatched=parseVidangozDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Vidangoz'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz');
  assert.equal(mismatched.organization,'Ayuntamiento de Vidangoz / Bidankoze');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseVidangozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseVidangozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseVidangozSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE VIDANGOZ (Vidangoz - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseVidangozDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseVidangozDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Vidangoz',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeVidangozCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeVidangozCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Vidangoz rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeVidangoz(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Vidangoz accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(VIDANGOZ_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeVidangoz(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [VIDANGOZ_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...VIDANGOZ_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeVidangoz(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
