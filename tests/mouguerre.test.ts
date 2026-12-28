import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allowedUrl} from '../scripts/scrapers/http';
import {MOUGUERRE_SEARCH,deadlineFrom,parseMouguerreNotice,parseMouguerreSearch,scrapeMouguerre} from '../scripts/scrapers/mouguerre';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const origin='https://mouguerre.fr';
const search=(links:Array<[string,string]>,term='emploi',pages=1)=>`<main><h1>Recherche</h1><p>10 résultats</p>${links.map(([title,path])=>`<article><h2><a href="${origin}/${path}">${title}</a></h2></article>`).join('')}<nav aria-label="Pagination"><a href="${origin}/recherche/${term}/page_${pages}">${pages}</a></nav></main>`;
const notice=(title:string,body:string,extra='')=>`<main><h1>${title}</h1><div id="description"></div><div id="texte">${body}</div>${extra}</main>`;

test('Mouguerre search discovers future recruitment notices across pages',()=>{
  assert.deepEqual(parseMouguerreSearch(search([['Offre d’emploi', 'futur-poste'],['Concert','concert']],'emploi',2),'emploi',1),{
    urls:[`${origin}/futur-poste`],
    pages:2,
  });
  assert.throws(()=>parseMouguerreSearch(search([['Offre d’emploi','futur-poste']],'emploi',51),'emploi',1),/pagination/);
  assert.throws(()=>parseMouguerreSearch('<main><h1>Recherche</h1></main>','emploi',1),/structure/);
  assert.throws(()=>parseMouguerreSearch(search([['Offre d’emploi','https://example.org/poste']],'emploi',1),'emploi',1));
});

test('Mouguerre parses only municipal recruitment notices and explicitly stated dates',()=>{
  const noticeUrl=`${origin}/offre-d-emploi`;
  const call=parseMouguerreNotice(notice('Offre d’emploi','La commune de Mouguerre recrute un agent d’accueil (H/F). Date limite de candidature : 15 février 2027.'),noticeUrl,'2026-12-28T00:00:00Z');
  assert.ok(call);
  assert.equal(call.sourceId,'mouguerre');
  assert.equal(call.title,'Agent d’accueil (H/F)');
  assert.equal(call.organization,'Commune de Mouguerre');
  assert.equal(call.location,'Mouguerre');
  assert.equal(call.province,'Lapurdi');
  assert.equal(call.deadline,'2027-02-15');
  assert.equal(call.status,'Abierta');
  assert.equal(call.sourceUrl,noticeUrl);
  assert.equal(call.documents[0].url,noticeUrl);
  assert.match(call.documents[0].sha256??'',/^[a-f0-9]{64}$/);

  const numeric=parseMouguerreNotice(notice('Poste à pourvoir','La mairie de Mouguerre recherche un agent technique. Candidature à envoyer avant le 15/11/2024.'),`${origin}/poste`, '2026-12-28T00:00:00Z');
  assert.equal(numeric?.deadline,'2024-11-15');
  assert.equal(numeric?.status,'Cerrada');
  assert.equal(numeric?.title,'Agent technique');

  const noDeadline=parseMouguerreNotice(notice('Recrutement d’un agent','La commune de Mouguerre recrute un agent.'),`${origin}/recrutement-agent`,'2026-12-28T00:00:00Z');
  assert.equal(noDeadline?.deadline,null);
  assert.equal(noDeadline?.status,'Pendiente de confirmar');

  const ended=parseMouguerreNotice(notice('Recrutement d’un agent','La commune de Mouguerre recrute un agent.','<input id="aaaa-mm-jj-fin" value="2026-04-13">'),`${origin}/recrutement-agent-2`,'2026-12-28T00:00:00Z');
  assert.equal(ended?.deadline,null);
  assert.equal(ended?.status,'Cerrada');

  assert.equal(deadlineFrom('Date limite : 15 mars 2026. Les fiches doivent être transmises avant le 22 mars 2026.'),null);
  assert.equal(parseMouguerreNotice(notice('Emplois saisonniers','La Communauté d’Agglomération Pays Basque recrute des agents saisonniers pour la commune de Mouguerre. Date limite : 25 février 2026.'),`${origin}/saisonniers`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseMouguerreNotice(notice('Recrutement','La commune de Guiche recrute un agent. Date limite : 15/02/2027.'),noticeUrl,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseMouguerreNotice(notice('Recensement de la population','Un agent recenseur recruté par la commune vous remettra une notice.'),`${origin}/recensement`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseMouguerreNotice(notice('Recrutement','La commune de Mouguerre recrute un agent. <a href="https://www.emploi-territorial.fr/offre/test">Voir</a>'),noticeUrl,'2026-12-28T00:00:00Z'),null);
});

test('Mouguerre scraper starts from reusable search and attaches official PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${origin}/futur-poste`;
  const pdfUrl=`${origin}/media/mouguerre/actualites/offre-2027.pdf`;
  const empty=(term:string)=>search([],term);
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===`${origin}/recherche/emploi`)return search([['Offre d’emploi','futur-poste']]);
      if(url.startsWith(`${origin}/recherche/`))return empty(url.match(/\/recherche\/([^/]+)/)?.[1]??'emploi');
      if(url===futureUrl)return notice('Offre d’emploi','La commune de Mouguerre recrute un agent d’accueil. Date limite de candidature : 15 février 2027. <a href="/media/mouguerre/actualites/offre-2027.pdf">Offre PDF</a><a href="https://example.com/fausse.pdf">Fausse fiche</a>');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const calls=await scrapeMouguerre(client as never,'2026-12-28T00:00:00Z');
  assert.equal(calls.length,1);
  assert.equal(calls[0].deadline,'2027-02-15');
  assert.equal(calls[0].status,'Abierta');
  assert.equal(calls[0].documents.length,2);
  assert.equal(calls[0].documents[1].url,pdfUrl);
  assert.match(calls[0].documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.ok(requested.includes(MOUGUERRE_SEARCH));
});

test('Mouguerre is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('mouguerre'));
  assert.equal(sources.find(source=>source.id==='mouguerre')?.url,MOUGUERRE_SEARCH);
  assert.equal(allowedUrl(MOUGUERRE_SEARCH).hostname,'mouguerre.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string; sourceIds:string[]; employmentPageReview?:{outcome?:string; reviewedAt?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-mouguerre');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('mouguerre'));
  assert.ok(entry.sourceIds.includes('emploi-territorial'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-search-connected-no-current-mouguerre-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28');
});
