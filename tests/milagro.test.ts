import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  MILAGRO_HOME,
  MILAGRO_POSTS,
  MILAGRO_NOTICE_CATEGORY_ID,
  parseMilagroPosts,
  scrapeMilagro,
} from '../scripts/scrapers/milagro';
import {
  MILAGRO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MILAGRO_IVAP_SEARCH,
  MILAGROKO_UDALA_IVAP_SEARCH,
  UDALA_DE_MILAGRO_IVAP_SEARCH,
  MILAGRO_MILAGRO_IVAP_SEARCH,
  MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MILAGRO_MILAGRO_IVAP_SEARCH,
  AYUNTAMIENTO_DE_MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH,
  MILAGRO_IVAP_SEARCHES,
  parseMilagroIvapSearch,
  parseMilagroIvapDetail,
  scrapeMilagroIvap,
} from '../scripts/scrapers/milagro-ivap';
import type {OfficialClient} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const post=(id:number,date:string,slug:string,title:string,body:string)=>({
  id,date,link:`${MILAGRO_HOME}${slug}/`,title:{rendered:title},content:{rendered:body,protected:false},
});

test('Milagro discovers municipal employment notices from its official notice-board feed',()=>{
  const now='2026-12-28T00:00:00Z';
  const conserje=post(13938,'2026-03-06T10:34:36','anuncio-y-bases-convocatoria-mediante-oposicion-conserje','Anuncio y Bases convocatoria mediante oposición Conserje',`
    <p>Anuncio de la convocatoria para constituir, mediante el sistema de oposición, una relación de aspirantes, a desempeñar el puesto de CONSERJE.</p>
    <p>El plazo para presentarse es hasta el día 20 de marzo a las 13:00 horas.</p>
    <a href="https://milagro.es/wp-content/uploads/2026/03/conserje.pdf">20260305_Otros_Anuncio y bases lista conserje</a>`);
  const peon=post(14132,'2026-07-03T09:26:57','anuncio-convocatoria-oposicion-peon-brigada-de-obras-y-bases','Anuncio convocatoria oposición Peón Brigada de Obras y Bases',`
    <p>Publicado anuncio convocatoria y bases, para la constitución mediante oposición, de una relación de aspirantes para desempeñar el puesto de Peón de Brigada de obras.</p>
    <p>El plazo para presentarse es hasta las 13:00 horas del 13 de julio.</p>
    <a href="https://milagro.es/wp-content/uploads/2026/07/peon.pdf">20260702_Otros_Anuncio convocatoria lista peón brigada y bases</a>`);
  const future=post(15000,'2026-12-20T09:00:00','convocatoria-oficial-mantenimiento','Anuncio convocatoria oposición Oficial de Mantenimiento',`
    <p>El Ayuntamiento de Milagro convoca una plaza temporal de Oficial de Mantenimiento.</p>
    <p>El plazo para presentarse es hasta el 15 de enero de 2027.</p>
    <a href="https://milagro.es/wp-content/uploads/2026/12/bases.pdf">Bases oficiales</a>`);
  const manual=post(12860,'2024-10-17T16:36:22','anuncio-convocatoria-puesto-limpieza-instalaciones-municipales','Anuncio convocatoria puesto limpieza instalaciones municipales',`
    <p>Publicado anuncio convocatoria, bases y manual de generalidades.</p>
    <a href="https://milagro.es/wp-content/uploads/2024/10/ANUNCIO.pdf">Anuncio convocatoria</a>
    <a href="http://www.milagro.es/wp-content/uploads/2024/10/MANUAL.pdf">MANUAL GENERALIDADES LIMPIEZA</a>
    <a href="https://example.com/falsa-bases.pdf">Bases externas</a>
    <a href="https://milagro.es/wp-content/uploads/2024/10/ACTA.pdf">Acta</a>`);
  const skipped=[
    post(13721,'2025-10-29T11:43:38','lista-definitiva-oficial-administrativo','Lista definitiva de personas admitidas y excluidas y fecha de examen convocatoria contratación temporal oficial administrativo.','<p>Resolución.</p>'),
    post(14237,'2026-10-14T12:28:38','bando-elecciones','Bando elecciones exposición pública listas','<p>Bando electoral.</p>'),
    post(10382,'2023-04-13T18:20:12','bases-chofer-peon','Bases convocatoria de concurso-oposición para puesto eventual de Chófer Peón de la Mancomunidad de Residuos de la Ribera Alta.','<p>Oficina de la mancomunidad.</p>'),
    post(3141,'2021-02-05T12:51:31','bas','CONVOCATORIA PUESTO TRABAJO MRSURAN','<p>La Mancomunidad de Residuos de la Ribera Alta convoca selección de personal para Oficial Administrativo.</p>'),
  ];
  const calls=parseMilagroPosts([conserje,peon,future,manual,...skipped],now);
  assert.equal(calls.length,3);
  const [conserjeCall,peonCall,futureCall]=calls;
  assert.equal(conserjeCall.sourceId,'milagro');
  assert.equal(conserjeCall.organization,'Ayuntamiento de Milagro');
  assert.equal(conserjeCall.location,'Milagro');
  assert.equal(conserjeCall.title,'Anuncio y Bases convocatoria mediante oposición Conserje');
  assert.equal(conserjeCall.deadline,'2026-03-20');
  assert.equal(conserjeCall.status,'Cerrada');
  assert.deepEqual(conserjeCall.documents.map(doc=>[doc.kind,doc.url]),[
    ['bases','https://milagro.es/wp-content/uploads/2026/03/conserje.pdf'],
  ]);
  assert.equal(peonCall.deadline,'2026-07-13');
  assert.equal(peonCall.status,'Cerrada');
  assert.equal(peonCall.documents.length,1);
  assert.equal(futureCall.deadline,'2027-01-15');
  assert.equal(futureCall.status,'Abierta');
  assert.equal(parseMilagroPosts([future],'2026-12-30T00:00:00Z')[0].status,'Abierta');
  assert.equal(parseMilagroPosts([future],'2027-01-16T00:00:00Z')[0].status,'Cerrada');
  assert.equal(parseMilagroPosts([conserje],'2026-03-10T00:00:00Z')[0].status,'Abierta');
  assert.equal(parseMilagroPosts([conserje],'2026-03-21T00:00:00Z')[0].status,'Cerrada');
  const old=parseMilagroPosts([manual],now);
  assert.equal(old.length,0);
  const before=parseMilagroPosts([manual],'2024-10-20T00:00:00Z');
  assert.equal(before.length,1);
  assert.deepEqual(before[0].documents.map(doc=>[doc.kind,doc.url]),[
    ['bases','https://milagro.es/wp-content/uploads/2024/10/ANUNCIO.pdf'],
    ['guia','https://milagro.es/wp-content/uploads/2024/10/MANUAL.pdf'],
  ]);
});

test('Milagro rejects malformed municipal feeds and keeps official document links only',()=>{
  const now='2026-12-28T00:00:00Z';
  const base=post(15001,'2026-12-20T09:00:00','oferta','Oferta de empleo: peón','<p>El Ayuntamiento de Milagro oferta una plaza.</p>');
  assert.throws(()=>parseMilagroPosts({error:'Unavailable'},now));
  assert.throws(()=>parseMilagroPosts([base,{...base}],now),/repeats a published notice/);
  assert.throws(()=>parseMilagroPosts([{...base,date:'not-a-date'}],now),/Invalid Milagro publication date/);
  assert.throws(()=>parseMilagroPosts([{...base,link:'https://example.org/oferta/'}],now),/Unexpected Milagro publication URL/);
  const external=post(15002,'2026-12-20T09:00:00','oferta-externa','Oferta de empleo: peón',`
    <p>El Ayuntamiento de Milagro oferta una plaza.</p>
    <a href="https://example.com/bases.pdf">Bases</a>
    <a href="https://milagro.es/noticias/aviso/">Bases</a>`);
  assert.equal(parseMilagroPosts([external],now)[0].documents.length,0);
});

test('Milagro reads the official WordPress notice-board category feed and returns no calls when the recent window has none',async()=>{
  const now='2026-12-28T00:00:00Z';
  const requested:string[]=[];
  const empty={text:async(url:string)=>{
    requested.push(url);
    assert.equal(new URL(url).origin,MILAGRO_HOME.slice(0,-1));
    return '[]';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMilagro(empty,now,()=>{}),[]);
  assert.equal(requested.length,1);
  const url=new URL(requested[0]);
  assert.equal(url.pathname,'/wp-json/wp/v2/posts');
  assert.equal(url.searchParams.get('categories'),String(MILAGRO_NOTICE_CATEGORY_ID));
  assert.equal(url.searchParams.get('after'),'2025-12-28T00:00:00.000Z');
  assert.equal(url.searchParams.get('per_page'),'100');
  assert.equal(url.searchParams.get('page'),'1');

  const inside=post(15003,'2026-12-20T09:00:00','oferta','Convocatoria para la contratación temporal de socorristas','<p>El Ayuntamiento de Milagro oferta una plaza temporal. El plazo finaliza hasta el 15 de enero de 2027.</p>');
  const feed={text:async()=>JSON.stringify([inside])} as unknown as OfficialClient;
  const calls=await scrapeMilagro(feed,now,()=>{});
  assert.deepEqual(calls.map(call=>[call.title,call.status,call.deadline]),[['Convocatoria para la contratación temporal de socorristas','Abierta','2027-01-15']]);
  assert.equal(MILAGRO_POSTS,'https://milagro.es/wp-json/wp/v2/posts');
});

test('Milagro IVAP searches are registered as recurring official sources and inventory records the follow-up',()=>{
  assert.equal(new URL(MILAGRO_IVAP_SEARCH).hostname,'www.ivap.euskadi.eus');
  const labels=[
    'MILAGRO','AYUNTAMIENTO%20DE%20MILAGRO','MILAGROKO%20UDALA','UDALA%20DE%20MILAGRO',
    'MILAGRO%20%2F%20MILAGRO','MILAGRO%2FMILAGRO',
    'AYUNTAMIENTO%20DE%20MILAGRO%20%2F%20MILAGRO','AYUNTAMIENTO%20DE%20MILAGRO%2FMILAGRO',
  ];
  const urls=[
    MILAGRO_IVAP_SEARCH,AYUNTAMIENTO_DE_MILAGRO_IVAP_SEARCH,MILAGROKO_UDALA_IVAP_SEARCH,UDALA_DE_MILAGRO_IVAP_SEARCH,
    MILAGRO_MILAGRO_IVAP_SEARCH,MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH,
    AYUNTAMIENTO_DE_MILAGRO_MILAGRO_IVAP_SEARCH,AYUNTAMIENTO_DE_MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH,
  ];
  assert.equal(MILAGRO_IVAP_SEARCHES.length,8);
  assert.deepEqual([...MILAGRO_IVAP_SEARCHES],urls);
  urls.forEach((url,index)=>{
    assert.ok(url.includes(`rrhhSponsor.EQ.${labels[index]},rrhhEndDate.GTE.TODAY`),labels[index]);
    assert.ok(url.endsWith('pp:r01PageSize.10,r01NavBarBlockSize.10;'));
  });
  assert.ok(recurringSourceIds.includes('milagro'));
  assert.ok(recurringSourceIds.includes('milagro-ivap'));
  const municipalSource=sources.find(item=>item.id==='milagro');
  assert.equal(municipalSource?.url,'https://milagro.es/wp-json/wp/v2/posts?categories=17');
  assert.match(municipalSource?.coverage??'',/WordPress/);
  assert.match(municipalSource?.coverage??'',/Mancomunidad de Residuos de la Ribera Alta/);
  const ivapSource=sources.find(item=>item.id==='milagro-ivap');
  assert.equal(ivapSource?.url,MILAGRO_IVAP_SEARCH);
  assert.match(ivapSource?.coverage??'',/IVAPeko enplegu publikoko bilaketa/);
  assert.match(ivapSource?.coverage??'',/Mancomunidad de Servicios Sociales de las Villas de Arguedas/);

  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;status:string;sourceIds:string[];officialEmploymentUrl?:string;siteCheckedAt?:string;note?:string;
    employmentPageReview?:{
      reviewedAt?:string;url?:string;officialEmploymentSourceUrl?:string;outcome?:string;sourceIds?:string[];priorReview?:string;note?:string;
      municipalHomepageUrl?:string;municipalHomepageSha256?:string;municipalHomepageOutcome?:string;
      municipalRobotsUrl?:string;municipalRobotsHttpStatus?:number;municipalRobotsSha256?:string;
      municipalNoticeBoardUrl?:string;municipalNoticeBoardSha256?:string;
      municipalNoticeCategoryUrl?:string;municipalNoticeCategorySha256?:string;
      municipalPostsApiUrl?:string;municipalPostsApiSha256?:string;municipalPostCount?:number;municipalLatestPostCount?:number;
      municipalPagesApiUrl?:string;municipalPagesApiSha256?:string;municipalPageCount?:number;
      municipalCategoriesApiUrl?:string;municipalCategoriesApiSha256?:string;municipalCategoryCount?:number;
      municipalNoticeCategoryId?:number;municipalNoticePostsApiUrl?:string;municipalNoticePostsApiSha256?:string;municipalNoticeCount?:number;
      listingWindowDays?:number;listingSnapshotUrl?:string;listingSnapshotSha256?:string;listingSnapshotCount?:number;
      verifiedCalls?:{title:string;url:string;postContentSha256?:string;deadline?:string|null;status?:string;documentUrl?:string;documentSha256?:string;documentPages?:number;documents?:{url:string;kind:string;sha256:string;pages:number}[]}[];
      ivapSearchOutcome?:string;ivapActiveSearchUrl?:string;ivapActiveSearchSha256?:string;
      ivapAllTimeSearchUrl?:string;ivapAllTimeSearchSha256?:string;
      ivapActiveRecordCount?:number;ivapAllTimeFirstPageRecordCount?:number;ivapAllTimePaginationPresent?:boolean;
      ivapSearchVariants?:{label:string;activeSearchUrl:string;activeSearchSha256:string;activeSearchOutcome:string;activeRecordCount:number;allTimeSearchUrl:string;allTimeSearchSha256:string;allTimeSearchOutcome:string;allTimeFirstPageRecordCount:number;allTimePaginationPresent:boolean}[];
      ivapRobotsUrl?:string;ivapRobotsSha256?:string;
      officialDataCatalogUrl?:string;officialDataCatalogSha256?:string;officialDataCatalogMatchCount?:number;
      bonSearch?:{url:string;classification:string;municipalOrganoResults:number;municipalTitleResults:number;organoSearchSha256?:string;titleSearchSha256?:string;municipalOrganoNotices:{year:number;url:string;sha256:string;noticeCode?:string;note:string}[];municipalTitleNotices:unknown[];note:string};
      directoryUrl?:string;directorySha256?:string;registrationCsvUrl?:string;registrationCsvSha256?:string;
      municipalSedeUrl?:string;municipalSedeRobotsUrl?:string;municipalSedeRobotsSha256?:string;municipalSedeRobotsNote?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-navarra-169');
  assert.equal(entry?.status,'connected-partial');
  assert.ok(entry?.sourceIds.includes('milagro'));
  assert.ok(entry?.sourceIds.includes('milagro-ivap'));
  assert.equal(entry?.officialEmploymentUrl,'https://milagro.es/wp-json/wp/v2/posts?categories=17');
  assert.equal(entry?.siteCheckedAt,'2026-12-28');
  assert.match(entry?.note??'',/zortzi babesle-izen zehatzetarako/);
  assert.match(entry?.note??'',/connected-partial/);
  const review=entry?.employmentPageReview;
  assert.equal(review?.reviewedAt,'2026-12-28');
  assert.equal(review?.url,'https://milagro.es/wp-json/wp/v2/posts?categories=17');
  assert.equal(review?.officialEmploymentSourceUrl,'https://milagro.es/wp-json/wp/v2/posts?categories=17');
  assert.equal(review?.outcome,'connected-partial');
  assert.deepEqual(review?.sourceIds,['milagro','milagro-ivap']);
  assert.match(review?.priorReview??'',/2026-12-21T09:04:32Z/);
  assert.match(review?.priorReview??'',/municipal-document-verified-source-inaccessible/);
  assert.match(review?.priorReview??'',/8bac07c8-dd61-415d-8fb6-6a39dddff1b1/);
  assert.equal(review?.municipalHomepageUrl,'https://milagro.es/');
  assert.equal(review?.municipalHomepageSha256,'6ca285ea124ffa3933ee31a2771b03ec91d0fb8021ea9c7616f8943477c47417');
  assert.equal(review?.municipalHomepageOutcome,'http-200-https-accessible-2026-12-28');
  assert.equal(review?.municipalRobotsUrl,'https://milagro.es/robots.txt');
  assert.equal(review?.municipalRobotsHttpStatus,200);
  assert.equal(review?.municipalRobotsSha256,'e5eb9162f1555390a9159b77f6c8010cf85c0ee27fafd1e5837b3e654a4846ab');
  assert.equal(review?.municipalNoticeBoardUrl,'https://milagro.es/tablon-de-anuncios-del-ayuntamiento/');
  assert.equal(review?.municipalNoticeBoardSha256,'e29c46c44a11940db3197159d31421d86422678944d7ba12cfa4619704045a2e');
  assert.equal(review?.municipalNoticeCategoryUrl,'https://milagro.es/category/avisos-del-ayuntamiento/tablon-de-anuncios-del-ayuntamiento/');
  assert.equal(review?.municipalNoticeCategorySha256,'b85d45ed5a8e0ea601ea91866a877faff692e5c169b5609125a6925023da4b9a');
  assert.equal(review?.municipalPostsApiUrl,'https://milagro.es/wp-json/wp/v2/posts?per_page=100');
  assert.equal(review?.municipalPostsApiSha256,'7284690be3971cf577c0dacb2a0ff11fa2de3a1dbb71b52dcf172608116b9179');
  assert.equal(review?.municipalPostCount,242);
  assert.equal(review?.municipalLatestPostCount,100);
  assert.equal(review?.municipalPagesApiUrl,'https://milagro.es/wp-json/wp/v2/pages?per_page=100');
  assert.equal(review?.municipalPagesApiSha256,'8c6c036307b392036bbea5c27801c87f5ec53a043766770a07c34a5688be9638');
  assert.equal(review?.municipalPageCount,135);
  assert.equal(review?.municipalCategoriesApiUrl,'https://milagro.es/wp-json/wp/v2/categories?per_page=100');
  assert.equal(review?.municipalCategoriesApiSha256,'ef86964585f6e3a92aa10ea2ecb945ac5ceb8595fdfe56b2789f1ecb8ff6fc44');
  assert.equal(review?.municipalCategoryCount,27);
  assert.equal(review?.municipalNoticeCategoryId,17);
  assert.equal(review?.municipalNoticePostsApiUrl,'https://milagro.es/wp-json/wp/v2/posts?categories=17&per_page=100&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent');
  assert.equal(review?.municipalNoticePostsApiSha256,'9e2f9ad63d568bb2181c5fd4fa1a63c9012870a9659d646c70a4172e9a183755');
  assert.equal(review?.municipalNoticeCount,60);
  assert.equal(review?.listingWindowDays,365);
  assert.equal(review?.listingSnapshotUrl,'https://milagro.es/wp-json/wp/v2/posts?categories=17&after=2025-12-28T00%3A00%3A00.000Z&per_page=100&page=1&orderby=date&order=desc&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent');
  assert.equal(review?.listingSnapshotSha256,'397f80ec300d06ecc53b8e7d69451e88be253011fbf426496c5dd508bed30914');
  assert.equal(review?.listingSnapshotCount,5);
  assert.equal(review?.verifiedCalls?.length,5);
  assert.equal(review?.verifiedCalls?.[0]?.title,'Anuncio convocatoria oposición Peón Brigada de Obras y Bases');
  assert.equal(review?.verifiedCalls?.[0]?.postContentSha256,'16d22c805167b44fb22cdf8135a533820f441d06acc9af470982824cb1f3f5af');
  assert.equal(review?.verifiedCalls?.[0]?.deadline,'2026-07-13');
  assert.equal(review?.verifiedCalls?.[0]?.documentUrl,'https://milagro.es/wp-content/uploads/2026/07/20260702_Otros_Anuncio-convocatoria-lista-peon-brigada-y-bases-02.07.2026.pdf');
  assert.equal(review?.verifiedCalls?.[0]?.documentSha256,'903f47b498b24b720d2009faaa297ff7df89f279e9e2146b70c2355560409bda');
  assert.equal(review?.verifiedCalls?.[0]?.documentPages,13);
  assert.equal(review?.verifiedCalls?.[1]?.title,'Anuncio y Bases convocatoria mediante oposición Conserje');
  assert.equal(review?.verifiedCalls?.[1]?.deadline,'2026-03-20');
  assert.equal(review?.verifiedCalls?.[1]?.documentSha256,'f2c36d5b31ac4e6e537b7d413e5370a334eb6f23ad53a5796665c454afa045e6');
  assert.equal(review?.verifiedCalls?.[1]?.documentPages,13);
  assert.equal(review?.verifiedCalls?.[2]?.postContentSha256,'e8f25215c903aec629f7b82d747facdc98f432c9b7693e3c9458e3b79d257961');
  assert.equal(review?.verifiedCalls?.[2]?.documents?.length,2);
  assert.equal(review?.verifiedCalls?.[3]?.postContentSha256,'7923ca01104a1e3e042d8a357d0899b41493a015da62344c8fcd1af00c345d7b');
  assert.equal(review?.verifiedCalls?.[3]?.deadline,'2024-11-04');
  assert.equal(review?.verifiedCalls?.[3]?.documents?.length,3);
  assert.equal(review?.verifiedCalls?.[4]?.postContentSha256,'e1aa0e75834714a1b85ca5f762bfe259275fa8e55a4011a93c0a57707834a43a');
  assert.equal(review?.verifiedCalls?.[4]?.deadline,null);
  assert.equal(review?.ivapSearchOutcome,'service-unavailable-generic');
  assert.equal(review?.ivapActiveSearchUrl,MILAGRO_IVAP_SEARCH);
  assert.equal(review?.ivapActiveSearchSha256,'9a52db08abe9aecad00604a4eb6e910ec618b36ae23309f31ca339eba6cc517e');
  assert.equal(review?.ivapAllTimeSearchUrl,'https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/?r01kQry=tC:euskadi;tF:rrhh;tT:empleo_publico;m=documentLanguage.EQ.es,rrhhSponsor.EQ.MILAGRO;pp:r01PageSize.10,r01NavBarBlockSize.10;');
  assert.equal(review?.ivapAllTimeSearchSha256,'a343b8bfd1bcff3ae484cbc1234d29df59189b3acef6f38b883a5df62d381eec');
  assert.equal(review?.ivapActiveRecordCount,0);
  assert.equal(review?.ivapAllTimeFirstPageRecordCount,0);
  assert.equal(review?.ivapAllTimePaginationPresent,false);
  assert.equal(review?.ivapSearchVariants?.length,8);
  assert.deepEqual(review?.ivapSearchVariants?.map(row=>row.label),[
    'MILAGRO','AYUNTAMIENTO DE MILAGRO','MILAGROKO UDALA','UDALA DE MILAGRO',
    'MILAGRO / MILAGRO','MILAGRO/MILAGRO','AYUNTAMIENTO DE MILAGRO / MILAGRO','AYUNTAMIENTO DE MILAGRO/MILAGRO',
  ]);
  for(const variant of review?.ivapSearchVariants??[]){
    assert.equal(variant.activeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.allTimeSearchOutcome,'service-unavailable-generic');
    assert.equal(variant.activeRecordCount,0);
    assert.equal(variant.allTimeFirstPageRecordCount,0);
    assert.equal(variant.allTimePaginationPresent,false);
    assert.ok(variant.activeSearchUrl.includes('rrhhEndDate.GTE.TODAY'));
    assert.ok(!variant.allTimeSearchUrl.includes('rrhhEndDate'));
  }
  assert.equal(review?.ivapSearchVariants?.[1]?.activeSearchSha256,'d172a54054b7643eb1b7fdd378c18eb91427c95ddc2f7046a9f3ae9b8c3fedb5');
  assert.equal(review?.ivapSearchVariants?.[1]?.allTimeSearchSha256,'af689a24be7cf21cf75604450e5711f9b4eb0812b45935dbd78358674dd7c3b3');
  assert.equal(review?.ivapSearchVariants?.[2]?.activeSearchUrl,MILAGROKO_UDALA_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[3]?.activeSearchUrl,UDALA_DE_MILAGRO_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[5]?.activeSearchUrl,MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchUrl,AYUNTAMIENTO_DE_MILAGRO_MILAGRO_UNSPACED_IVAP_SEARCH);
  assert.equal(review?.ivapSearchVariants?.[7]?.activeSearchSha256,'4e1bd913ecc1e86e2dccdb68ad1899d5d283ebe3fcdee3d78a033a220916283d');
  assert.equal(review?.ivapSearchVariants?.[7]?.allTimeSearchSha256,'784b3e3c0559f6ffcd6fdbade74620329f9d553c39f8aedff80e0ebf86e72a90');
  assert.equal(review?.ivapRobotsUrl,'https://www.ivap.euskadi.eus/robots.txt');
  assert.equal(review?.ivapRobotsSha256,'16440734f0539cee74e456306e1ab61f310aafbffcd91d7a7b6b339e18fdf651');
  assert.equal(review?.officialDataCatalogUrl,'https://opendata.euskadi.eus/contenidos/ds_rrhh/empleo_publico_otras_ope/opendata/ofertas.json');
  assert.equal(review?.officialDataCatalogSha256,'5bdf1d47727b074e68de057b5f13b52c27cac7d7b9079b25d727a38d5b67dceb');
  assert.equal(review?.officialDataCatalogMatchCount,0);
  const bon=review?.bonSearch;
  assert.equal(bon?.url,'https://bon.navarra.es/es/busquedas');
  assert.equal(bon?.classification,'1.2.2 o 2.1 Oposiciones y concursos. Oferta pública de empleo');
  assert.equal(bon?.municipalOrganoResults,119);
  assert.equal(bon?.municipalTitleResults,14);
  assert.equal(bon?.organoSearchSha256,'d3d72d628abbca88a58c0ee4e045747e7253e8fd5fb0ad78a0861c505deb4982');
  assert.equal(bon?.titleSearchSha256,'4914f27ae2c3fba08140b29f15b3d882935bafd4539076662fa63c8e50ea5b79');
  assert.equal(bon?.municipalOrganoNotices.length,8);
  assert.equal(bon?.municipalOrganoNotices[0]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/185/11');
  assert.equal(bon?.municipalOrganoNotices[0]?.noticeCode,'L2611626');
  assert.equal(bon?.municipalOrganoNotices[0]?.sha256,'e2e11641ea3e19ab398ea5ee86a3c0f22d7741d289c21079fd4388ef3249e2f4');
  assert.match(bon?.municipalOrganoNotices[0]?.note??'',/20 natural days/);
  assert.equal(bon?.municipalOrganoNotices[7]?.url,'https://bon.navarra.es/es/anuncio/-/texto/2026/36/21');
  assert.equal(bon?.municipalOrganoNotices[7]?.noticeCode,'L2601685');
  assert.match(bon?.municipalOrganoNotices[7]?.note??'',/30 natural days/);
  assert.equal(review?.directoryUrl,'https://administracionelectronica.navarra.es/IDECAL.OpenData.Web/Detalle.aspx?codigo=1690000');
  assert.equal(review?.directorySha256,'159ba435a07d1fb87377148fd5d5cb0cda8dda63fb1f93bef02f896faed91f3b');
  assert.equal(review?.registrationCsvUrl,'https://datosabiertos.navarra.es/dataset/ebce4d71-a914-46ed-b7c6-d7e73046b511/resource/621b149e-4410-4353-b7d1-b08e3ff5d1e2/download/2025-municipios.csv');
  assert.equal(review?.registrationCsvSha256,'6e9ce337fd0f83c1fb5ddfcb40eabc060b71828f8948b08e5809c976cd692e87');
  assert.equal(review?.municipalSedeUrl,'https://milagro.sedelectronica.es/');
  assert.equal(review?.municipalSedeRobotsUrl,'https://milagro.sedelectronica.es/robots.txt');
  assert.equal(review?.municipalSedeRobotsSha256,'d35f8fc02e159fb7ee3dd970957071fe9f46c9af9614042a4c5a9a94fdd6879a');
  assert.match(review?.note??'',/service-unavailable/);
});

const callUrl='https://www.ivap.euskadi.eus/empleo_publico/peon-servicios-multiples-milagro/webivap00-a3lanesk/es/';
const legacyUrl='https://www.ivap.euskadi.eus/webivap00-a3lanesk/es/contenidos/empleo_publico/empleo_publico_1700000000000/es_def/index.shtml';
const bases='https://bon.navarra.es/es/anuncio/-/texto/2026/185/11';
const temario='https://www.ivap.euskadi.eus/contenidos/empleo_publico/milagro_peon/es_def/adjuntos/Temario_Milagro.pdf';
const municipalBases='https://milagro.es/wp-content/uploads/2027/01/bases.pdf';

const card=(href:string,title:string,summary:string,documents='')=>
  `<ul><li class="r01srItem"><div class="r01srItemCommon"><em class="r01srItemDocName"><a href="${href}">${title}</a></em><div class="r01srItemDocDesc">${summary}</div></div>${documents}</li></ul>`;
const cardAdmin=(state='abierto',window='04/01/2027 - 31/01/2027',offerer='AYUNTAMIENTO DE MILAGRO')=>card(
  callUrl,
  'Peón de servicios múltiples',
  `Peón de servicios múltiples Ofertante: ${offerer} (Milagro - Navarra) Nº Plazas: 1 Tipo de contrato: Funcionaria/o Plazo de inscripción ${state} (${window}) BASES`,
  `<div class="r01srItemMetaData"><a href="${bases}">BASES (PDF, 573 KB)</a><a href="${temario}">TEMARIO (PDF, 80 KB)</a></div>`,
);
const field=(label:string,value:string)=>
  `<div class="r01gContentTabSeccion"><span class="r01gContentSeccionTitulo">${label}:</span><span class="r01gContentSeccionTexto">${value}</span></div>`;
const detailStructured=(offerer='AYUNTAMIENTO DE MILAGRO')=>
  field('¿Quién oferta?',offerer)+
  field('Plaza','Peón de servicios múltiples')+
  field('Puesto','Peón de servicios múltiples')+
  field('Nº Plazas','1')+
  field('Clase','Funcionaria/o')+
  field('Tipo de contrato','Funcionaria/o')+
  field('Grupo','E')+
  field('Titulación','Certificado de Escolaridad o equivalente.')+
  field('Perfil lingüístico','Perfil lingüístico: 2, preceptivo.')+
  field('Otros requisitos','Carnet de conducir clase B.')+
  field('Presencial','Las instancias se presentarán en el Registro General durante 20 días naturales desde la publicación en el BON.')+
  field('Plazo','31/01/2027')+
  field('Bases',`<a href="${bases}">Bases</a><a href="${temario}">Temario</a>`)+
  `<a href="http://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/">Bases</a><a href="${municipalBases}">Bases</a><a href="https://example.com/falsa-bases.pdf">Bases</a><a href="#body_convocatoria">Convocatoria</a>`;

test('Milagro IVAP accepts explicit empty results and rejects service errors or other entities',()=>{
  assert.deepEqual(parseMilagroIvapSearch('<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>'),[]);
  assert.throws(()=>parseMilagroIvapSearch('<body>Menú de empleo</body>'));
  assert.throws(()=>parseMilagroIvapSearch('<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'));
  const listings=parseMilagroIvapSearch(cardAdmin());
  assert.equal(listings.length,1);
  assert.deepEqual([listings[0].title,listings[0].places,listings[0].startDate,listings[0].deadline],['Peón de servicios múltiples',1,'2027-01-04','2027-01-31']);
  for(const offerer of [
    'MILAGRO','AYUNTAMIENTO DE MILAGRO','MILAGROKO UDALA','UDALA DE MILAGRO',
    'MILAGRO / MILAGRO','AYUNTAMIENTO DE MILAGRO / MILAGRO',
    'Ayuntamiento de Milagro','Milagro (Navarra)','Ayuntamiento de Milagro (Navarra)','Milagroko Udala',
    'Ayuntamiento de la Villa de Milagro',
  ])
    assert.equal(parseMilagroIvapSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)).length,1,offerer);
  for(const offerer of [
    'Mancomunidad de Servicios Sociales de las Villas de Arguedas, Valtierra, Villafranca, Milagro y Cadreita',
    'Mancomunidad de Residuos de la Ribera Alta','MRSURAN','Mancomunidad de Mairaga',
    'Arguedas','Valtierra','Villafranca','Cadreita',
    'Concejo de Milagro','Agrupación de Milagro','Milagro de Otro','Milagro / Otro','Ayuntamiento de Milagro de Otro','Ayuntamiento de Otro',
  ])
    assert.throws(()=>parseMilagroIvapSearch(cardAdmin('abierto','04/01/2027 - 31/01/2027',offerer)),offerer);
});

test('Milagro IVAP maps structured calls, requirements and official documents without following unofficial links',()=>{
  const now='2026-12-28T00:00:00Z';
  const listing=parseMilagroIvapSearch(cardAdmin())[0];
  const call=parseMilagroIvapDetail(detailStructured(),listing,now);
  assert.equal(call.sourceId,'milagro-ivap');
  assert.equal(call.territory,'Navarra');
  assert.equal(call.organization,'Ayuntamiento de Milagro');
  assert.equal(call.location,'Milagro');
  assert.equal(call.province,'Navarra');
  assert.equal(call.title,'Peón de servicios múltiples');
  assert.equal(call.places,1);
  assert.equal(call.deadline,'2027-01-31');
  assert.equal(call.status,'Próximamente');
  assert.equal(call.group,'E');
  assert.match(call.educationText,/Certificado de Escolaridad/i);
  assert.deepEqual(call.acceptedQualifications,[]);
  assert.match(call.requirements.join(' '),/Perfil lingüístico: 2/i);
  assert.deepEqual(call.documents.map(doc=>[doc.url,doc.kind]),[
    [temario,'temario'],
    [municipalBases,'bases'],
    [bases,'bases'],
    ['https://www.navarra.es/home_es/Actualidad/BON/Boletines/2016/59/Anuncio-25/','bases'],
  ]);
  assert.equal(call.documents.some(doc=>doc.url.startsWith('http:')||doc.url.includes('#')||doc.url.includes('example.com')||doc.url===callUrl),false);
  assert.equal(parseMilagroIvapDetail(detailStructured(),listing,'2027-01-10T00:00:00Z').status,'Abierta');
  assert.equal(parseMilagroIvapDetail(detailStructured(),listing,'2027-02-04T00:00:00Z').status,'Cerrada');
  for(const offerer of ['Mancomunidad de Servicios Sociales de las Villas de Arguedas, Valtierra, Villafranca, Milagro y Cadreita','Mancomunidad de Residuos de la Ribera Alta','Mancomunidad de Mairaga','Arguedas','Concejo de Milagro','Ayuntamiento de Milagro de Otro','Ayuntamiento de Otro'])
    assert.throws(()=>parseMilagroIvapDetail(detailStructured(offerer),listing,now),offerer);
});

test('Milagro IVAP rejects the generic service-unavailable page and accepts explicit empty results',async()=>{
  const now='2026-12-28T00:00:00Z';
  const unavailable={text:async()=>'<body>Lo sentimos, pero en estos momentos no podemos proporcionarle el servicio solicitado.</body>'} as unknown as OfficialClient;
  await assert.rejects(()=>scrapeMilagroIvap(unavailable,now,()=>{}),/no reconoce resultados/);
  const requested:string[]=[];
  const empty={text:async(url:string)=>{
    requested.push(url);
    if(!(MILAGRO_IVAP_SEARCHES as readonly string[]).includes(url))throw new Error(`Unexpected URL ${url}`);
    return '<body>Su búsqueda no ha obtenido ningún resultado. Sugerencias</body>';
  }} as unknown as OfficialClient;
  assert.deepEqual(await scrapeMilagroIvap(empty,now,()=>{}),[]);
  assert.equal(requested.length,8);
});
