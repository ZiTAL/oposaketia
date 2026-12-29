import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {IHOLDY_SEARCH,IHOLDY_SEARCH_TERMS,parseIholdyNotice,parseIholdySearch,scrapeIholdy} from '../scripts/scrapers/iholdy';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T05:45:00Z';
const origin='https://www.iholdy.fr';
const search=(links:Array<[string,string]>,term='emploi',pages=1)=>`<main><h1>Recherche</h1><p>10 résultats</p>${links.map(([title,path])=>`<article><h2><a href="${origin}/${path}">${title}</a></h2></article>`).join('')}<nav role="navigation" aria-label="Pagination"><a href="${origin}/recherche/${term}">1</a><a href="${origin}/recherche/${term}/page_${pages}">${pages}</a></nav></main>`;
const notice=(title:string,body:string,extra='')=>`<main class="content tpl-article"><h1>${title}</h1><div id="description"></div><div id="texte">${body}</div>${extra}</main>`;

test('Iholdy search discovers future municipal recruitment notices across pages',()=>{
  assert.deepEqual(parseIholdySearch(search([['Offre d’emploi – agent d’accueil','offre-emploi-agent-accueil'],['Concert','concert']],'emploi',2),'emploi',1),{
    urls:[`${origin}/offre-emploi-agent-accueil`],
    pages:2,
  });
  assert.throws(()=>parseIholdySearch(search([['Offre d’emploi – agent d’accueil','offre-emploi-agent-accueil']],'emploi',51),'emploi',1));
  assert.throws(()=>parseIholdySearch('<main><h1>Recherche</h1></main>','emploi',1));
  assert.throws(()=>parseIholdySearch(search([['Recrutement','offre-emploi']],'emploi',1).replace(`${origin}/offre-emploi`,'https://example.com/offre-emploi'),'emploi',1));
});

test('Iholdy notices verify municipal recruiter, explicit deadlines and same-site PDFs',()=>{
  const noticeUrl=`${origin}/offre-emploi-agent-accueil`;
  const open=parseIholdyNotice(notice(
    'Offre d’emploi – agent d’accueil',
    '<p>La mairie d’Iholdy recrute un agent d’accueil.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/media/iholdy/telechargement/offre-2027.pdf">Offre PDF</a>',
  ),noticeUrl,now);
  assert.ok(open);
  assert.equal(open.id.startsWith('iholdy-'),true);
  assert.equal(open.title,'Offre d’emploi – agent d’accueil');
  assert.equal(open.organization,'Commune d’Iholdy');
  assert.equal(open.location,'Iholdy');
  assert.equal(open.province,'Baja Navarra');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,noticeUrl);
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,`${origin}/media/iholdy/telechargement/offre-2027.pdf`);
  assert.equal(open.documents[1].sha256,null);

  const closed=parseIholdyNotice(notice(
    'Recrutement d’un agent saisonnier',
    '<p>La commune d’Iholdy recherche un agent saisonnier.</p><p>Candidatures avant le 14/12/2026.</p>',
  ),`${origin}/recrutement-agent-saisonnier`,now);
  assert.equal(closed?.deadline,'2026-12-14');
  assert.equal(closed?.status,'Cerrada');

  const pending=parseIholdyNotice(notice(
    'Offre d’emploi – agent technique',
    '<p>La commune d’Iholdy recrute un agent technique. Contact : mairie.iholdy@orange.fr.</p>',
  ),`${origin}/offre-emploi-agent-technique`,now);
  assert.equal(pending?.deadline,null);
  assert.equal(pending?.status,'Pendiente de confirmar');

  const emailOnly=parseIholdyNotice(notice(
    'Offre d’emploi',
    '<p>La mairie recrute un agent d’entretien. Candidatures à mairie.iholdy@orange.fr.</p>',
  ),`${origin}/offre-emploi-entretien`,now);
  assert.ok(emailOnly);

  assert.equal(parseIholdyNotice(notice(
    'Offre d’emploi – agent d’entretien',
    '<p>La Communauté d’Agglomération Pays Basque recrute un agent pour Iholdy.</p>',
  ),`${origin}/offre-emploi-capb`,now),null);
  assert.equal(parseIholdyNotice(notice(
    'Offre d’emploi – agent d’entretien',
    '<p>La commune d’Iholdy recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir</a></p>',
  ),`${origin}/offre-emploi-partagee`,now),null);
  assert.equal(parseIholdyNotice(notice(
    'Offre d’emploi – agent d’entretien',
    '<p>La commune de Guiche recrute un agent.</p>',
  ),`${origin}/offre-emploi-guiche`,now),null);
  assert.equal(parseIholdyNotice(notice(
    'Concert',
    '<p>La commune d’Iholdy organise un concert.</p>',
  ),`${origin}/concert`,now),null);
  assert.equal(parseIholdyNotice(
    `<main class="content tpl-page-sommaire"><h1>Offre d’emploi</h1><div id="texte">La commune d’Iholdy recrute un agent.</div></main>`,
    `${origin}/offre-emploi`,
    now,
  ),null);
});

test('Iholdy scraper starts from the reusable municipal search and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${origin}/offre-emploi-agent-accueil`;
  const pdfUrl=`${origin}/media/iholdy/telechargement/offre-2027.pdf`;
  const empty=(term:string)=>search([],term,1);
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===`${origin}/recherche/emploi`)return search([['Offre d’emploi – agent d’accueil','offre-emploi-agent-accueil']],'emploi',2);
      if(url===`${origin}/recherche/emploi/page_2`)return empty('emploi');
      if(url.startsWith(`${origin}/recherche/`))return empty(url.match(/\/recherche\/([^/]+)/)?.[1]??'emploi');
      if(url===futureUrl)return notice('Offre d’emploi – agent d’accueil','<p>La mairie d’Iholdy recrute un agent d’accueil.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/media/iholdy/telechargement/offre-2027.pdf">Offre PDF</a>');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeIholdy(client as never,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].sourceUrl,futureUrl);
  assert.equal(calls[0].deadline,'2027-02-15');
  assert.equal(calls[0].status,'Abierta');
  assert.equal(calls[0].documents.length,2);
  assert.equal(calls[0].documents[1].url,pdfUrl);
  assert.match(calls[0].documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(calls[0].sourceHash??'',/^[a-f0-9]{64}$/);
  assert.ok(requested.includes(`${origin}/recherche/emploi/page_2`));
  assert.equal(IHOLDY_SEARCH_TERMS.length,27);
});

test('Iholdy is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('iholdy'));
  assert.equal(sources.find(source=>source.id==='iholdy')?.url,IHOLDY_SEARCH);
  assert.equal(allowedUrl(IHOLDY_SEARCH).hostname,'www.iholdy.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;searchUrl?:string;searchPageSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-iholdy');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('iholdy'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-search-connected-no-current-iholdy-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-29T05:45:00Z');
  assert.equal(entry.employmentPageReview?.searchUrl,IHOLDY_SEARCH);
  assert.equal(entry.employmentPageReview?.searchPageSha256,'cee8ed1ca84e7bd9bc3349ffd08dfae97c565e6e7a1dfd5a8fa7cdfa89d579ec');
});
