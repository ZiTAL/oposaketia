import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseGuetharySearch,parseGuetharyNotice,scrapeGuethary} from '../scripts/scrapers/guethary';
const search=(term:string,links:string[],pages=1)=>`<main><h1>Recherche</h1><p>25 résultats</p>${links.map(x=>`<article><h2><a href="https://www.guethary.fr/${x}">${x}</a></h2></article>`).join('')}<nav aria-label="Pagination"><a href="https://www.guethary.fr/recherche/${term}/page_${pages}">${pages}</a></nav></main>`;
const notice=(title:string,body:string)=>`<main><h1>${title}</h1><div id="texte">${body}</div></main>`;
const url='https://www.guethary.fr/emplois-saisonniers-voirie';
test('Guéthary search discovers future notice links across pages',()=>{
  assert.deepEqual(parseGuetharySearch(search('emploi',['emplois-saisonniers-voirie','concert'],2),'emploi',1),{urls:[url],pages:2});
  assert.throws(()=>parseGuetharySearch(search('emploi',['emplois-saisonniers-voirie'],51),'emploi',1));
});
test('Guéthary parses only municipal recruitment notices and stated dates',()=>{
  const call=parseGuetharyNotice(notice('Emplois saisonniers - Voirie','La commune de Guéthary propose des emplois saisonniers. Candidature avant le 31 mai 2026.'),url,'2026-12-21T00:00:00Z');
  assert.equal(call?.deadline,'2026-05-31');assert.equal(call?.status,'Cerrada');assert.equal(call?.documents[0].url,url);
  const seasonal=parseGuetharyNotice(notice('Emplois saisonniers 2026 - ASVP','La commune de Guéthary propose des emplois saisonniers (juillet et août).'),url,'2026-12-21T00:00:00Z');
  assert.equal(seasonal?.deadline,null);assert.equal(seasonal?.status,'Cerrada');
  assert.equal(parseGuetharyNotice(notice('Emplois saisonniers','Une association recrute.'),url,'2026-12-21T00:00:00Z'),null);
  assert.equal(parseGuetharyNotice(notice('Recrutement','La commune de Guéthary recrute. <a href="https://www.emploi-territorial.fr/offre/test">Voir</a>'),url,'2026-12-21T00:00:00Z'),null);
});
test('Guéthary scraper starts with reusable search and can find a new call',async()=>{
  const requested:string[]=[];
  const client={text:async (u:string)=>{requested.push(u);if(u.endsWith('/recherche/emploi'))return search('emploi',['emplois-saisonniers-voirie']);if(u.endsWith('/recherche/recrutement'))return search('recrutement',[]);if(u===url)return notice('Emplois saisonniers - Voirie','La commune de Guéthary propose des emplois saisonniers.');throw Error(u);}};
  const calls=await scrapeGuethary(client as never,'2026-12-21T00:00:00Z');assert.equal(calls.length,1);assert.equal(calls[0].deadline,null);assert.ok(requested.includes('https://www.guethary.fr/recherche/emploi'));
});
