import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  UNZUE_IVAP_SEARCH,
  UNZUE_UNACCENTED_IVAP_SEARCH,
  UNTZUE_IVAP_SEARCH,
  UNZUE_UNTZUE_IVAP_SEARCH,
  UNZUE_UNTZUE_UNSPACED_IVAP_SEARCH,
  UNZUE_UNACCENTED_UNTZUE_IVAP_SEARCH,
  UNZUE_UNACCENTED_UNTZUE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_UNACCENTED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNTZUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_UNTZUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_UNTZUE_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_UNACCENTED_UNTZUE_IVAP_SEARCH,
  AYUNTAMIENTO_DE_UNZUE_UNACCENTED_UNTZUE_UNSPACED_IVAP_SEARCH,
  UNTZUEKO_UDALA_IVAP_SEARCH,
  UNZUEKO_UDALA_IVAP_SEARCH,
  UNZUEKO_UDALA_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_UNZUE_IVAP_SEARCH,
  UDALA_DE_UNZUE_UNACCENTED_IVAP_SEARCH,
  UDALA_DE_UNTZUE_IVAP_SEARCH,
  UNZUE_IVAP_SEARCHES,
  parseUnzueSearch,
  parseUnzueDetail,
  dedupeUnzueCalls,
  scrapeUnzue,
} from '../scripts/scrapers/unzue';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-unzue/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2027/52/20';
const basesHttp='http://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/230/Anuncio-68/';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/unzue_peon/es_def/adjuntos/Temario_Unzue.pdf';
const municipalBasesHttp='http://unzue.sedelectronica.es/media/2027/01/bases.pdf#page=2';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;

const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE UNZUÉ')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Unzué / Untzue - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);

const cardLegacy=()=>card(
  legacyUrl,
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue',
  '1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue Ofertante: Ayuntamiento de Unzué / Untzue (Navarra) Nº Plazas: 0 Tipo de contrato: Funcionario/a Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
);

const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;

const detailStructured=(offerer='AYUNTAMIENTO DE UNZUÉ / UNTZUE')=>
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
  `<a href="${basesHttp}">Bases</a><a href="${municipalBasesHttp}">Bases</a><a href="http://www.unzue.es/media/bases.pdf">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

const legacyDetail=(options:{heading:string;offerer?:string;requisitos?:string;contenido?:string;plazo?:string;links?:string})=>
  `<div id="divContenido"><h3>${options.heading}</h3>`+
  `<div class="bloqueInfo"><div class="cabecera">Convoca:</div><div class="info">${options.offerer??'Ayuntamiento de Unzué / Untzue'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Requisitos:</div><div class="info">${options.requisitos??'Graduado Escolar, Formación Profesional de primer grado o equivalente.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Contenido:</div><div class="info">${options.contenido??'Una plaza de Peón de Servicios Múltiples por concurso-oposición libre.'}</div></div>`+
  `<div class="bloqueInfo"><div class="cabecera">Plazo:</div><div class="info">${options.plazo??'06/07/2024'}</div></div>`+
  (options.links??`<a href="${bases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a>`) +
  '</div>';

const variantLabels=[
  'UNZUÉ','UNZUE','UNTZUE',
  'UNZUÉ / UNTZUE','UNZUÉ/UNTZUE','UNZUE / UNTZUE','UNZUE/UNTZUE',
  'AYUNTAMIENTO DE UNZUÉ','AYUNTAMIENTO DE UNZUE','AYUNTAMIENTO DE UNTZUE',
  'AYUNTAMIENTO DE UNZUÉ / UNTZUE','AYUNTAMIENTO DE UNZUÉ/UNTZUE',
  'AYUNTAMIENTO DE UNZUE / UNTZUE','AYUNTAMIENTO DE UNZUE/UNTZUE',
  'UNTZUEKO UDALA','UNZUÉKO UDALA','UNZUEKO UDALA',
  'UDALA DE UNZUÉ','UDALA DE UNZUE','UDALA DE UNTZUE',
];

test('Unzué / Untzue IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(UNZUE_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'UNZU%C3%89','UNZUE','UNTZUE',
    'UNZU%C3%89%20%2F%20UNTZUE','UNZU%C3%89%2FUNTZUE','UNZUE%20%2F%20UNTZUE','UNZUE%2FUNTZUE',
    'AYUNTAMIENTO%20DE%20UNZU%C3%89','AYUNTAMIENTO%20DE%20UNZUE','AYUNTAMIENTO%20DE%20UNTZUE',
    'AYUNTAMIENTO%20DE%20UNZU%C3%89%20%2F%20UNTZUE','AYUNTAMIENTO%20DE%20UNZU%C3%89%2FUNTZUE',
    'AYUNTAMIENTO%20DE%20UNZUE%20%2F%20UNTZUE','AYUNTAMIENTO%20DE%20UNZUE%2FUNTZUE',
    'UNTZUEKO%20UDALA','UNZU%C3%89KO%20UDALA','UNZUEKO%20UDALA',
    'UDALA%20DE%20UNZU%C3%89','UDALA%20DE%20UNZUE','UDALA%20DE%20UNTZUE',
  ];
  const urls=[
    UNZUE_IVAP_SEARCH,UNZUE_UNACCENTED_IVAP_SEARCH,UNTZUE_IVAP_SEARCH,
    UNZUE_UNTZUE_IVAP_SEARCH,UNZUE_UNTZUE_UNSPACED_IVAP_SEARCH,
    UNZUE_UNACCENTED_UNTZUE_IVAP_SEARCH,UNZUE_UNACCENTED_UNTZUE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNZUE_IVAP_SEARCH,AYUNTAMIENTO_DE_UNZUE_UNACCENTED_IVAP_SEARCH,AYUNTAMIENTO_DE_UNTZUE_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNZUE_UNTZUE_IVAP_SEARCH,AYUNTAMIENTO_DE_UNZUE_UNTZUE_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_UNZUE_UNACCENTED_UNTZUE_IVAP_SEARCH,AYUNTAMIENTO_DE_UNZUE_UNACCENTED_UNTZUE_UNSPACED_IVAP_SEARCH,
    UNTZUEKO_UDALA_IVAP_SEARCH,UNZUEKO_UDALA_IVAP_SEARCH,UNZUEKO_UDALA_UNACCENTED_IVAP_SEARCH,
    UDALA_DE_UNZUE_IVAP_SEARCH,UDALA_DE_UNZUE_UNACCENTED_IVAP_SEARCH,UDALA_DE_UNTZUE_IVAP_SEARCH,
  ];
  assert.equal(UNZUE_IVAP_SEARCHES.length,20);
  assert.deepEqual([...UNZUE_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('unzue'));
  const source=sources.find(item=>item.id==='unzue');
  assert.equal(source?.url,UNZUE_IVAP_SEARCH);
  assert.match(source?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(source?.coverage??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(source?.coverage??'',/UNTZUEKO UDALA/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;officialDataCatalogSeparateMatches?:number;
      officialHistoricalCalls?:{year:number;title:string;detailUrl?:string;detailSha256:string;dataUrl?:string;dataSha256:string;bulletinUrl:string;bulletinSha256:string;noticeCode?:string;publishedAt?:string;startDate?:string;endDate?:string;note?:string}[];
      bonSearch?:{
        url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;
        organoSearchSha256?:string;titleSearchSha256?:string;
        organizerQueries?:{query:string;results:number;sha256:string}[];
        titleQueries?:{query:string;results:number;sha256:string}[];
        municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode:string;organizer?:string;note:string}[];
        municipalTitleNotices:unknown[];
        historicalJuezDePazNotices?:{year:number;url:string;sha256:string;noticeCode:string;note:string}[];
        allAnnouncementOrganoResults?:number;allAnnouncementOrganoSearchSha256?:string;allAnnouncementUntzueOrganoSearchSha256?:string;
        historicalJuezDePazSearchSha256?:string;note:string;
      };
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsSha256?:string;municipalRobotsOutcome?:string;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostsApiCount?:number;
      municipalEmploymentListingNote?:string;
      electronicOfficeUrl?:string;electronicOfficeOutcome?:string;electronicOfficeSha256?:string;
      electronicOfficeRobotsUrl?:string;electronicOfficeRobotsSha256?:string;electronicOfficeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-238');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('unzue'));
  assert.equal(entry?.officialEmploymentUrl,UNZUE_IVAP_SEARCH);
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/hogei babesle-izen zehatzekin/);
  assert.match(entry?.note??'',/2015eko Juez de Paz/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,UNZUE_IVAP_SEARCH);
  assert.equal(review?.officialEmploymentSourceUrl,UNZUE_IVAP_SEARCH);
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['unzue']);
  assert.match(review?.priorReview??'',/2026-12-02/);
  assert.match(review?.priorReview??'',/internal-promotion/);
  assert.match(review?.note??'',/twenty exact sponsor labels/);
  assert.match(review?.note??'',/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.match(review?.note??'',/2022\/237\/32/);
  assert.match(review?.note??'',/L2215374/);
  assert.match(review?.note??'',/HTTP-only/);
  assert.match(review?.note??'',/connected-partial/);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,UNZUE_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'d791f211cdc769fb5b6c71ee71505a20cdd9b6802db7950a55aa68d0dbd35590');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.UNZU%C3%89;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'ba5abf3e8948584c06a13a39ec6eb7f1df2d3c9e706ac1063649a4b4e6a55f44');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.ivapSearchVariants?.length,20);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),variantLabels);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'70d38856b16cc5b5afeee6ca1ba5f40b56a8033e3cb8b063236dac73a0100bad');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'1a0456e07c7ed7106d94ed93b7dc5163e5b2b771d23beced2987ae27b27dcdd2');
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchUrl,UDALA_DE_UNTZUE_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[19]?.activeSearchSha256,'afee5cdcbfe9b00492cf23fad60875197b949192f4215362c1a5d92b0873d376');
  assert.equal(review?.ivapSearchVariants?.[19]?.allTimeSearchSha256,'8e723dee5f8fd2c8e7b136cdef6c653596c2c020a09f8965dad8dd599e8d940a');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,1);
  assert.equal(review?.officialDataCatalogSeparateMatches,0);
  const historical=review?.officialHistoricalCalls??[];
  assert.equal(historical.length,1);
  assert.deepEqual([historical[0]?.year,historical[0]?.title,historical[0]?.startDate,historical[0]?.endDate],[2015,'Juez de Paz titular y suplente en el Ayuntamiento de Unzue','2015-11-18','2015-12-04']);
  assert.equal(historical[0]?.detailUrl,'https://www.ivap.euskadi.eus/empleo_publico/juez-de-paz-titular-y-suplente-en-el-ayuntamiento-de-unzue/webivap00-a2enpleg/es/');
  assert.equal(historical[0]?.detailSha256,'433eb3758ee3cbe88e78b76b01db542acf66704641f933a0061dd04115307d26');
  assert.equal(historical[0]?.dataSha256,'d666b8d668fdde5b4749327dc58f2b0909748194e1016d3cc53e36955e95c2f1');
  assert.equal(historical[0]?.bulletinUrl,'https://bon.navarra.es/es/anuncio/-/texto/2015/230/68');
  assert.equal(historical[0]?.bulletinSha256,'655f16296c9de6db2015b5d81937fa695e374a6ccc12f4dcf44d140318016a0a');
  assert.equal(historical[0]?.noticeCode,'L1515232');
  assert.match(historical[0]?.note??'',/not a municipal staff selection call/);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,6);
  assert.equal(bon?.municipalTitleResults,0);
  assert.equal(bon?.organoSearchSha256,'0f84f88929de0423475735489daf1d65b570971e37a1efea1fff3afd7f972826');
  assert.equal(bon?.titleSearchSha256,'b521b97342e0093d44d15254f066d925042869279514c0e161a5e26a73bdbef5');
  assert.deepEqual(bon?.organizerQueries?.map(row=>[row.query,row.results]),[['UNZUÉ',6],['UNZUE',6],['UNTZUE',0]]);
  assert.deepEqual(bon?.titleQueries?.map(row=>[row.query,row.results]),[['UNZUÉ',0],['UNZUE',0],['UNTZUE',0]]);
  assert.equal(bon?.municipalOrganoNotices.length,6);
  assert.deepEqual(bon?.municipalOrganoNotices.map(row=>row.noticeCode),[
    'L2615980','L2613858','L2611419','L2306671','L2215374','L2207531',
  ]);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/258/45');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'cea394e52cc52f51ec6728fce7031775351e333011da7fea68fc26cf69b89cec');
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/Peón municipal/);
  assert.match(bon?.municipalOrganoNotices[4]?.note??'',/closed/);
  assert.equal(bon?.municipalOrganoNotices[4]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2022/237/32');
  assert.equal(bon?.municipalOrganoNotices[4]?.sha256,'ec6e1e789bd096479958fdea49dfc75a2f925dc4c4a6697367511653052eea93');
  assert.deepEqual(bon?.municipalTitleNotices,[]);
  assert.equal(bon?.allAnnouncementOrganoResults,200);
  assert.equal(bon?.allAnnouncementOrganoSearchSha256,'21e3f7faad96635e71776f0412029fa8ded08f3fe07016fd7530ec79dff26a80');
  assert.equal(bon?.allAnnouncementUntzueOrganoSearchSha256,'2b1750de8ae4bb078f033ba7d174f82f994d595e43ee4bee2b97417c1716a725');
  assert.equal(bon?.historicalJuezDePazSearchSha256,'1b871dfb4f1a5846eb84b7f4bdd80e050ed88e91c27d78d5f5de90474c35392f');
  assert.deepEqual(bon?.historicalJuezDePazNotices?.map(row=>row.noticeCode),[
    'L1811893','L2216527','L1515232','L1114305','L0707803',
  ]);
  assert.match(bon?.note??'',/dynamic tokens/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=2380000');
  assert.equal(review?.directorySha256,'41f3982848e3ce68b403f6875fde2f73c5a61403bb063ec0549bbb0a870d0408');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalHomepageUrl,'http://www.unzue.es/');
  assert.equal(review?.municipalHomepageSha256,'fa31767da5fcd9f2409a90cdff42aea17243d77244435850fa95dc9addf48058');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-reset');
  assert.equal(review?.municipalRobotsUrl,'http://www.unzue.es/robots.txt');
  assert.equal(review?.municipalRobotsSha256,'9fb79717dc62102696f70935f8578696d61da55ae81845891bd39745747752d6');
  assert.equal(review?.municipalRobotsOutcome,'http-200');
  assert.equal(review?.municipalCategoriesApiUrl,'http://www.unzue.es/wp-json/wp/v2/categories?per_page=100');
  assert.equal(review?.municipalCategoriesApiSha256,'cd06e781e04e39bcde91d8e5fbd6f80b9e1fce08248f1569910bf406a861335d');
  assert.equal(review?.municipalPostsApiUrl,'http://www.unzue.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'cd04fca7cc39b24a0913b8d1bd0aa8d931f90a8d707607687b7bc9b987609090');
  assert.equal(review?.municipalPostsApiCount,93);
  assert.match(review?.municipalEmploymentListingNote??'',/HTTP-only/);
  assert.match(review?.municipalEmploymentListingNote??'',/no municipal-site scraper is added/i);
  assert.equal(review?.electronicOfficeUrl,'https://unzue.sedelectronica.es/info.0');
  assert.equal(review?.electronicOfficeOutcome,'permitted-landing-page-accessible-preview-shows-appointment-no-public-call');
  assert.equal(review?.electronicOfficeSha256,'55604547f6ffcaa01b924027472aaa8e1b13d4cc1f79b4d56dfd2c2f341bb939');
  assert.equal(review?.electronicOfficeRobotsUrl,'https://unzue.sedelectronica.es/robots.txt');
  assert.equal(review?.electronicOfficeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.electronicOfficeRobotsNote??'',/tablondeanuncios/);
});

test('Unzué / Untzue accepts the explicit empty IVAP result and rejects service errors or other entities',()=>{
  assert.deepEqual(parseUnzueSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseUnzueSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseUnzueSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseUnzueSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'UNZUÉ','UNZUE','UNTZUE',
    'UNZUÉ / UNTZUE','UNZUÉ/UNTZUE','UNZUE / UNTZUE','UNZUE/UNTZUE',
    'AYUNTAMIENTO DE UNZUÉ','AYUNTAMIENTO DE UNZUE','AYUNTAMIENTO DE UNTZUE',
    'AYUNTAMIENTO DE UNZUÉ / UNTZUE','AYUNTAMIENTO DE UNZUÉ/UNTZUE',
    'AYUNTAMIENTO DE UNZUE / UNTZUE','AYUNTAMIENTO DE UNZUE/UNTZUE',
    'UNTZUEKO UDALA','UNZUÉKO UDALA','UNZUEKO UDALA',
    'UDALA DE UNZUÉ','UDALA DE UNZUE','UDALA DE UNTZUE',
    'Ayuntamiento de Unzué','Unzué / Untzue (Navarra)','Ayuntamiento de Unzué / Untzue (Navarra)',
    'Untzueko Udala','Ayuntamiento de la Villa de Unzué / Untzue',
  ])
    assert.equal(parseUnzueSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Mancomunidad de Mairaga',
    'Mancomunidad de Mairaga-Zona Media',
    'Consorcio de la Zona Media / Zona Mediako Partzuergoa',
    'Ayuntamiento de Olite / Erriberri',
    'Ayuntamiento de Garínoain',
    'Ayuntamiento de Leoz / Leotz',
    'Ayuntamiento de Orísoain',
    'Ayuntamiento de Pueyo / Puiu',
    'Concejo de Unzu',
    'Concejo de Unzué',
    'Agrupación de Ayuntamientos de Unzué y Otro',
    'Unzué del Valle',
    'Ayuntamiento de Unzué de Otro',
    'Unzué / Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUnzueSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Unzué / Untzue maps structured IVAP calls, requirements and official documents without following unofficial links',()=>{
  const listing=parseUnzueSearch(cardAdmin())[0];
  const call=parseUnzueDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'unzue');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Unzué / Untzue');
  assert.equal(call.location,'Unzué / Untzue');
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
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2015/230/Anuncio-68/','bases'],
    ['https://unzue.sedelectronica.es/media/2027/01/bases.pdf','bases'],
    ['https://www.unzue.es/media/bases.pdf','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.match(call.description,/Agrupación de Servicios Administrativos de la Valdorba/);
  assert.equal(parseUnzueDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseUnzueDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of [
    'Agrupación de Servicios Administrativos de la Valdorba',
    'Ayuntamiento de Olite / Erriberri',
    'Ayuntamiento de Pueyo / Puiu',
    'Concejo de Unzué',
    'Ayuntamiento de Unzué de Otro',
    'Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseUnzueDetail(detailStructured(offerer),listing,now),offerer);
});

test('Unzué / Untzue keeps card data for mismatched legacy detail and dedupes matching legacy and structured records',()=>{
  const legacyListing=parseUnzueSearch(cardLegacy())[0];
  const mismatched=parseUnzueDetail(legacyDetail({heading:'1 plaza de Oficial de Cometidos Múltiples en el Ayuntamiento de Unzué / Untzue'}),legacyListing,now);
  assert.equal(mismatched.title,'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue');
  assert.equal(mismatched.organization,'Ayuntamiento de Unzué / Untzue');
  assert.equal(mismatched.deadline,'2024-07-06');
  assert.equal(mismatched.status,'Cerrada');
  assert.deepEqual(mismatched.documents,[]);
  assert.deepEqual(mismatched.acceptedQualifications,[]);
  assert.throws(()=>parseUnzueDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue',offerer:'Ayuntamiento de Otro'}),legacyListing,now));

  const matching=parseUnzueDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue'}),legacyListing,now);
  assert.equal(matching.places,1);
  assert.match(matching.educationText,/Graduado Escolar/i);
  assert.deepEqual(matching.documents.map(doc=>doc.url),[bases]);

  const bareListing=parseUnzueSearch(card(
    callUrl,
    'Peón de servicios múltiples',
    'Peón de servicios múltiples Ofertante: AYUNTAMIENTO DE UNZUÉ / UNTZUE (Unzué / Untzue - Navarra) Nº Plazas: 1 Plazo de inscripción cerrado (07/06/2024 - 06/07/2024)',
  ))[0];
  const sameStructured=parseUnzueDetail(detailStructured(),bareListing,now);
  const matchingWithBases=parseUnzueDetail(legacyDetail({heading:'1 plaza de peón de servicios múltiples en el Ayuntamiento de Unzué / Untzue',links:`<a href="${bases}">Bases</a>`}),legacyListing,now);
  assert.deepEqual(dedupeUnzueCalls([matchingWithBases,sameStructured]).map(call=>call.id),[sameStructured.id]);
  assert.deepEqual(dedupeUnzueCalls([sameStructured,matchingWithBases]).map(call=>call.id),[sameStructured.id]);
});

test('Unzué / Untzue rejects the generic IVAP service-unavailable page instead of treating it as empty',async()=>{
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeUnzue(unavailable,now,()=>{}),/no reconoce resultados/);
});

test('Unzué / Untzue accepts explicit empty active results without detail requests and warns about pagination',async()=>{
  const empty={text:async(url:string)=>{
    if(!(UNZUE_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  const warnings:string[]=[];
  assert.deepEqual(await scrapeUnzue(empty,now,message=>warnings.push(message)),[]);
  assert.deepEqual(warnings,[]);

  const pages=new Map<string,string>([
    [UNZUE_IVAP_SEARCH,cardAdmin()+'<a href="?r01kPgCmd=2">2</a>'],
    ...UNZUE_IVAP_SEARCHES.slice(1).map(url=>[url,'<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'] as [string,string]),
    [callUrl,detailStructured()],
  ]);
  const client={text:async(url:string)=>{
    const html=pages.get(url);
    if(!html)throw new Error(`Unexpected URL ${url}`);
    return html;
  }} as unknown as OfficialClient;
  const paginatedWarnings:string[]=[];
  const calls=await scrapeUnzue(client,now,message=>paginatedWarnings.push(message));
  assert.deepEqual(calls.map(call=>[call.title,call.places,call.status]),[['Peón de servicios múltiples',1,'Próximamente']]);
  assert.match(paginatedWarnings[0]??'',/más páginas/i);
});
