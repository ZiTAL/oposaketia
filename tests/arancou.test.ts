import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARANCOU_POST_SITEMAP,parseArancouPost,parseArancouSitemap,scrapeArancou} from '../scripts/scrapers/arancou';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T06:07:00Z';
const origin='https://www.arancou.fr';
const sitemap=(paths:string[])=>`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path=>`<url><loc>${origin}${path}</loc><lastmod>2026-12-19T10:18:36+00:00</lastmod></url>`).join('')}</urlset>`;
const post=(title:string,body:string,extra='')=>`<main><div class="article-full"><h1>${title}</h1><p class="meta-nav">Écrit le 12/08/2026, dans Divers</p>${body}${extra}</div></main>`;

test('Arancou sitemap discovers every published post and rejects malformed listings',()=>{
  assert.deepEqual(parseArancouSitemap(sitemap(['/202612/offre-emploi-agent/',`/202701/communique/`])),[
    `${origin}/202612/offre-emploi-agent/`,
    `${origin}/202701/communique/`,
  ]);
  assert.throws(()=>parseArancouSitemap('<html></html>'));
  assert.throws(()=>parseArancouSitemap(sitemap([])));
  assert.throws(()=>parseArancouSitemap(sitemap(['/202612/offre-emploi-agent/','/202612/offre-emploi-agent/'])));
  assert.throws(()=>parseArancouSitemap(sitemap(['/202612/offre-emploi-agent/']).replace(origin,'https://example.com')));
  assert.throws(()=>parseArancouSitemap(sitemap(['/wp-json/wp/v2/posts'])));
});

test('Arancou posts verify municipal recruitment, explicit deadlines and same-site PDFs',()=>{
  const noticeUrl=`${origin}/202701/offre-emploi-agent-accueil/`;
  const open=parseArancouPost(post(
    'Offre d’emploi – agent d’accueil',
    '<p>La mairie d’Arancou recrute un agent d’accueil.</p><p>Date limite de dépôt des candidatures : vendredi 15 janvier 2027.</p><a href="/01-medias/2027/01/offre-2027.pdf">Offre PDF</a>',
  ),noticeUrl,now);
  assert.ok(open);
  assert.equal(open.id.startsWith('arancou-'),true);
  assert.equal(open.title,'Offre d’emploi – agent d’accueil');
  assert.equal(open.organization,'Commune d’Arancou');
  assert.equal(open.location,'Arancou');
  assert.equal(open.province,'Baja Navarra');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,noticeUrl);
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,`${origin}/01-medias/2027/01/offre-2027.pdf`);
  assert.equal(open.documents[1].sha256,null);

  const closed=parseArancouPost(post(
    'Recrutement d’un agent saisonnier',
    '<p>La commune d’Arancou recherche un agent saisonnier.</p><p>Candidatures avant le 14/12/2026.</p>',
  ),`${origin}/202612/recrutement-agent-saisonnier/`,now);
  assert.equal(closed?.deadline,'2026-12-14');
  assert.equal(closed?.status,'Cerrada');

  const pending=parseArancouPost(post(
    'Offre d’emploi – agent technique',
    '<p>La commune d’Arancou recrute un agent technique. Contact : mairie@arancou.fr.</p>',
  ),`${origin}/202612/offre-emploi-agent-technique/`,now);
  assert.equal(pending?.deadline,null);
  assert.equal(pending?.status,'Pendiente de confirmar');

  const emailOnly=parseArancouPost(post(
    'Poste d’agent d’entretien',
    '<p>Commune d’Arancou. Poste d’agent d’entretien. Contact : mairie@arancou.fr.</p>',
  ),`${origin}/202612/poste-agent-entretien/`,now);
  assert.ok(emailOnly);

  assert.equal(parseArancouPost(post(
    'Appel à candidatures : la commune recherche le futur exploitant de son bar-restaurant multiservices',
    '<p>La commune d’Arancou lance un appel à candidatures pour l’exploitation de son bar-restaurant multiservices.</p><p>Date limite de dépôt des candidatures : vendredi 30 octobre 2026 à 12 h.</p>',
  ),`${origin}/202608/appel-a-candidatures-exploitant/`,now),null);
  assert.equal(parseArancouPost(post(
    'Offre d’emploi – agent d’entretien',
    '<p>La Communauté d’agglomération Pays Basque recrute un agent pour la commune d’Arancou.</p>',
  ),`${origin}/202612/offre-emploi-capb/`,now),null);
  assert.equal(parseArancouPost(post(
    'Offre d’emploi – agent d’entretien',
    '<p>La commune d’Arancou recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir</a></p>',
  ),`${origin}/202612/offre-emploi-partagee/`,now),null);
  assert.equal(parseArancouPost(post(
    'Offre d’emploi – agent d’entretien',
    '<p>La commune de Bidache recrute un agent d’entretien.</p>',
  ),`${origin}/202612/offre-emploi-bidache/`,now),null);
  assert.equal(parseArancouPost(post(
    'Concert exceptionnel dimanche 20 septembre à Arancou',
    '<p>La commune d’Arancou organise un concert.</p>',
  ),`${origin}/202609/concert/`,now),null);
  assert.throws(()=>parseArancouPost(
    '<main><h1>Offre d’emploi</h1><p>La commune d’Arancou recrute un agent.</p></main>',
    `${origin}/202612/offre-emploi/`,
    now,
  ));
});

test('Arancou scraper starts from the reusable official post sitemap and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${origin}/202701/offre-emploi-agent-accueil/`;
  const concertUrl=`${origin}/202612/concert/`;
  const pdfUrl=`${origin}/01-medias/2027/01/offre-2027.pdf`;
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===ARANCOU_POST_SITEMAP)return sitemap(['/202612/concert/','/202701/offre-emploi-agent-accueil/']);
      if(url===futureUrl)return post('Offre d’emploi – agent d’accueil','<p>La mairie d’Arancou recrute un agent d’accueil.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/01-medias/2027/01/offre-2027.pdf">Offre PDF</a>');
      if(url===concertUrl)return post('Concert exceptionnel dimanche 20 septembre à Arancou','<p>La commune d’Arancou organise un concert.</p>');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeArancou(client as never,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].sourceUrl,futureUrl);
  assert.equal(calls[0].deadline,'2027-02-15');
  assert.equal(calls[0].status,'Abierta');
  assert.equal(calls[0].documents.length,2);
  assert.equal(calls[0].documents[1].url,pdfUrl);
  assert.match(calls[0].documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(calls[0].sourceHash??'',/^[a-f0-9]{64}$/);
  assert.ok(requested.includes(futureUrl));
  assert.ok(requested.includes(concertUrl));
});

test('Arancou is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('arancou'));
  assert.equal(sources.find(source=>source.id==='arancou')?.url,ARANCOU_POST_SITEMAP);
  assert.equal(allowedUrl(ARANCOU_POST_SITEMAP).hostname,'www.arancou.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;postSitemapUrl?:string;postSitemapSha256?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-arancou');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('arancou'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-post-sitemap-connected-no-current-arancou-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-29T06:07:00Z');
  assert.equal(entry.employmentPageReview?.postSitemapUrl,ARANCOU_POST_SITEMAP);
  assert.equal(entry.employmentPageReview?.postSitemapSha256,'1452d890a6275e56928ba2b5f69e7b1d296760c89c3d2e101367a5b77e40a6d6');
});
