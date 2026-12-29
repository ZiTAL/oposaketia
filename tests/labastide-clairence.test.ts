import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LABASTIDE_LISTING,labastidePostsUrl,parseLabastidePosts,scrapeLabastide} from '../scripts/scrapers/labastide-clairence';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-29T00:00:00Z';
const post=(id:number,title:string,content:string,date='2026-12-20T10:00:00',link=`https://www.labastideclairence.com/offre-${id}/`)=>({
  id,
  date,
  link,
  title:{rendered:title},
  content:{rendered:content,protected:false},
});

test('La Bastide-Clairence Actus feed parses only municipal recruitment notices',()=>{
  const posts=[
    post(601,'Offre d’emploi – agent d’accueil',`<p>La mairie de La Bastide-Clairence recherche un agent d’accueil.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Fiche de poste</a>`),
    post(602,'Recrutement – Agents recenseurs',`<p>La mairie recherche des agents recenseurs.</p><p>Merci d’envoyer lettre de motivation et CV à M le Maire : Mairie de La Bastide Clairence – 40 place des Arceaux – 64240 La Bastide Clairence, par mail à mairie@labastideclairence.com</p><p>Date limite de candidature fixée au vendredi 30 octobre 2026..</p>`,'2026-09-16T10:19:36','https://www.labastideclairence.com/recrutement-agents-recenseurs/'),
    post(603,'La mairie recherche un agent technique',`<p>La mairie de La Bastide-Clairence recherche un agent technique.</p>`),
    post(604,'Stages de vannerie',`<p>La mairie de La Bastide-Clairence relaie des stages de vannerie.</p>`),
    post(605,'Offre d’emploi – Communauté d’Agglomération Pays Basque',`<p>La Communauté d’Agglomération Pays Basque recrute un agent pour la commune de La Bastide-Clairence. Date limite : 20 janvier 2027.</p>`),
    post(606,'Offre d’emploi',`<p>La mairie de La Bastide-Clairence recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir l’offre</a></p>`),
    post(607,'Le réseau TXIK TXAK recherche ses futures voix',`<p>Le Syndicat des Mobilités lance un appel à candidatures relayé par la commune de La Bastide-Clairence.</p>`),
    post(608,'Offre de stage',`<p>La mairie de La Bastide-Clairence recherche un stagiaire. Date limite de candidature : 31 février 2027.</p>`),
  ];
  const calls=parseLabastidePosts(posts,now);
  assert.deepEqual(calls.map(call=>call.title),[
    'Offre d’emploi – agent d’accueil',
    'Recrutement – Agents recenseurs',
    'La mairie recherche un agent technique',
    'Offre de stage',
  ]);
  const [open,closed,noDeadline,invalidDate]=calls;
  assert.ok(open.id.startsWith('labastide-clairence-'));
  assert.equal(open.sourceId,'labastide-clairence');
  assert.equal(open.organization,'Commune de La Bastide-Clairence');
  assert.equal(open.location,'La Bastide-Clairence');
  assert.equal(open.province,'Baja Navarra');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.sourceUrl,'https://www.labastideclairence.com/offre-601/');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,'https://www.labastideclairence.com/offre-601/');
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,'https://www.labastideclairence.com/wp-content/uploads/2026/12/offre-2027.pdf');
  assert.equal(open.documents[1].sha256,null);
  assert.equal(closed.deadline,'2026-10-30');
  assert.equal(closed.status,'Cerrada');
  assert.equal(noDeadline.deadline,null);
  assert.equal(noDeadline.status,'Pendiente de confirmar');
  assert.equal(invalidDate.deadline,null);
  assert.equal(invalidDate.status,'Pendiente de confirmar');
  assert.throws(()=>parseLabastidePosts([posts[0],posts[0]],now));
  assert.throws(()=>parseLabastidePosts([post(609,'Offre d’emploi','<p>La mairie de La Bastide-Clairence recherche un agent.</p>','bad-date')],now));
});

test('La Bastide-Clairence scraper pages through the official Actus feed and verifies linked PDFs',async()=>{
  const futureUrl='https://www.labastideclairence.com/offre-701/';
  const pdfUrl='https://www.labastideclairence.com/wp-content/uploads/2026/12/offre-2027.pdf';
  const requested:string[]=[];
  const page1=[
    post(700,'La mairie recherche un agent d’entretien',`<p>La mairie de La Bastide-Clairence recherche un agent d’entretien.</p>`),
    ...Array.from({length:99},(_,index)=>post(index+1,`Information municipale ${index+1}`,`<p>La commune de La Bastide-Clairence informe.</p>`)),
  ];
  const page2=[post(701,'Offre d’emploi – service animation',`<p>La mairie de La Bastide-Clairence recherche un animateur.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Afficher l’offre</a>`,'2026-12-21T10:00:00',futureUrl)];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===labastidePostsUrl(1))return JSON.stringify(page1);
      if(url===labastidePostsUrl(2))return JSON.stringify(page2);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeLabastide(client as never,now,message=>warnings.push(message));
  assert.deepEqual(requested,[labastidePostsUrl(1),labastidePostsUrl(2)]);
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

test('La Bastide-Clairence is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('labastide-clairence'));
  assert.equal(sources.find(source=>source.id==='labastide-clairence')?.url,LABASTIDE_LISTING);
  assert.equal(allowedUrl(LABASTIDE_LISTING).hostname,'www.labastideclairence.com');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    status:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;officialPostsFeedUrl?:string;historicalNoticeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-la-bastide-clairence');
  assert.ok(entry);
  assert.equal(entry.status,'pending');
  assert.ok(entry.sourceIds.includes('labastide-clairence'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-news-feed-connected-expired-la-bastide-clairence-notice');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-29T02:25:55Z');
  assert.equal(entry.employmentPageReview?.officialPostsFeedUrl,LABASTIDE_LISTING);
  assert.equal(entry.employmentPageReview?.historicalNoticeUrl,'https://www.labastideclairence.com/recrutement-agents-recenseurs/');
});
