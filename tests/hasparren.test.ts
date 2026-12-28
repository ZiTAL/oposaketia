import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HASPARREN_BASQUE_POSTS,HASPARREN_POSTS,hasparrenPostsUrl,parseHasparrenPosts,scrapeHasparren} from '../scripts/scrapers/hasparren';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const post=(id:number,title:string,content:string,date='2026-12-20T10:00:00',link=`https://hasparren.fr/offre-${id}/`)=>({
  id,
  date,
  link,
  title:{rendered:title},
  content:{rendered:content,protected:false},
});
const apiUrl=(page:number,lang:string|null=null)=>hasparrenPostsUrl(page,lang);
const frUrl=(page:number)=>`https://hasparren.fr/wp-json/wp/v2/posts?per_page=100&page=${page}&orderby=date&order=desc&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent`;
const euUrl=(page:number)=>`https://hasparren.fr/wp-json/wp/v2/posts?lang=eu&per_page=100&page=${page}&orderby=date&order=desc&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent`;

test('Hasparren feed parses only municipal recruitment notices in French and Basque',()=>{
  assert.equal(frUrl(1),apiUrl(1));
  assert.equal(euUrl(1),apiUrl(1,'eu'));
  const posts=[
    post(301,'Recensement 2027 : Hasparren recrute 15 agents recenseurs',`<p>Dans le cadre du recensement, la Ville de Hasparren recrute 15 agents recenseurs.</p><p>Date limite de candidature : vendredi 11 décembre 2026.</p><a href="https://candidat.francetravail.fr/offres/recherche/detail/215WNYW">France Travail</a>`, '2026-11-16T12:00:00'),
    post(302,'Offre d’emploi – agent d’entretien',`<p>La commune d’Hasparren recrute un agent d’entretien.</p><p>Date limite de candidature : vendredi 15 janvier 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Fiche de poste</a>`),
    post(303,'Lan eskaintza: zaintzailea',`<p>Hasparrenko Herriko Etxeak langile bat bilatzen du.</p><p>Eskaerak aurkezteko epea: 2027ko martxoaren 10a arte.</p>`),
    post(304,'Recrutement d’un agent d’accueil',`<p>La mairie d’Hasparren recherche un agent d’accueil. Candidatures avant le 14/12/2026.</p>`),
    post(305,'Offre de stage',`<p>La commune de Hasparren recherche un stagiaire. Date limite de candidature : 31 février 2027.</p>`),
    post(306,'Offre d’emploi – Communauté d’Agglomération Pays Basque',`<p>La Communauté d’Agglomération Pays Basque recrute un agent pour la commune de Hasparren. Date limite : 20 janvier 2027.</p>`),
    post(307,'Offre d’emploi',`<p>La commune d’Hasparren recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir l’offre</a></p>`),
    post(308,'Réunion d’information',`<p>La commune de Hasparren organise une réunion.</p>`),
    post(309,'Local commercial : appel à candidatures',`<p>La Ville de Hasparren recherche prioritairement des projets pour un local commercial. Les dossiers de candidature sont à déposer avant le 16 septembre 2026.</p>`),
  ];
  const calls=parseHasparrenPosts(posts,now);
  assert.deepEqual(calls.map(call=>call.title),[
    'Recensement 2027 : Hasparren recrute 15 agents recenseurs',
    'Offre d’emploi – agent d’entretien',
    'Lan eskaintza: zaintzailea',
    'Recrutement d’un agent d’accueil',
    'Offre de stage',
  ]);
  const [closed,open,basque,numeric,invalidDate]=calls;
  assert.ok(closed.id.startsWith('hasparren-'));
  assert.equal(closed.sourceId,'hasparren');
  assert.equal(closed.organization,'Commune de Hasparren');
  assert.equal(closed.location,'Hasparren');
  assert.equal(closed.province,'Lapurdi');
  assert.equal(closed.deadline,'2026-12-11');
  assert.equal(closed.status,'Cerrada');
  assert.equal(closed.sourceUrl,'https://hasparren.fr/offre-301/');
  assert.equal(closed.documents.length,1);
  assert.equal(closed.documents[0].url,'https://hasparren.fr/offre-301/');
  assert.match(closed.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[1].url,'https://hasparren.fr/wp-content/uploads/2026/12/offre-2027.pdf');
  assert.equal(open.documents[1].sha256,null);
  assert.equal(basque.deadline,'2027-03-10');
  assert.equal(basque.status,'Abierta');
  assert.equal(basque.organization,'Commune de Hasparren');
  assert.equal(numeric.deadline,'2026-12-14');
  assert.equal(numeric.status,'Cerrada');
  assert.equal(invalidDate.deadline,null);
  assert.equal(invalidDate.status,'Pendiente de confirmar');
  assert.throws(()=>parseHasparrenPosts([posts[0],posts[0]],now));
  assert.throws(()=>parseHasparrenPosts([post(310,'Offre d’emploi','<p>La commune d’Hasparren recrute.</p>','bad-date')],now));
});

test('Hasparren scraper pages French and Basque feeds and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl='https://hasparren.fr/offre-401/';
  const basqueUrl='https://hasparren.fr/eu/offre-402/';
  const pdfUrl='https://hasparren.fr/wp-content/uploads/2026/12/offre-2027.pdf';
  const page1=[
    post(400,'Offre d’emploi – agent d’entretien',`<p>La commune d’Hasparren recrute un agent d’entretien.</p>`),
    ...Array.from({length:99},(_,index)=>post(index+1,`Information municipale ${index+1}`,`<p>La commune de Hasparren informe.</p>`)),
  ];
  const page2=[post(401,'Offre d’emploi – service animation',`<p>La mairie d’Hasparren recherche un animateur.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Afficher l’offre</a>`,'2026-12-21T10:00:00',futureUrl)];
  const basque=[post(402,'Lan eskaintza',`<p>Herriko Etxeak langile bat bilatzen du.</p><p>Eskaerak aurkezteko epea: 2027ko martxoaren 10a arte.</p>`,'2026-12-22T10:00:00',basqueUrl)];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===frUrl(1))return JSON.stringify(page1);
      if(url===frUrl(2))return JSON.stringify(page2);
      if(url===euUrl(1))return JSON.stringify(basque);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeHasparren(client as never,now,message=>warnings.push(message));
  assert.deepEqual(requested,[frUrl(1),frUrl(2),euUrl(1)]);
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,3);
  const paged=calls.find(call=>call.sourceUrl===futureUrl);
  assert.ok(paged);
  assert.equal(paged.deadline,'2027-02-15');
  assert.equal(paged.status,'Abierta');
  assert.equal(paged.documents.length,2);
  assert.equal(paged.documents[1].url,pdfUrl);
  assert.match(paged.documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(paged.sourceHash??'',/^[a-f0-9]{64}$/);
  const basqueCall=calls.find(call=>call.sourceUrl===basqueUrl);
  assert.equal(basqueCall?.deadline,'2027-03-10');
});

test('Hasparren is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('hasparren'));
  assert.equal(sources.find(source=>source.id==='hasparren')?.url,HASPARREN_POSTS);
  assert.equal(allowedUrl(HASPARREN_POSTS).hostname,'hasparren.fr');
  assert.equal(allowedUrl(HASPARREN_BASQUE_POSTS).hostname,'hasparren.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;officialPostsFeedUrl?:string;basqueOfficialPostsFeedUrl?:string;officialEmployerSearchUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-hasparren');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('hasparren'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-news-feed-connected-expired-hasparren-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28T19:34:19Z');
  assert.equal(entry.employmentPageReview?.officialPostsFeedUrl,HASPARREN_POSTS);
  assert.equal(entry.employmentPageReview?.basqueOfficialPostsFeedUrl,HASPARREN_BASQUE_POSTS);
  assert.equal(entry.employmentPageReview?.officialEmployerSearchUrl,'https://www.emploi-territorial.fr/emploi-mobilite/?search-col=39166');
});
