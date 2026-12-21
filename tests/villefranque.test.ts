import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseVillefranqueSearch,parseVillefranqueNotice,scrapeVillefranque} from '../scripts/scrapers/villefranque';
const origin='https://www.villefranque.fr';
const url=`${origin}/offre-d-emploi`;
const search=(links:[string,string][],pages=1,term='emploi')=>`<main><h1>Recherche</h1><p>4 résultats</p>${links.map(([title,path])=>`<article><h2><a href="${origin}/${path}">${title}</a></h2></article>`).join('')}<nav aria-label="Pagination"><a href="${origin}/recherche/${term}/page_${pages}">${pages}</a></nav></main>`;
const notice=(body:string,end='')=>`<main><h1>Offre d'emploi - Service Périscolaire</h1><div id="description">${body}</div><input id="aaaa-mm-jj-fin" value="${end}"></main>`;
test('Villefranque searches discover future municipal notices',async()=>{
 const requested:string[]=[];
 const client={text:async(u:string)=>{requested.push(u);if(u.endsWith('/recherche/emploi'))return search([['Offre d’emploi', 'offre-d-emploi'],['Concert','concert']],2);if(u.endsWith('/recherche/emploi/page_2'))return search([]);if(u.endsWith('/recherche/recrutement'))return search([['Recrutement', 'offre-d-emploi']],1,'recrutement');if(u===url)return notice('La mairie recherche un agent. Envoyez votre CV.');throw Error(u);}};
 const calls=await scrapeVillefranque(client as never,'2026-12-21T00:00:00Z');assert.equal(calls.length,1);assert.deepEqual(requested.slice(0,3),[`${origin}/recherche/emploi`,`${origin}/recherche/emploi/page_2`,`${origin}/recherche/recrutement`]);assert.equal(calls[0].status,'Pendiente de confirmar');
});
test('Villefranque uses only readable municipal recruitment and does not invent a deadline',()=>{
 const call=parseVillefranqueNotice(notice('La mairie recherche un agent. Envoyez votre CV.','2026-04-13'),url,'2026-12-21T00:00:00Z');
 assert.equal(call?.status,'Cerrada');assert.equal(call?.deadline,null);assert.equal(call?.documents[0].url,url);
 assert.equal(parseVillefranqueNotice(notice('<img src="poster.png">'),url,'2026-12-21T00:00:00Z'),null);
 assert.throws(()=>parseVillefranqueSearch('<main><h1>Recherche</h1></main>','emploi',1));
});
