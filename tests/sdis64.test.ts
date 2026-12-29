import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SDIS_LISTING,parseSdisDetail,parseSdisListingPage,scrapeSdis64,sdisDeadline,sdisListingUrl,sdisWorkplaceTown} from '../scripts/scrapers/sdis64';
import {allowedUrl,hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-30T00:00:00.000Z';
const listing=(id:number,title:string,slug:string,date='2026-12-08T10:43:16')=>({id,date,modified:date,link:`https://www.sdis64.fr/${slug}/`,title:{rendered:title}});
const detail=(title:string,body:string,profile='Profil : expérience administrative.',attachment='')=>`<html><body><main><div class="bloc-titre-page"><h1 class="entry-title">${title}</h1></div><div class="champ-offre description"><span class="label-champ">Description du poste :</span><br/><span class="valeur-champ">${body}${attachment}</span></div><div class="champ-offre"><span class="label-champ">Profil recherché :</span><br/><span class="valeur-champ">${profile}</span></div></main></body></html>`;
const offer={id:36797,date:'2026-12-08T10:43:16',modified:null,title:'AGENT ADMINISTRATIF',url:'https://www.sdis64.fr/agent-administratif/'};

test('SDIS 64 listing parses the official WordPress category API and rejects malformed posts',()=>{
  const posts=parseSdisListingPage([listing(36797,'AGENT ADMINISTRATIF','agent-administratif'),listing(36783,'OFFICIER EXPERT','officier-expert-2')]);
  assert.deepEqual(posts.map(post=>post.id),[36797,36783]);
  assert.equal(posts[0].url,offer.url);
  assert.deepEqual(parseSdisListingPage([]),[]);
  assert.equal(sdisListingUrl(2),'https://www.sdis64.fr/wp-json/wp/v2/posts?categories=22&per_page=100&page=2&orderby=date&order=desc&_fields=id%2Cdate%2Cmodified%2Clink%2Ctitle');
  assert.throws(()=>parseSdisListingPage([listing(1,'A','a'),listing(1,'B','b')]),/repeats a post/);
  assert.throws(()=>parseSdisListingPage([listing(1,'A','a'),listing(2,'B','a')]),/repeats an offer URL/);
  assert.throws(()=>parseSdisListingPage([{...listing(1,'A','a'),link:'https://example.org/a/'}]),/Unexpected SDIS 64 URL/);
  assert.throws(()=>parseSdisListingPage([{...listing(1,'A','a'),date:'bad'}]),/publication date/);
  assert.throws(()=>parseSdisListingPage([{...listing(1,'A','a'),title:{rendered:' '}}]),/title missing/);
});

test('SDIS 64 detail keeps only a single explicit Iparralde workplace and explicit deadline',()=>{
  const url='https://www.sdis64.fr/wp-content/uploads/2026/12/fiche-poste.pdf';
  const html=detail('AGENT ADMINISTRATIF','<p>1 poste est à pourvoir au sein du CIS Bayonne.</p><p>La date limite de dépôt des candidatures (CV et lettre de motivation) est fixée au 11 janvier 2027.</p>', 'Profil : expérience administrative.',`<a href="/wp-content/uploads/2026/12/fiche-poste.pdf">Fiche de poste</a>`);
  const call=parseSdisDetail(html,offer,now);
  assert.ok(call);
  assert.equal(call.sourceId,'sdis64');assert.equal(call.organization,'SDIS 64');
  assert.equal(call.location,'Bayonne');assert.equal(call.province,'Lapurdi');
  assert.equal(call.deadline,'2027-01-11');assert.equal(call.status,'Abierta');
  assert.equal(call.sourceUrl,offer.url);
  assert.equal(call.documents.length,2);
  assert.equal(call.documents[0].url,offer.url);
  assert.match(call.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(call.documents[1].url,url);
  assert.equal(call.documents[1].sha256,null);
  assert.equal(call.places,null);
  assert.match(call.description,/CIS Bayonne/);
  assert.equal(call.educationText,'Profil : expérience administrative.');
  assert.equal(parseSdisDetail(detail('AGENT ADMINISTRATIF','Le poste est basé au CIS Bayonne. Date limite : 11 janvier 2027.'),offer,'2027-01-12T00:00:00.000Z')?.status,'Cerrada');
  assert.equal(parseSdisDetail(detail('AGENT ADMINISTRATIF','Le poste est basé au CIS Bayonne ou Pau.'),offer,now),null);
  assert.equal(parseSdisDetail(detail('AGENT ADMINISTRATIF','Le poste est basé au CIS Pau.'),offer,now),null);
  assert.equal(parseSdisDetail(detail('AGENT ADMINISTRATIF','Poste à pourvoir au sein du service formation.'),offer,now),null);
  assert.equal(parseSdisDetail(detail('AGENT ADMINISTRATIF','Le poste est basé au CIS Saint-Jean-de-Luz.'),offer,now)?.location,'Saint-Jean-de-Luz');
  assert.throws(()=>parseSdisDetail(detail('AUTRE TITRE','Le poste est basé au CIS Bayonne.'),offer,now),/title mismatch/);
  assert.throws(()=>parseSdisDetail('<html></html>',offer,now),/structure/);
  assert.equal(sdisWorkplaceTown('Le poste est basé au CIS Bayonne.'),'Bayonne');
  assert.equal(sdisWorkplaceTown('Le poste est basé au CIS Bayonne ou Pau.'),null);
  assert.equal(sdisWorkplaceTown('Le poste est basé au CIS Pau.'),null);
  assert.equal(sdisDeadline('La date limite de dépôt est fixée au 11 janvier 2027.'),'2027-01-11');
  assert.equal(sdisDeadline('Candidatures au plus tard le lundi 05 octobre 2026.'),'2026-10-05');
  assert.equal(sdisDeadline('Date limite : 11 janvier 2027 ou 12 janvier 2027.'),null);
});

test('SDIS 64 scraper pages the official listing and verifies only in-scope detail pages',async()=>{
  const requested:string[]=[];
  const pdfUrl='https://www.sdis64.fr/wp-content/uploads/2026/12/fiche-poste.pdf';
  const bayonne=listing(2,'AGENT ADMINISTRATIF','agent-administratif');
  const pau=listing(1,'OFFICIER EXPERT','officier-expert');
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===sdisListingUrl(1))return JSON.stringify([bayonne,pau]);
      if(url===bayonne.link)return detail('AGENT ADMINISTRATIF','Le poste est basé au CIS Bayonne. Date limite : 15 février 2027.',undefined,`<a href="/wp-content/uploads/2026/12/fiche-poste.pdf">Fiche de poste</a>`);
      if(url===pau.link)return detail('OFFICIER EXPERT','Le poste est basé au CIS Pau.');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeSdis64(client,now,message=>warnings.push(message));
  assert.deepEqual(warnings,[]);
  assert.deepEqual(requested,[sdisListingUrl(1),bayonne.link,pau.link]);
  assert.equal(calls.length,1);
  assert.equal(calls[0].location,'Bayonne');
  assert.equal(calls[0].deadline,'2027-02-15');
  assert.equal(calls[0].documents.length,2);
  assert.equal(calls[0].documents[1].url,pdfUrl);
  assert.equal(calls[0].documents[1].sha256,hash(Buffer.from('%PDF-1.4 test')));
  assert.equal(calls[0].documents[1].checkedAt,now);
  const emptyRequests:string[]=[];
  assert.deepEqual(await scrapeSdis64({text:async(url:string)=>{emptyRequests.push(url);return '[]';},get:async()=>{assert.fail('no document expected');}},now,()=>{}),[]);
  assert.deepEqual(emptyRequests,[sdisListingUrl(1)]);
});

test('SDIS 64 is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('sdis64'));
  assert.equal(sources.find(source=>source.id==='sdis64')?.url,SDIS_LISTING);
  assert.equal(allowedUrl(SDIS_LISTING).hostname,'www.sdis64.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/institutions.json','utf8')) as Array<{
    id:string;
    status:string;
    sourceIds?:string[];
    employmentFollowup?:Record<string,unknown>;
  }>;
  const entry=entries.find(item=>item.id==='institution-sdis');
  assert.ok(entry);
  assert.equal(entry.status,'connected-partial');
  assert.ok(entry.sourceIds?.includes('sdis64'));
  const review=entry.employmentFollowup;
  assert.ok(review);
  assert.equal(review.listingUrl,SDIS_LISTING);
  assert.equal(review.listingResults,8);
  assert.equal((review.scraper as Record<string,unknown>)?.id,'sdis64');
  assert.equal((review.scraper as Record<string,unknown>)?.registration,'scripts/recurring-sources.ts');
  assert.equal((review.scraper as Record<string,unknown>)?.tests,'tests/sdis64.test.ts');
});
