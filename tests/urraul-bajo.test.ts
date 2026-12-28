import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  URRAUL_BAJO_IVAP_SEARCH,
  URRAUL_BAJO_UNACCENTED_IVAP_SEARCH,
  URRAULBEITI_IVAP_SEARCH,
  URRAUL_BEITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAULBEITI_IVAP_SEARCH,
  URRAUL_BAJO_URRAULBEITI_IVAP_SEARCH,
  URRAUL_BAJO_URRAULBEITI_UNSPACED_IVAP_SEARCH,
  URRAUL_BAJO_ACCENTED_URRAULBEITI_IVAP_SEARCH,
  URRAUL_BAJO_ACCENTED_URRAULBEITI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_URRAULBEITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_URRAULBEITI_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_ACCENTED_URRAULBEITI_IVAP_SEARCH,
  AYUNTAMIENTO_DE_URRAUL_BAJO_ACCENTED_URRAULBEITI_UNSPACED_IVAP_SEARCH,
  URRAULBEITIKO_UDALA_IVAP_SEARCH,
  UDALA_DE_URRAULBEITI_IVAP_SEARCH,
  UDALA_DE_URRAUL_BAJO_IVAP_SEARCH,
  UDALA_DE_URRAUL_BAJO_UNACCENTED_IVAP_SEARCH,
  URRAUL_BAJO_IVAP_SEARCHES,
  parseUrraulBajoSearch,
  parseUrraulBajoDetail,
  dedupeUrraulBajoCalls,
  scrapeUrraulBajo,
} from '../scripts/scrapers/urraul-bajo';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-urraul-bajo/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/61/Anuncio-49/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/urraul_bajo_peon/es_def/adjuntos/Temario_UrraulBajo.pdf';
const municipalBasesHttp='http://www.urraulbajo.es/wp-content/uploads/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE URRAÚL BAJO')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Urraúl Bajo - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo Ofertante: Ayuntamiento de Urraúl Bajo (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE URRAÚL BAJO')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','E')+
  field('Titulación','Título de Graduado Escolar, Formación Profesional de primer grado o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 30 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.urraulbajo.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Urraúl Bajo'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  "URRAÚL BAJO",
  "URRAUL BAJO",
  "URRAULBEITI",
  "URRAUL BEITI",
  "AYUNTAMIENTO DE URRAÚL BAJO",
  "AYUNTAMIENTO DE URRAUL BAJO",
  "AYUNTAMIENTO DE URRAULBEITI",
  "URRAUL BAJO / URRAULBEITI",
  "URRAUL BAJO/URRAULBEITI",
  "URRAÚL BAJO / URRAULBEITI",
  "URRAÚL BAJO/URRAULBEITI",
  "AYUNTAMIENTO DE URRAUL BAJO / URRAULBEITI",
  "AYUNTAMIENTO DE URRAUL BAJO/URRAULBEITI",
  "AYUNTAMIENTO DE URRAÚL BAJO / URRAULBEITI",
  "AYUNTAMIENTO DE URRAÚL BAJO/URRAULBEITI",
  "URRAULBEITIKO UDALA",
  "UDALA DE URRAULBEITI",
  "UDALA DE URRAÚL BAJO",
  "UDALA DE URRAUL BAJO"
];
const activeHashes=[
  "53a33d432d2c803e3f990293b97177eaca98fe1957d392b86ddac9b97133a950",
  "06d52bb152d828c4d23ed1b45b7541554ecc47f10b0083835776970df6ad884f",
  "f6c793c5a5ed6370ff1bc900e97d84534f1a54ad3d5cab8d50b39f5da9bb4574",
  "58f47fe85043a775d068acf6870a65e4b40179898ef74c477f417b80428baf73",
  "a6e58de6374d54ffc439c79cbd49791591bd0aa938fb131c1909943d03191e7b",
  "9837b980672d2aa38d08f84b8ad012feabdec3b5e1a83f051178ac28b798a8dc",
  "ead06638a8b34e2a2ba09ce934eed674f886f11edd434d9b98bb01066af86bb2",
  "2e080040b3f33cd6a45e92f85544bf2fea3fbda2e8b72b8751044625f71bd60b",
  "10603c413345118430922c1b444104014668ff5b22b367d63c46cfb5a0bf0ef7",
  "05d2a3d4ad3874bb83234cc11a7b5fd6986e93bdc283b89c493df85b3a56a20a",
  "fa4c678a4d1e579677ae2e78dd18e926a5701d6b0bd3d6f6db6aa87af7965032",
  "37cf242d1a497b850c1be8c51363c110c5749a437477793ee5d7af280e5c6ea4",
  "fe4aa75f8b59ae9007746b06b46f7229b3a14275e3a4a5f1a78dc005af17a41e",
  "7e01a427a3afb8f326b1f17fa220d9d92bf74f91d1bffc176f74aac840a738a2",
  "83b20a5d30e853071ae4b89f76d4f587ccc522f3b6dabd7d251e3082f1a72596",
  "c228bca9ba1a5e2ea9eb9bdc92625b26651cba5929651a2852cbb21422b24579",
  "52b352ea43ce875f19b03b19feb14b87ce42b0ffc706392ef80964a893174be0",
  "a369118d4333efefefa461892b144a7762b38f97627c899f7dc79bdb49239d29",
  "29230d35293af46a62bb371bb3d1f25305360da6c8b4122d11da8cd00151f7e3"
];
const allTimeHashes=[
  "32a2d8a1a4d50fa4f6367b3c944889d2446475eb51aa3ec8cd7ecabf4746df70",
  "24466948d9a2a29be75458beae6d72e6756fe77b78f17379468ba45af1d952ef",
  "fdfa2b73a6ee00eef480d0efcbce291011f9ae493632ffdb45f88d29aa9c4c81",
  "46aee2813149a3dad15fd366fa85285a38c2868d7e860f447126d4200421cca6",
  "bee750bb0adc0be00f09dd41ff758c6b4e02be704e359f8c6f2a4ecce75e5a6f",
  "6bf76701bbef7141a00ccff65976bd93c894785a2192adbad44666b6583559ff",
  "9335c6673671a16b623ba9e652c1bad824b8360f363dd7b0cdb4a31883df8904",
  "b34d677b9778367a40addef173f221eb6eb27709c0d6c1942669e5e45a63cdae",
  "52ff718a4d7a7a4e1112d363c4e86c4faf41c34ca0cc7cc24380a20734fa65d0",
  "750e2d5c60893a45abbeb9bc805ef43b6fb86ae46819d22dbcd1de4635f3e25f",
  "394c93dce80dec6aff07fcf8e53d5912787b77f7d7e42a7dcbff7f5018d80dad",
  "2078f774f20273239ddb91422cd13080a0f23a96d513b12eb06593441a432b0b",
  "0299790fb8dee9874aeb3de6b0e354e9051c561e8636005d4099bc32885de2fd",
  "3455ebee24560006352593c8ed87ca6bef46432126a53a812425c3ce21d981b7",
  "93fb382c059f83f6f11a91b4e824e9f7b4dccbde98cd8142bc910c3bfa5be850",
  "8eca09eea69d8f142d516cd5114aa91760f98f735de76be187aadd8e2f4927f9",
  "e418fe46a8d282846ca484d6d04aaa4a3257205baa772de3f7bf2a3f53a2cecd",
  "4156bb8bfa68b72c21038a31eb49f5fd772010cfe58109a0beed9d5b24f30f86",
  "3bdea5563552a7323aeb7d199fb81d5e3715f905f4518f190e8d8151c5ac7184"
];
const activeUrls=[
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRA%C3%9AL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAUL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAUL%20BEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRA%C3%9AL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRAUL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAUL%20BAJO%20%2F%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAUL%20BAJO%2FURRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRA%C3%9AL%20BAJO%20%2F%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRA%C3%9AL%20BAJO%2FURRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRAUL%20BAJO%20%2F%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRAUL%20BAJO%2FURRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRA%C3%9AL%20BAJO%20%2F%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.AYUNTAMIENTO%20DE%20URRA%C3%9AL%20BAJO%2FURRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRAULBEITIKO%20UDALA,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20URRAULBEITI,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20URRA%C3%9AL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;",
  "https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UDALA%20DE%20URRAUL%20BAJO,rrhhEndDate.GTE.TODAY;pp:r01PageSize.10,r01NavBarBlockSize.10;"
];

test('Urraúl Bajo IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(URRAUL_BAJO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const urls=[
    URRAUL_BAJO_IVAP_SEARCH,
    URRAUL_BAJO_UNACCENTED_IVAP_SEARCH,
    URRAULBEITI_IVAP_SEARCH,
    URRAUL_BEITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_UNACCENTED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAULBEITI_IVAP_SEARCH,
    URRAUL_BAJO_URRAULBEITI_IVAP_SEARCH,
    URRAUL_BAJO_URRAULBEITI_UNSPACED_IVAP_SEARCH,
    URRAUL_BAJO_ACCENTED_URRAULBEITI_IVAP_SEARCH,
    URRAUL_BAJO_ACCENTED_URRAULBEITI_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_URRAULBEITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_URRAULBEITI_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_ACCENTED_URRAULBEITI_IVAP_SEARCH,
    AYUNTAMIENTO_DE_URRAUL_BAJO_ACCENTED_URRAULBEITI_UNSPACED_IVAP_SEARCH,
    URRAULBEITIKO_UDALA_IVAP_SEARCH,
    UDALA_DE_URRAULBEITI_IVAP_SEARCH,
    UDALA_DE_URRAUL_BAJO_IVAP_SEARCH,
    UDALA_DE_URRAUL_BAJO_UNACCENTED_IVAP_SEARCH
  ];
  assert.equal(URRAUL_BAJO_IVAP_SEARCHES.length,19);
  assert.deepEqual([...URRAUL_BAJO_IVAP_SEARCHES],urls);
  assert.deepEqual(activeUrls,urls);
  for(const [index,url] of urls.entries()){
    assert.ok(url.includes(`rrhhSponsor.EQ.${encodeURIComponent(variantLabels[index]).replace(/%2F/g,'%2F')}`),variantLabels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  }
  assert.ok(recurringSourceIds.includes('urraul-bajo'));
  const source=sources.find(item=>item.id==='urraul-bajo');
  assert.equal(source?.url,URRAUL_BAJO_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo/);
  assert.match(source?.coverage??'',/Mancomunidad de Servicios Sociales de Lumbier/);
  assert.match(source?.coverage??'',/URRAULBEITIKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<Record<string,unknown>>;
  const entry=entries.find(item=>item.id==='municipality-navarra-242') as any;
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('urraul-bajo'));
  assert.equal(entry?.officialEmploymentUrl,URRAUL_BAJO_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hemeretzi babesle-izen/);
  assert.match(entry?.note??'',/2017ko Juez de Paz/);
  assert.match(entry?.note??'',/2022\/237\/33/);
  assert.match(entry?.note??'',/HTTP/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,URRAUL_BAJO_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,URRAUL_BAJO_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['urraul-bajo']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/source-access-limited/);
  assert.match(review?.note??'',/nineteen exact sponsor labels/);
  assert.match(review?.note??'',/2017 Juez de Paz/);
  assert.match(review?.note??'',/2022\/237\/33/);
  assert.match(review?.note??'',/L2215534/);
  assert.match(review?.note??'',/Ofertas de Empleo/);
  assert.match(review?.note??'',/HTTP-only/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,URRAUL_BAJO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'53a33d432d2c803e3f990293b97177eaca98fe1957d392b86ddac9b97133a950');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.URRA%C3%9AL%20BAJO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'32a2d8a1a4d50fa4f6367b3c944889d2446475eb51aa3ec8cd7ecabf4746df70');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,19);
  assert.deepEqual(review?.ivapSearchVariants?.map((row:{label:string})=>row.label),variantLabels);
  for(const [index,variant] of (review?.ivapSearchVariants??[]).entries()){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.equal(variant.activeSearchSha256,activeHashes[index]);
    assert.equal(variant.allTimeSearchSha256,allTimeHashes[index]);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,1);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2017,'Juez de Paz titular y suplente en Urraul Bajo','2017-03-29','2017-04-28']);
  assert.equal(historical[0]?.detailSha256,'e665407702214560f1303e94311535c6752ab57eaab14fac61219da5acf0fdc1');
  assert.equal(historical[0]?.dataSha256,'0900f22f5d59fb7ac22a3569f59f1ac3e7ac54f38831699386c346cad9f0daf8');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2017/61/49');
  assert.equal(historical[0]?.bulletinSha256,'588d44333ecc7f6dd1966f9042bd1dd82b58a844a544fbf01f84332b08f59680');
  assert.equal(historical[0]?.noticeCode,'L1703181');
  assert.match(historical[0]?.note??'',/Not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,7);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'49802178e17b054ef255b9152869903516dcd23902eabb7f4e2dd7e410dd8904');
  assert.equal(bon?.titleSearchSha256,'e3c73751ae7601e6a175ce46b78cb42dbd14e11b2205b09e216ec1afa3efed7d');
  assert.equal(bon?.municipalOrganoNotices.length,7);
  assert.deepEqual(bon?.municipalOrganoNotices.map((row:{noticeCode:string})=>row.noticeCode),[
    'L2308491','L2215534','L2207300','L2207004','L0915712','L0810991','L0409673',
  ]);
  assert.equal(bon?.municipalOrganoNotices[1]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/237/33');
  assert.equal(bon?.municipalOrganoNotices[1]?.sha256,'bfbfe55648ea5ece443519788ec728d0fd2bc2cce4dce6a8292de2a7d5fb3d0e');
  assert.match(bon?.municipalOrganoNotices[1]?.note??'',/closed/);
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'0733089a67b1907943d198cfbfd6cda63b1c9b8e9730da2465950562213b4a37');
  assert.match(bon?.note??'',/dynamic (?:form )?tokens/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2420000');
  assert.equal(review?.directorySha256,'760f0a9107b04671bb90b5b726dd6e7b97053a8b89f7e43835ab40e5b90add97');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.urraulbajo.es/');
  assert.equal(review?.municipalHomepageSha256,'a2b56cd5632d7d143a44f96a4c3facec05a8c48846c1104b5d23a1b0054d5012');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-connection-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.urraulbajo.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'bee36490a20eb688a2d582bfc69a8b293429af016e0e24fd6296486cf4ebeb16');
  assert.equal(review?.municipalCategoriesApiSha256,'70a637d129b4761372c05b3ac1a61fef295f173eea3d389d55c231c3cca9126f');
  assert.equal(review?.municipalPostsApiSha256,'daa182912868d2b8317067b203b07e2da2368c3d5f1568db8990b23f91286e37');
  assert.equal(review?.municipalPostsApiCount,135);
  assert.equal(review?.municipalPagesApiSha256,'bf17a544c96940e1bfa0431f3b751917e11467e7f2b6c055021a29a9bacc3875');
  assert.equal(review?.municipalPagesApiCount,47);
  assert.equal(review?.municipalMediaApiCount,1191);
  assert.equal(review?.municipalPosts365Count,18);
  assert.equal(review?.municipalPosts365Sha256,'25c54f10a963c82169a60c00132d76ddfc8913622f10c7c334f7cee03a9de2dc');
  assert.equal(review?.municipalEmploymentPageUrl,'http://www.urraulbajo.es/ofertas-de-empleo/');
  assert.equal(review?.municipalEmploymentPageSha256,'b6ef40202681b3a079dfc065d50c89a8427843a150fcaafa96a0945668d7010a');
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.match(review?.municipalEmploymentListingNote??'',/No municipal-site scraper is added/i);
  const callsVerified=review?.municipalVerifiedCalls??[];
  assert.equal(callsVerified.length,2);
  assert.equal(callsVerified[0]?.bonUrl,'https://bon.navarra.es/es/anuncio/-/texto/2022/237/33');
  assert.equal(callsVerified[0]?.resolutionSha256,'9ca2967d54dab7ff69d256c251f2acc1cdd94e7b0d2df7a61356da46b5054183');
  assert.equal(callsVerified[1]?.basesSha256,'97d7918e172ecb98a18adccf2d00bbdcc37689aba2aa819798c4f0a5b5d59447');
  assert.equal(callsVerified[1]?.deadline,'2023-11-27');
  assert.equal(review?.electronicOfficeUrl,'https://sedeelectronica.urraulbajo.es/');
  assert.equal(review?.electronicOfficeSha256,'bd03ec1976b705af38f0477debc8afd7fdf96c74ab0ff772004ddb33595601a2');
  assert.equal(review?.electronicOfficeRobotsSha256,'d9363ee7601125b72108dc4c81b2e6a1f5c3ab642ec65dfc6f9ebc37b55c3600');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Urraúl Bajo accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUrraulBajoSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUrraulBajoSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUrraulBajoSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUrraulBajoSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of ["URRAÚL BAJO", "URRAUL BAJO", "URRAULBEITI", "URRAUL BEITI", "URRAÚL BAJO / URRAULBEITI", "URRAÚL BAJO/URRAULBEITI", "URRAUL BAJO / URRAULBEITI", "URRAUL BAJO/URRAULBEITI", "AYUNTAMIENTO DE URRAÚL BAJO", "AYUNTAMIENTO DE URRAUL BAJO", "AYUNTAMIENTO DE URRAULBEITI", "AYUNTAMIENTO DE URRAUL BAJO / URRAULBEITI", "AYUNTAMIENTO DE URRAÚL BAJO/URRAULBEITI", "URRAULBEITIKO UDALA", "UDALA DE URRAULBEITI", "UDALA DE URRAÚL BAJO", "UDALA DE URRAUL BAJO", "Ayuntamiento de Urraúl Bajo", "Urraúl Bajo (Navarra)", "Ayuntamiento de Urraúl Bajo / Urraulbeiti (Navarra)", "Urraulbeitiko Udala", "Ayuntamiento de la Villa de Urraúl Bajo"])
    assert.equal(parseUrraulBajoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of ["Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo", "Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo para servirse de un mismo Secretario", "Ayuntamiento de Urraúl Alto", "Urraúl Alto", "Concejo de Artieda", "Concejo de Rípodas", "Concejo de San Vicente", "Concejo de Tabar", "Mancomunidad de Servicios de la Comarca de Sangüesa", "Mancomunidad de Servicios Sociales de Lumbier", "Mancomunidad de Residuos Sólidos Urbanos Irati", "Mancomunidad de la Comarca de Pamplona", "Valle de Urraúl Bajo", "Ayuntamiento de Urraúl Bajo de Otro", "Urraúl Bajo / Otro", "Ayuntamiento de Otro"])
    assert.throws(()=>parseUrraulBajoSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Urraúl Bajo maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUrraulBajoSearch(cardAdmin())[0];
  const call=parseUrraulBajoDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'urraul-bajo');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Urraúl Bajo');
  assert.equal(call.location,'Urraúl Bajo');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Graduado Escolar/i);
  assert.deepEqual(call.acceptedQualifications,['eso']);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.match(call.requirements.join(' '),/Registro General/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2017/61/Anuncio-49/','bases'],
    ['https://www.urraulbajo.es/wp-content/uploads/2027/01/bases.pdf','bases'],
    ['https://www.urraulbajo.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo/);
  assert.equal(parseUrraulBajoDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUrraulBajoDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ["Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo", "Agrupación de Ayuntamientos de Urraúl Alto y Urraúl Bajo para servirse de un mismo Secretario", "Ayuntamiento de Urraúl Alto", "Urraúl Alto", "Concejo de Artieda", "Concejo de Rípodas", "Concejo de San Vicente", "Concejo de Tabar", "Mancomunidad de Servicios de la Comarca de Sangüesa", "Mancomunidad de Servicios Sociales de Lumbier"])
    assert.throws(()=>parseUrraulBajoDetail(detailStructured(offerer),listing,now),offerer);
});

test('Urraúl Bajo keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUrraulBajoSearch(cardLegacy())[0];
  const mismatched=parseUrraulBajoDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Urraúl Bajo'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo');
  assert.equal(mismatched.organization,'Ayuntamiento de Urraúl Bajo');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUrraulBajoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUrraulBajoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUrraulBajoSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE URRAÚL BAJO (Urraúl Bajo - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUrraulBajoDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUrraulBajoDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Urraúl Bajo',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUrraulBajoCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUrraulBajoCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Urraúl Bajo rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUrraulBajo(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Urraúl Bajo accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(URRAUL_BAJO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUrraulBajo(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [URRAUL_BAJO_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...URRAUL_BAJO_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUrraulBajo(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
