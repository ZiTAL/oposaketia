import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AHETZE_POSTS,ahetzePostsUrl,parseAhetzePosts,scrapeAhetze} from '../scripts/scrapers/ahetze';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const post=(id:number,title:string,content:string,date='2026-12-20T10:00:00',link=`https://www.ahetze.fr/offre-${id}/`)=>({
  id,
  date,
  link,
  title:{rendered:title},
  content:{rendered:content,protected:false},
});

test('Ahetze feed parses only municipal recruitment notices in French and Basque with explicit deadlines',()=>{
  const posts=[
    post(401,'Offre d’emploi – agent d’accueil',`<p>La mairie d’Ahetze recherche un agent d’accueil.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Fiche de poste</a>`),
    post(402,'Lan eskaintza: zaintzailea',`<p>Ahetzeko herriko etxeak langile bat bilatzen du.</p><p>Eskaerak aurkezteko epea: 2027ko martxoaren 10a arte.</p>`,'2026-12-21T10:00:00','https://www.ahetze.fr/eu/offre-402/'),
    post(403,'Recrutement d’un agent d’accueil',`<p>La commune d’Ahetze recrute un agent d’accueil. Candidatures avant le 14/12/2026.</p>`),
    post(404,'LA MAIRIE RECRUTE',`<p>La mairie d’Ahetze propose un emploi saisonnier à temps complet du 11 août au 30 septembre.</p><p>Vous pouvez envoyer vos CV jusqu’au jeudi 7 août.</p>`),
    post(405,'Offre d’emploi – Communauté d’Agglomération Pays Basque',`<p>La Communauté d’Agglomération Pays Basque recrute un agent pour la commune d’Ahetze. Date limite : 20 janvier 2027.</p>`),
    post(406,'Offre d’emploi',`<p>La mairie d’Ahetze recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir l’offre</a></p>`),
    post(407,'Réunion d’information',`<p>La commune d’Ahetze organise une réunion.</p>`),
    post(408,'LA MAIRIE RECRUTE',`<p>La mairie d’Ahetze recherche un agent. <a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.emploi-territorial.fr%2Foffre%2Fabc">Voir</a></p>`),
  ];
  const calls=parseAhetzePosts(posts,now);
  assert.deepEqual(calls.map(call=>call.title),[
    'Offre d’emploi – agent d’accueil',
    'Lan eskaintza: zaintzailea',
    'Recrutement d’un agent d’accueil',
    'LA MAIRIE RECRUTE',
  ]);
  const [open,basque,closed,noDeadline]=calls;
  assert.ok(open.id.startsWith('ahetze-'));
  assert.equal(open.sourceId,'ahetze');
  assert.equal(open.organization,'Commune d’Ahetze');
  assert.equal(open.location,'Ahetze');
  assert.equal(open.province,'Lapurdi');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.sourceUrl,'https://www.ahetze.fr/offre-401/');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,'https://www.ahetze.fr/offre-401/');
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,'https://www.ahetze.fr/wp-content/uploads/2026/12/offre-2027.pdf');
  assert.equal(open.documents[1].sha256,null);
  assert.equal(basque.deadline,'2027-03-10');
  assert.equal(basque.status,'Abierta');
  assert.equal(basque.sourceUrl,'https://www.ahetze.fr/eu/offre-402/');
  assert.equal(closed.deadline,'2026-12-14');
  assert.equal(closed.status,'Cerrada');
  assert.equal(noDeadline.deadline,null);
  assert.equal(noDeadline.status,'Pendiente de confirmar');
  assert.throws(()=>parseAhetzePosts([posts[0],posts[0]],now));
  assert.throws(()=>parseAhetzePosts([post(409,'Offre d’emploi','<p>La commune d’Ahetze recrute.</p>','bad-date')],now));
});

test('Ahetze scraper pages through the official WordPress feed and verifies linked PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl='https://www.ahetze.fr/offre-501/';
  const pdfUrl='https://www.ahetze.fr/wp-content/uploads/2026/12/offre-2027.pdf';
  const page1=[
    post(500,'Offre d’emploi – agent d’entretien',`<p>La commune d’Ahetze recrute un agent d’entretien.</p>`),
    ...Array.from({length:99},(_,index)=>post(index+1,`Information municipale ${index+1}`,`<p>La commune d’Ahetze informe.</p>`)),
  ];
  const page2=[post(501,'Offre d’emploi – service animation',`<p>La mairie d’Ahetze recherche un animateur.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Afficher l’offre</a>`,'2026-12-21T10:00:00',futureUrl)];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===ahetzePostsUrl(1))return JSON.stringify(page1);
      if(url===ahetzePostsUrl(2))return JSON.stringify(page2);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeAhetze(client as never,now,message=>warnings.push(message));
  assert.deepEqual(requested,[ahetzePostsUrl(1),ahetzePostsUrl(2)]);
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  const paged=calls.find(call=>call.sourceUrl===futureUrl);
  assert.ok(paged);
  assert.equal(paged.deadline,'2027-02-15');
  assert.equal(paged.status,'Abierta');
  assert.equal(paged.documents.length,2);
  assert.equal(paged.documents[1].url,pdfUrl);
  assert.match(paged.documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.match(paged.sourceHash??'',/^[a-f0-9]{64}$/);
});

test('Ahetze is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('ahetze'));
  assert.equal(sources.find(source=>source.id==='ahetze')?.url,AHETZE_POSTS);
  assert.equal(allowedUrl(AHETZE_POSTS).hostname,'www.ahetze.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    status:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;officialPostsFeedUrl?:string;basqueEmploymentPageUrl?:string;seasonalNoticeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-ahetze');
  assert.ok(entry);
  assert.equal(entry.status,'pending');
  assert.ok(entry.sourceIds.includes('ahetze'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-news-feed-connected-expired-ahetze-notices');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28T20:44:17Z');
  assert.equal(entry.employmentPageReview?.officialPostsFeedUrl,AHETZE_POSTS);
  assert.equal(entry.employmentPageReview?.basqueEmploymentPageUrl,'https://www.ahetze.fr/eu/herriko-bizia/lan-eskaintzak/');
  assert.equal(entry.employmentPageReview?.seasonalNoticeUrl,'https://www.ahetze.fr/la-mairie-recrute-4/');
});
