import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AINHOA_BASQUE_SEARCH, AINHOA_SEARCH, parseAinhoaNotice, parseAinhoaSearch, scrapeAinhoa} from '../scripts/scrapers/ainhoa';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const FR='https://www.ainhoa.fr';
const EU='https://herria.ainhoa.fr';
const search=(links:Array<[string,string]>,options:{origin?:string;term?:string;page?:number;heading?:string;count?:string}={})=>{
  const origin=options.origin??FR,term=options.term??'emploi',page=options.page??1;
  const heading=options.heading??(origin===EU?'Bilatu':'Recherche');
  const count=options.count??(origin===EU?'1 emaitzak':'1 résultat');
  return `<main><h1>${heading}</h1><p>${count}</p>${links.map(([title,path])=>`<article><h2><a href="${origin}${path}">${title}</a></h2></article>`).join('')}<nav aria-label="${origin===EU?'Nabigazioa orrika':'Pagination'}"><a href="${origin}/recherche/${term}">1</a><a href="${origin}/recherche/${term}/page_${page}">${page}</a></nav></main>`;
};
const notice=(title:string,body:string,options:{type?:string;extra?:string}={})=>`<script>type = "${options.type??'article'}";</script><main><h1>${title}</h1><div id="description"></div><article><div id="texte">${body}</div>${options.extra??''}</article></main>`;

test('Ainhoa bilingual search discovers recruitment articles and pagination',()=>{
  assert.deepEqual(parseAinhoaSearch(search([['Offre d’emploi – agent d’entretien','/offre-emploi'],['Concert','/concert']],{term:'emploi',page:2}),FR,'emploi',1),{
    urls:[`${FR}/offre-emploi`],
    pages:2,
  });
  assert.deepEqual(parseAinhoaSearch(search([['Lan eskaintza: zaintzailea','/lan-eskaintza'],['Berria','/berria']],{origin:EU,term:'eskaintza',heading:'Bilatu',count:'7 emaitzaks'}),EU,'eskaintza',1),{
    urls:[`${EU}/lan-eskaintza`],
    pages:1,
  });
  assert.throws(()=>parseAinhoaSearch(search([['Offre d’emploi','/offre-emploi']],{heading:'Bilatu'}),FR,'emploi',1));
  assert.throws(()=>parseAinhoaSearch(search([['Offre d’emploi','/offre-emploi']],{term:'emploi',page:51}),FR,'emploi',1));
  assert.throws(()=>parseAinhoaSearch('<main><h1>Recherche</h1></main>',FR,'emploi',1));
});

test('Ainhoa notices verify municipal recruiter, deadlines and official PDFs',()=>{
  const historical=parseAinhoaNotice(notice(
    'Lan eskaintza: Ainhoako eskola zerbitzu zibikoa',
    '<p>Ainhoako eskola zerbitzu zibikoa bilatzen ari da, 2023-2024 irakasle taldearekin lan egiteko.</p><p><b>Baldintzak</b>: 16 eta 25 urte bitartekoak izatea eta inoiz zerbitzu zibikorik egin ez izana.</p><p><b>Kontaktua</b>: Ainhoako eskolako zuzendaria.</p>',
    {extra:'<input id="aaaa-mm-jj-fin" value="2027-06-28">'},
  ),`${EU}/offre-emploi-recherche-service-civique-ecole-d-ainhoa-eu`,now);
  assert.ok(historical);
  assert.equal(historical.id.startsWith('ainhoa-'),true);
  assert.equal(historical.title,'Lan eskaintza: Ainhoako eskola zerbitzu zibikoa');
  assert.equal(historical.organization,'Commune d’Ainhoa');
  assert.equal(historical.location,'Ainhoa');
  assert.equal(historical.province,'Lapurdi');
  assert.equal(historical.deadline,null);
  assert.equal(historical.status,'Pendiente de confirmar');
  assert.equal(historical.documents.length,1);
  assert.match(historical.documents[0].sha256??'',/^[a-f0-9]{64}$/);

  const open=parseAinhoaNotice(notice(
    'Offre d’emploi – agent d’entretien',
    '<p>La mairie d’Ainhoa recrute un agent d’entretien.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/media/ainhoa/actualites/offre-2027.pdf">Afficher l’offre</a>',
  ),`${FR}/offre-emploi-2027`,now);
  assert.ok(open);
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,`${FR}/media/ainhoa/actualites/offre-2027.pdf`);
  assert.equal(open.documents[1].sha256,null);

  const basqueDeadline=parseAinhoaNotice(notice(
    'Enplegu eskaintza',
    '<p>Ainhoako Herriko Etxeak langile bat kontratatzen du.</p><p>Eskaerak aurkezteko epea: 2027ko martxoaren 10a arte.</p>',
  ),`${EU}/enplegu-eskaintza`,now);
  assert.equal(basqueDeadline?.deadline,'2027-03-10');
  assert.equal(basqueDeadline?.status,'Abierta');

  const closed=parseAinhoaNotice(notice(
    'Recrutement d’un agent d’accueil',
    '<p>La commune d’Ainhoa recherche un agent d’accueil. Candidatures avant le 14/12/2026.</p>',
  ),`${FR}/recrutement-accueil`,now);
  assert.equal(closed?.deadline,'2026-12-14');
  assert.equal(closed?.status,'Cerrada');

  assert.equal(parseAinhoaNotice(notice(
    'Offre d’emploi – Communauté d’Agglomération Pays Basque',
    '<p>La Communauté d’Agglomération Pays Basque recrute un agent pour la commune d’Ainhoa.</p>',
  ),`${FR}/offre-capb`,now),null);
  assert.equal(parseAinhoaNotice(notice(
    'Offre d’emploi',
    '<p>La commune de Guiche recrute un agent.</p>',
  ),`${FR}/offre-guiche`,now),null);
  assert.equal(parseAinhoaNotice(notice(
    'Offres d’emploi',
    '<p>La mairie d’Ainhoa recherche des saisonniers pour renforcer son équipe technique en juillet et août.</p>',
    {type:'page'},
  ),`${FR}/offres-d-emploi`,now),null);
  assert.equal(parseAinhoaNotice(notice(
    'Offre d’emploi',
    '<p>La commune d’Ainhoa recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir</a></p>',
  ),`${FR}/offre-partagee`,now),null);
  assert.equal(parseAinhoaNotice(notice(
    'Concert',
    '<p>La commune d’Ainhoa organise un concert.</p>',
  ),`${FR}/concert`,now),null);
});

test('Ainhoa scraper pages both official searches and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${FR}/offre-emploi-2027`;
  const basqueUrl=`${EU}/lan-eskaintza-2027`;
  const pdfUrl=`${FR}/media/ainhoa/actualites/offre-2027.pdf`;
  const empty=(origin:string,term:string)=>search([],{origin,term});
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===`${FR}/recherche/emploi`)return search([['Offre d’emploi – agent d’entretien','/offre-emploi-2027']],{origin:FR,term:'emploi',page:2,count:'1 résultat'});
      if(url===`${FR}/recherche/emploi/page_2`)return empty(FR,'emploi');
      if(url===`${EU}/recherche/eskaintza`)return search([['Lan eskaintza: zaintzailea','/lan-eskaintza-2027']],{origin:EU,term:'eskaintza',heading:'Bilatu',count:'1 emaitzak'});
      if(url.startsWith(`${FR}/recherche/`))return empty(FR,url.match(/\/recherche\/([^/]+)/)?.[1]??'emploi');
      if(url.startsWith(`${EU}/recherche/`))return empty(EU,url.match(/\/recherche\/([^/]+)/)?.[1]??'enplegu');
      if(url===futureUrl)return notice('Offre d’emploi – agent d’entretien','<p>La mairie d’Ainhoa recrute un agent d’entretien. Date limite de candidature : 15 février 2027.</p><a href="/media/ainhoa/actualites/offre-2027.pdf">Offre PDF</a>');
      if(url===basqueUrl)return notice('Lan eskaintza: zaintzailea','<p>Ainhoako Herriko Etxea langile bila dabil.</p><p>Eskaerak aurkezteko epea: 2027ko martxoaren 10a arte.</p>');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeAinhoa(client as never,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  const open=calls.find(call=>call.sourceUrl===futureUrl);
  assert.ok(open);
  assert.equal(open.deadline,'2027-02-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,pdfUrl);
  assert.match(open.documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(open.sourceHash??'',/^[a-f0-9]{64}$/);
  const basque=calls.find(call=>call.sourceUrl===basqueUrl);
  assert.equal(basque?.deadline,'2027-03-10');
  assert.ok(requested.includes(`${FR}/recherche/emploi/page_2`));
  assert.ok(requested.includes(`${EU}/recherche/eskaintza`));
});

test('Ainhoa is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('ainhoa'));
  assert.equal(sources.find(source=>source.id==='ainhoa')?.url,AINHOA_SEARCH);
  assert.equal(allowedUrl(AINHOA_SEARCH).hostname,'www.ainhoa.fr');
  assert.equal(allowedUrl(AINHOA_BASQUE_SEARCH).hostname,'herria.ainhoa.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;searchUrl?:string;basqueSearchUrl?:string;historicalNoticeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-ainhoa');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('ainhoa'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-search-connected-historical-ainhoa-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28T19:30:00Z');
  assert.equal(entry.employmentPageReview?.searchUrl,AINHOA_SEARCH);
  assert.equal(entry.employmentPageReview?.basqueSearchUrl,AINHOA_BASQUE_SEARCH);
  assert.equal(entry.employmentPageReview?.historicalNoticeUrl,'https://herria.ainhoa.fr/offre-emploi-recherche-service-civique-ecole-d-ainhoa-eu');
});
