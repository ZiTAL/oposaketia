import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  BRISCOUS_CATEGORY,
  BRISCOUS_SEARCH,
  BRISCOUS_SEARCH_TERMS,
  deadlineFrom,
  parseBriscousCategory,
  parseBriscousNotice,
  parseBriscousSearch,
  scrapeBriscous,
} from '../scripts/scrapers/briscous';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const origin='https://www.briscous.fr';
const now='2026-12-28T00:00:00Z';
const category=(links:string[],next='')=>`<div id="content"><h1 class="entry-title"><span>Offres d’emploi</span></h1>${links.map(url=>`<div class="latest-news"><div class="contenu"><p>Offre d’emploi</p></div><a class="suite" href="${url}">Lire l'article</a></div>`).join('')}${next?`<a class="next page-numbers" href="${next}">Suivant »</a>`:''}</div>`;
const results=(term:string,links:Array<[string,string]>,next='')=>`<html><head>${next?`<link rel="next" href="${next}">`:''}</head><body><div id="content"><h1 class="entry-title">Résultats pour : <span>${term}</span></h1>${links.map(([title,url])=>`<h2 class="sous-titre"><a href="${url}">${title}</a></h2>`).join('')}</div></body></html>`;
const notice=(title:string,body:string,options:{classes?:string;links?:string}={})=>`<body class="${options.classes??'single-post'}"><div id="content"><h1 class="entry-title">${title}</h1><div class="entry-content">${body?`<p>${body}</p>`:''}${options.links??''}</div></div></body>`;

test('Briscous category and search discover future municipal articles with pagination',()=>{
  const article=`${origin}/actualites/offres-demploi/recensement-de-la-population`;
  assert.deepEqual(parseBriscousCategory(category([article],`${origin}/categorie/actualites/offres-demploi/page/2`)),{
    urls:[article],
    next:`${origin}/categorie/actualites/offres-demploi/page/2`,
  });
  assert.throws(()=>parseBriscousCategory(category([],`${origin}/categorie/actualites/page/2`)),/pagination/);
  assert.throws(()=>parseBriscousCategory(category([`${origin}/actualites/offre?x=1`])),/article URL/);
  assert.throws(()=>parseBriscousCategory('<div id="content"><h1>Actualités</h1></div>'),/category changed/);

  assert.deepEqual(parseBriscousSearch(results('poste',[
    ['Offre d’emploi',`${origin}/actualites/offre-demploi-11`],
    ['La Poste',`${origin}/au-quotidien/la-poste`],
    ['Concert',`${origin}/actualites/concert`],
  ],`${origin}/search/emploi/page/2`),'emploi'),{
    urls:[`${origin}/actualites/offre-demploi-11`],
    next:`${origin}/search/emploi/page/2`,
  });
  assert.deepEqual(parseBriscousSearch(results('zzzz',[]),'zzzz'),{urls:[],next:null});
  assert.deepEqual(parseBriscousSearch('<div id="content"><h1 class="entry-title">Rien de trouvé...</h1></div>','zzzz'),{urls:[],next:null});
  assert.throws(()=>parseBriscousSearch('<div id="content"><h1>Recherche</h1></div>','emploi'),/search structure/);
  assert.throws(()=>parseBriscousSearch(results('emploi',[],`${origin}/search/autre/page/2`),'emploi'),/pagination/);
  assert.throws(()=>parseBriscousSearch(results('emploi',[['Offre d’emploi','https://example.org/actualites/offre']]),'emploi'));
});

test('Briscous notices verify municipal recruitment and explicit deadlines only',()=>{
  const census=parseBriscousNotice(notice(
    'RECENSEMENT… Recrutement',
    'La commune de Briscous recherche 5 agents recenseurs (H/F) pour le recensement de la population qui se déroulera du 18 janvier au 17 février 2024. Comment postuler ? Renseignez-vous auprès de la Mairie de Briscous, service Ressources Humaines ou ressourceshumaines@briscous.fr.',
  ),`${origin}/actualites/offres-demploi/recensement-de-la-population`,now);
  assert.ok(census);
  assert.equal(census.sourceId,'briscous');
  assert.equal(census.organization,'Commune de Briscous');
  assert.equal(census.location,'Briscous');
  assert.equal(census.province,'Lapurdi');
  assert.equal(census.deadline,null);
  assert.equal(census.status,'Pendiente de confirmar');
  assert.equal(census.documents.length,1);
  assert.match(census.documents[0].sha256??'',/^[a-f0-9]{64}$/);

  const recrute=parseBriscousNotice(notice(
    'La Commune de Briscous recrute :',
    '1 animateur enfance jeunesse à partir du 29 août 2025 à 33h. Détail de l’offre dans le lien ci-dessous, https://candidat.francetravail.fr/offres/recherche/detail/193BKQC',
  ),`${origin}/actualites/la-commune-de-briscous-recrute`,now);
  assert.ok(recrute);
  assert.equal(recrute.deadline,null);
  assert.equal(recrute.status,'Pendiente de confirmar');

  const open=parseBriscousNotice(notice(
    'Offre d’emploi – agent d’accueil',
    'La mairie de Briscous recrute un agent d’accueil. Date limite de candidature : 15 février 2027.',
    {links:'<a href="/wp-content/uploads/2027/01/offre-accueil.pdf">Offre PDF</a><a href="https://example.org/fausse.pdf">Fausse fiche</a>'},
  ),`${origin}/actualites/offre-accueil-2027`,now);
  assert.ok(open);
  assert.equal(open.deadline,'2027-02-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,`${origin}/wp-content/uploads/2027/01/offre-accueil.pdf`);
  assert.equal(open.documents[1].sha256,null);

  const closed=parseBriscousNotice(notice(
    'Recrutement d’un agent technique',
    'La commune de Briscous recherche un agent technique. Candidatures avant le 14/12/2026.',
  ),`${origin}/actualites/recrutement-technique`,now);
  assert.equal(closed?.deadline,'2026-12-14');
  assert.equal(closed?.status,'Cerrada');

  assert.equal(deadlineFrom('Date limite : 15 mars 2026. Les fiches doivent être transmises avant le 22 mars 2026.'),null);
  assert.equal(parseBriscousNotice(notice('Offre d’emploi',''),`${origin}/actualites/offre-demploi-11`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Recherche Service Civique',
    'La Municipalité recherche un service civique. Il s’inscrit dans le code du service national et non pas dans le code du travail.',
  ),`${origin}/actualites/offres-demploi/recherche-service-civique`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Campagne de recrutement des saisonniers',
    'Comme chaque année, la Communauté d’Agglomération Pays Basque recrute des saisonniers pour les piscines communautaires.',
  ),`${origin}/actualites/campagne-de-recrutement-des-saisonniers`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Offre d’emploi',
    'Le Syndicat Bil Ta Garbi recrute un responsable du centre de tri à Bayonne.',
  ),`${origin}/actualites/offres-demploi/bil-ta-garbi`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Offre d’emploi',
    'La commune de Guiche recrute un agent d’accueil. Date limite : 15/02/2027.',
  ),`${origin}/actualites/offre-guiche`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Offre d’emploi',
    'La commune de Briscous recrute un agent. <a href="https://www.emploi-territorial.fr/offre/test">Voir</a>',
  ),`${origin}/actualites/offre-partagee`,now),null);
  assert.equal(parseBriscousNotice(notice(
    'Offre d’emploi',
    'La commune de Briscous recrute un agent.',
    {classes:'archive category-offres-demploi'},
  ),`${origin}/actualites/offre-categorie`,now),null);
});

test('Briscous scraper follows category and official searches and validates PDFs',async()=>{
  const requested:string[]=[];
  const censusUrl=`${origin}/actualites/offres-demploi/recensement-de-la-population`;
  const futureUrl=`${origin}/actualites/offre-accueil-2027`;
  const pdfUrl=`${origin}/wp-content/uploads/2027/01/offre-accueil.pdf`;
  const categoryPage2=`${origin}/categorie/actualites/offres-demploi/page/2`;
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===BRISCOUS_CATEGORY)return category([censusUrl],categoryPage2);
      if(url===categoryPage2)return category([futureUrl]);
      if(url===`${origin}/search/emploi`)return results('emploi',[['La Commune de Briscous recrute :',futureUrl]],`${origin}/search/emploi/page/2`);
      if(url===`${origin}/search/emploi/page/2`)return results('emploi',[['RECENSEMENT… Recrutement',censusUrl]]);
      if(url.startsWith(`${origin}/search/`))return results(url.match(/\/search\/([^/]+)/)?.[1]??'emploi',[]);
      if(url===futureUrl)return notice('Offre d’emploi – agent d’accueil','La mairie de Briscous recrute un agent d’accueil. Date limite de candidature : 15 février 2027.',{links:`<a href="/wp-content/uploads/2027/01/offre-accueil.pdf">Offre PDF</a>`});
      if(url===censusUrl)return notice('RECENSEMENT… Recrutement','La commune de Briscous recherche 5 agents recenseurs.');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeBriscous(client as never,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  const open=calls.find(call=>call.sourceUrl===futureUrl);
  assert.ok(open);
  assert.equal(open.deadline,'2027-02-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,pdfUrl);
  assert.match(open.documents[1].sha256??'',/^[a-f0-9]{64}$/);
  const historical=calls.find(call=>call.sourceUrl===censusUrl);
  assert.equal(historical?.status,'Pendiente de confirmar');
  assert.ok(requested.includes(BRISCOUS_CATEGORY));
  assert.ok(requested.includes(categoryPage2));
  assert.ok(requested.includes(`${origin}/search/emploi/page/2`));
  assert.ok(BRISCOUS_SEARCH_TERMS.every(term=>requested.includes(`${origin}/search/${term}`)));
});

test('Briscous is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('briscous'));
  assert.equal(sources.find(source=>source.id==='briscous')?.url,BRISCOUS_CATEGORY);
  assert.equal(allowedUrl(BRISCOUS_CATEGORY).hostname,'www.briscous.fr');
  assert.equal(allowedUrl(BRISCOUS_SEARCH).hostname,'www.briscous.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{
      outcome?:string;
      reviewedAt?:string;
      url?:string;
      categoryUrl?:string;
      searchUrl?:string;
      historicalMunicipalRecruitmentUrl?:string;
      historicalCensusNoticeUrl?:string;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-briscous');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('briscous'));
  assert.ok(entry.sourceIds.includes('emploi-territorial'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-listing-connected-historical-briscous-calls');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28');
  assert.equal(entry.employmentPageReview?.url,BRISCOUS_CATEGORY);
  assert.equal(entry.employmentPageReview?.categoryUrl,BRISCOUS_CATEGORY);
  assert.equal(entry.employmentPageReview?.searchUrl,BRISCOUS_SEARCH);
  assert.equal(entry.employmentPageReview?.historicalMunicipalRecruitmentUrl,`${origin}/actualites/la-commune-de-briscous-recrute`);
  assert.equal(entry.employmentPageReview?.historicalCensusNoticeUrl,`${origin}/actualites/offres-demploi/recensement-de-la-population`);
});
