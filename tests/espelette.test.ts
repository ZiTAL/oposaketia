import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ESPELETTE_NEWS,parseEspeletteArchive,parseEspeletteNotice,scrapeEspelette} from '../scripts/scrapers/espelette';
const noticeUrl='https://www.mairie-espelette.fr/fr/nouveau-recrutement/';
const archive=(title='COMMUNE D’ESPELETTE : RECRUTEMENT',next=true)=>`<h1 class="page-title">Actualités</h1><article><h1 class="entry-title"><a href="${noticeUrl}">${title}</a></h1></article>${next?'<a href="https://www.mairie-espelette.fr/fr/actualites/page/2/">← Older posts</a>':''}`;
const notice=(body:string)=>`<article><h1 class="entry-title">COMMUNE D’ESPELETTE : RECRUTEMENT</h1><div class="entry-content">${body}</div></article>`;
test('Espelette archive discovers recruitment and follows its official pagination',()=>{
 assert.deepEqual(parseEspeletteArchive(archive()),{urls:[noticeUrl],next:'https://www.mairie-espelette.fr/fr/actualites/page/2/'});
 assert.deepEqual(parseEspeletteArchive(archive('Marché public',false)),{urls:[],next:null});
});
test('Espelette requires municipal employer and avoids territorial duplicates',()=>{
 const now='2026-12-21T00:00:00Z';
 const call=parseEspeletteNotice(notice('La commune d’Espelette recrute un agent saisonnier.'),noticeUrl,now);
 assert.equal(call?.organization,'Commune d’Espelette');assert.equal(call?.documents[0].url,noticeUrl);
 assert.equal(parseEspeletteNotice(notice('Une association recrute.'),noticeUrl,now),null);
 assert.equal(parseEspeletteNotice(notice('La commune d’Espelette recrute. <a href="https://www.emploi-territorial.fr/offre/test">Voir</a>'),noticeUrl,now),null);
});
test('Espelette scraper starts at the archive and discovers a future notice',async()=>{
 const urls:string[]=[];const client={text:async (url:string)=>{urls.push(url);return url===ESPELETTE_NEWS?archive('RECRUTEMENT',false):notice('La commune d’Espelette recrute un agent saisonnier.');}};
 const calls=await scrapeEspelette(client as never,'2026-12-21T00:00:00Z');
 assert.equal(calls.length,1);assert.deepEqual(urls,[ESPELETTE_NEWS,noticeUrl]);
});
