import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCANGUES_LISTING,parseArcanguesPosts,scrapeArcangues} from '../scripts/scrapers/arcangues';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T00:00:00Z';
const post=(id:number,title:string,content:string,date='2026-12-20T10:00:00',link=`https://www.arcangues.fr/offre-${id}/`)=>({
  id,
  date,
  link,
  title:{rendered:title},
  content:{rendered:content,protected:false},
});
const apiUrl=(page:number)=>`https://www.arcangues.fr/wp-json/wp/v2/posts?categories=50&per_page=100&page=${page}&orderby=date&order=desc&_fields=id%2Cdate%2Clink%2Ctitle%2Ccontent`;

test('Arcangues feed parses only municipal recruitment notices with explicit deadlines',()=>{
  const posts=[
    post(101,'Offre d’emploi : agents recenseurs',`<p>La commune d’Arcangues recrute des agents recenseurs.</p><p>Date limite de candidature : 15 janvier 2027.</p><a href="/wp-content/uploads/2026/12/fiche-agent-recenseur.pdf">Fiche de poste</a>`),
    post(102,'Recrutement d’un agent d’accueil',`<p>La mairie d’Arcangues recherche un agent d’accueil. Candidatures avant le 14/12/2026.</p>`),
    post(103,'Poste à pourvoir – service technique',`<p>La commune d’Arcangues recrute un agent technique.</p>`),
    post(104,'Réunion d’information',`<p>La commune d’Arcangues organise une réunion.</p>`),
    post(105,'Offre d’emploi – Communauté d’Agglomération Pays Basque',`<p>La Communauté d’Agglomération Pays Basque recrute un agent pour la commune d’Arcangues. Date limite : 20 janvier 2027.</p>`),
    post(106,'Offre d’emploi',`<p>La commune d’Arcangues recrute un agent. <a href="https://www.emploi-territorial.fr/offre/abc">Voir l’offre</a></p>`),
    post(107,'Offre de stage',`<p>La mairie d’Arcangues recherche un stagiaire. Date limite de candidature : 31 février 2027.</p>`),
  ];
  const calls=parseArcanguesPosts(posts,now);
  assert.equal(calls.length,4);
  assert.deepEqual(calls.map(call=>call.title),[
    'Offre d’emploi : agents recenseurs',
    'Recrutement d’un agent d’accueil',
    'Poste à pourvoir – service technique',
    'Offre de stage',
  ]);
  const [open,closed,noDeadline,invalidDate]=calls;
  assert.ok(open.id.startsWith('arcangues-'));
  assert.equal(open.sourceId,'arcangues');
  assert.equal(open.organization,'Commune d’Arcangues');
  assert.equal(open.location,'Arcangues');
  assert.equal(open.province,'Lapurdi');
  assert.equal(open.deadline,'2027-01-15');
  assert.equal(open.status,'Abierta');
  assert.equal(open.sourceUrl,'https://www.arcangues.fr/offre-101/');
  assert.equal(open.documents.length,2);
  assert.equal(open.documents[0].url,'https://www.arcangues.fr/offre-101/');
  assert.match(open.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(open.documents[1].url,'https://www.arcangues.fr/wp-content/uploads/2026/12/fiche-agent-recenseur.pdf');
  assert.equal(open.documents[1].sha256,null);
  assert.equal(closed.deadline,'2026-12-14');
  assert.equal(closed.status,'Cerrada');
  assert.equal(noDeadline.deadline,null);
  assert.equal(noDeadline.status,'Pendiente de confirmar');
  assert.equal(invalidDate.deadline,null);
  assert.equal(invalidDate.status,'Pendiente de confirmar');
  assert.throws(()=>parseArcanguesPosts([posts[0],posts[0]],now));
  assert.throws(()=>parseArcanguesPosts([post(108,'Offre d’emploi','<p>La commune d’Arcangues recrute.</p>','bad-date')],now));
});

test('Arcangues scraper pages through the official Actualités feed and verifies linked PDFs',async()=>{
  const futureUrl='https://www.arcangues.fr/offre-201/';
  const pdfUrl='https://www.arcangues.fr/wp-content/uploads/2026/12/offre-2027.pdf';
  const requested:string[]=[];
  const page1=[
    post(200,'Offre d’emploi – agent d’entretien',`<p>La commune d’Arcangues recrute un agent d’entretien.</p>`),
    ...Array.from({length:99},(_,index)=>post(index+1,`Information municipale ${index+1}`,`<p>La commune d’Arcangues informe.</p>`)),
  ];
  const page2=[post(201,'Offre d’emploi – service animation',`<p>La mairie d’Arcangues recherche un animateur.</p><p>Date limite de candidature : 15 février 2027.</p><a href="/wp-content/uploads/2026/12/offre-2027.pdf">Afficher l’offre</a>`,'2026-12-21T10:00:00',futureUrl)];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===apiUrl(1))return JSON.stringify(page1);
      if(url===apiUrl(2))return JSON.stringify(page2);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeArcangues(client as never,now,message=>warnings.push(message));
  assert.deepEqual(requested,[apiUrl(1),apiUrl(2)]);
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

test('Arcangues is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('arcangues'));
  assert.equal(sources.find(source=>source.id==='arcangues')?.url,ARCANGUES_LISTING);
  assert.equal(allowedUrl(ARCANGUES_LISTING).hostname,'www.arcangues.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{outcome?:string;reviewedAt?:string;officialPostsFeedUrl?:string;historicalNoticeUrl?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-arcangues');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('arcangues'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-news-feed-connected-no-current-arcangues-call');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28T19:15:06Z');
  assert.equal(entry.employmentPageReview?.officialPostsFeedUrl,ARCANGUES_LISTING);
  assert.equal(entry.employmentPageReview?.historicalNoticeUrl,'https://www.arcangues.fr/agents-recenseurs/');
});
