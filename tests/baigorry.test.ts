import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BAIGORRY_BASQUE_SEARCH, BAIGORRY_SEARCH, BAIGORRY_SEARCHES, parseBaigorryNotice, parseBaigorrySearch, scrapeBaigorry} from '../scripts/scrapers/baigorry';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T00:00:00Z';
const FR='https://www.baigorry.fr';
const EU='https://www.baigorrikoherria.eus';
const search=(links:Array<[string,string]>,options:{origin?:string;term?:string;page?:number;heading?:string;count?:string}={})=>{
  const origin=options.origin??FR,term=options.term??'emploi',page=options.page??1;
  const heading=options.heading??(origin===EU?'Bilatu':'Recherche');
  const count=options.count??(origin===EU?'1 emaitzak':'1 résultat');
  return `<main><h1>${heading}</h1><p>${count}</p>${links.map(([title,path])=>`<article><h2><a href="${origin}${path}">${title}</a></h2></article>`).join('')}<nav aria-label="Pagination"><a href="${origin}/recherche/${term}">1</a><a href="${origin}/recherche/${term}/page_${page}">${page}</a></nav></main>`;
};
const notice=(title:string,body:string,options:{description?:string;type?:string;extra?:string}={})=>`<script>type = "${options.type??'article'}";</script><main><h1>${title}</h1><div id="description">${options.description??''}</div><article><div id="texte">${body}</div></article>${options.extra??''}</main>`;

test('Baigorri bilingual search discovers recruitment notices and pagination',()=>{
  assert.deepEqual(parseBaigorrySearch(search([['Offre d’emploi – agent d’entretien','/offre-emploi'],['Concert','/concert']],{term:'emploi',page:2}),FR,'emploi',1),{
    urls:[`${FR}/offre-emploi`],
    pages:2,
  });
  assert.deepEqual(parseBaigorrySearch(search([['Animazio postuarentzat hautagaitza deialdia','/animazio-postuarentzat-hautagaitza-deialdia'],['Berria','/berria']],{origin:EU,term:'hautagaitza',heading:'Bilatu',count:'3 emaitzaks'}),EU,'hautagaitza',1),{
    urls:[`${EU}/animazio-postuarentzat-hautagaitza-deialdia`],
    pages:1,
  });
  assert.throws(()=>parseBaigorrySearch(search([['Offre d’emploi','/offre-emploi']],{heading:'Bilatu'}),FR,'emploi',1));
  assert.throws(()=>parseBaigorrySearch(search([['Offre d’emploi','/offre-emploi']],{term:'emploi',page:51}),FR,'emploi',1));
  assert.throws(()=>parseBaigorrySearch('<main><h1>Recherche</h1></main>',FR,'emploi',1));
});

test('Baigorri notices verify municipal recruiter, explicit deadlines and official PDFs',()=>{
  const open=parseBaigorryNotice(notice(
    'Offre d’emploi – agent d’entretien',
    '<p>La mairie de Saint-Étienne-de-Baïgorry recrute un agent d’entretien.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/media/baigorry/offre-2027.pdf">Afficher l’offre</a>',
    {extra:'<input id="aaaa-mm-jj-fin" value="2027-02-01">'},
  ),`${FR}/offre-emploi-2027`,now);
  assert.ok(open);
  assert.equal(open.id.startsWith('baigorry-'),true);
  assert.equal(open.title,'Offre d’emploi – agent d’entretien');
  assert.equal(open.organization,'Commune de Saint-Étienne-de-Baïgorry');
  assert.equal(open.location,'Saint-Étienne-de-Baïgorry');
  assert.equal(open.province,'Baja Navarra');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,`${FR}/offre-emploi-2027`);
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,`${FR}/media/baigorry/offre-2027.pdf`);
  assert.equal(open.documents[1].sha256,null);

  const historical=parseBaigorryNotice(notice(
    'Appel à candidature pour le poste d’animation',
    '<p>La commune de Baigorri cherche un animateur de projets à partir du 1er septembre, pour un remplacement d’un an au minimum, à temps plein.</p>',
    {extra:'<input id="aaaa-mm-jj-fin" value="2025-01-03">'},
  ),`${FR}/appel-a-candidature-pour-le-poste-d-animation`,now);
  assert.ok(historical);
  assert.equal(historical.deadline,null);
  assert.equal(historical.status,'Cerrada');
  assert.equal(historical.documents.length,1);

  const basque=parseBaigorryNotice(notice(
    'Animazio postuarentzat hautagaitza deialdia',
    '<p>Baigorriko Herriko Etxeak proiektu-animatzaile bat xekatzen du.</p><p>Eskaerak bidali 2027ko martxoaren 10a arte.</p>',
  ),`${EU}/animazio-postuarentzat-hautagaitza-deialdia`,now);
  assert.ok(basque);
  assert.equal(basque.deadline,'2027-03-10');
  assert.equal(basque.status,'Abierta');

  const closed=parseBaigorryNotice(notice(
    'Recrutement d’un agent d’accueil',
    '<p>La commune de Baïgorry recherche un agent d’accueil.</p><p>Candidatures avant le 14/12/2026.</p>',
  ),`${FR}/recrutement-accueil`,now);
  assert.equal(closed?.deadline,'2026-12-14');
  assert.equal(closed?.status,'Cerrada');

  assert.equal(parseBaigorryNotice(notice(
    'Offre d\'Emploi',
    '',
    {description:'La CAPB recrute un Ouvrier Polyvalent Bâtiment (H/F)'},
  ),`${FR}/offre-d-emploi`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'CIAS Garazi-Baigorri recrute',
    '',
    {description:"LE CIAS GARAZI BAIGORRI RECHERCHE 2 POSTES D'AIDE A DOMICILE SUR LE SECTEUR DE BAIGORRI ET ALENTOURS"},
  ),`${FR}/cias-garazi-baigorri-recrute`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'Offre d’emploi',
    '<p>La mairie de Baigorri recrute un agent.</p>',
    {type:'page'},
  ),`${FR}/offres-d-emploi`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'Offre d’emploi',
    '<p>La commune de Baigorri recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir</a></p>',
  ),`${FR}/offre-partagee`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'RECHERCHE UN SECRÉTAIRE GÉNÉRAL (F/H)',
    'https://www.cdg-64.fr/acces-a-lemploi-territorial/bourse-de-lemploi/postuler-a-un-recrutement-suivi-par-le-cdg-64/',
  ),`${FR}/recherche-un-secretaire-general-f-h`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'Offre d’emploi',
    '<p>La commune de Guiche recrute un agent.</p>',
  ),`${FR}/offre-guiche`,now),null);
  assert.equal(parseBaigorryNotice(notice(
    'Concert',
    '<p>La commune de Baigorri organise un concert.</p>',
  ),`${FR}/concert`,now),null);
});

test('Baigorri scraper pages both official searches and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${FR}/offre-emploi-2027`;
  const pdfUrl=`${FR}/media/baigorry/offre-2027.pdf`;
  const empty=(origin:string,term:string)=>search([],{origin,term});
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===`${FR}/recherche/emploi`)return search([['Offre d’emploi – agent d’entretien','/offre-emploi-2027']],{origin:FR,term:'emploi',page:2,count:'1 résultat'});
      if(url===`${FR}/recherche/emploi/page_2`)return empty(FR,'emploi');
      if(url.startsWith(`${FR}/recherche/`))return empty(FR,url.match(/\/recherche\/([^/]+)/)?.[1]??'emploi');
      if(url.startsWith(`${EU}/recherche/`))return empty(EU,url.match(/\/recherche\/([^/]+)/)?.[1]??'enplegu');
      if(url===futureUrl)return notice('Offre d’emploi – agent d’entretien','<p>La mairie de Saint-Étienne-de-Baïgorry recrute un agent d’entretien.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/media/baigorry/offre-2027.pdf">Offre PDF</a>');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeBaigorry(client as never,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,1);
  const open=calls[0];
  assert.equal(open.sourceUrl,futureUrl);
  assert.equal(open.deadline,'2027-02-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,pdfUrl);
  assert.match(open.documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(open.sourceHash??'',/^[a-f0-9]{64}$/);
  assert.ok(requested.includes(`${FR}/recherche/emploi/page_2`));
  assert.ok(requested.includes(`${EU}/recherche/enplegu`));
  assert.deepEqual(BAIGORRY_SEARCHES.map(site=>site.origin),[FR,EU]);
});

test('Baigorri is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('baigorry'));
  assert.equal(sources.find(source=>source.id==='baigorry')?.url,BAIGORRY_SEARCH);
  assert.equal(allowedUrl(BAIGORRY_SEARCH).hostname,'www.baigorry.fr');
  assert.equal(allowedUrl(BAIGORRY_BASQUE_SEARCH).hostname,'www.baigorrikoherria.eus');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;searchUrl?:string;basqueSearchUrl?:string;historicalNoticeUrl?:string;basqueHistoricalNoticeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-saint-etienne-de-baigorry');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('baigorry'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-search-connected-historical-baigorry-call');
  assert.equal(entry.employmentPageReview?.searchUrl,BAIGORRY_SEARCH);
  assert.equal(entry.employmentPageReview?.basqueSearchUrl,BAIGORRY_BASQUE_SEARCH);
  assert.equal(entry.employmentPageReview?.historicalNoticeUrl,`${FR}/appel-a-candidature-pour-le-poste-d-animation`);
  assert.equal(entry.employmentPageReview?.basqueHistoricalNoticeUrl,`${EU}/animazio-postuarentzat-hautagaitza-deialdia`);
});
