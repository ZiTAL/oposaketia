import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSaintPierreListing,parseSaintPierreNotice,scrapeSaintPierreDirube,SAINT_PIERRE_LISTING} from '../scripts/scrapers/saint-pierre-dirube';

const origin='https://www.saintpierredirube.fr';
const municipal=`${origin}/fr/offre-demploi-animateur-periscolaire/`;
const ccas=`${origin}/fr/offre-demploi-agent-ccas/`;
const listing=(links:string[],next='')=>`<main><h1>Offres d’emploi</h1>${links.map(url=>`<article class="category-offres-demploi"><h1><a href="${url}">Offre d’emploi</a></h1></article>`).join('')}${next?`<a class="next page-numbers" href="${next}">Suivant</a>`:''}</main>`;
const notice=(body:string)=>`<main><article><h1>Offre d’emploi : animateur périscolaire</h1><div class="entry-content">${body}</div></article></main>`;
test('category discovers future municipal posts across pages and excludes CCAS',async()=>{
 const next=`${origin}/fr/category/offres-demploi/page/2/`;
 const requests:string[]=[];
 const client={text:async(url:string)=>{requests.push(url);if(url===SAINT_PIERRE_LISTING)return listing([ccas],next);if(url===next)return listing([municipal]);if(url===ccas)return notice('Le CCAS de Saint-Pierre d’Irube recherche un agent.');if(url===municipal)return notice('La Commune de Saint-Pierre d’Irube recherche un animateur. Candidatures à adresser à la mairie.');throw Error(url);}};
 const calls=await scrapeSaintPierreDirube(client as never,'2026-12-21T00:00:00Z');
 assert.equal(calls.length,1);assert.equal(calls[0].sourceUrl,municipal);assert.deepEqual(requests.slice(0,2),[SAINT_PIERRE_LISTING,next]);
 assert.equal(calls[0].deadline,null);assert.equal(calls[0].documents[0].url,municipal);
});
test('listing rejects structural change and unsafe pagination',()=>{
 assert.throws(()=>parseSaintPierreListing('<main><h1>Actualités</h1></main>'));
 assert.throws(()=>parseSaintPierreListing(listing([], 'https://other.example/page/2/')));
 assert.equal(parseSaintPierreNotice(notice('Le CCAS de Saint-Pierre d’Irube recherche un agent.'),ccas,'2026-12-21T00:00:00Z'),null);
});
