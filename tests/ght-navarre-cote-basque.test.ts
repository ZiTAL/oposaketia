import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GHT_LISTING, parseGhtCall, parseGhtListing, scrapeGhtNavarreCoteBasque} from '../scripts/scrapers/ght-navarre-cote-basque';

const now='2026-12-30T00:00:00.000Z';
const pdf=(path:string)=>`https://www.ght-navarrecotebasque.fr/wp-content/uploads/${path}`;
const section=(employer:string,inner:string)=>`<div class="foldable"><div class="question"><h2>${employer}</h2></div><div class="reponse"><div class="py-1 px-2">${inner}</div></div></div>`;
const listing=(sections:string[])=>`<html><body><h1>Nous rejoindre</h1>${sections.join('')}</body></html>`;
const link=(href:string,title:string)=>`<div class="my-1"><p class="fc-dark my-0 me-1"><a href="${href}" target="_blank">${title}</a></p></div>`;

test('GHT listing parses member sections, categories and official PDF links',()=>{
  const html=listing([
    section('Centre Hospitalier de la Côte Basque',`<h3>Personnel médical</h3>${link(pdf('2026/12/orthophoniste.pdf'),'ORTHOPHONISTE – site de St-Jean-de-Luz')}<h3>Personnel paramédical</h3>${link(pdf('2026/12/ergotherapeute.pdf'),'Ergothérapeute')}${link('','Cadre de Santé Bloc Opératoire')}<a href="tel:0559443990">05 59 44 39 90</a>`),
    section('Centre Hospitalier de Saint-Palais',`<h3>Personnel médical</h3>${link(pdf('2026/05/obstetrique.pdf'),'Gynécologue-Obstétricien')}${link(pdf('2026/04/Avis-N%C2%B01-Assistant-RH-en-CDD.pdf'),'Assistant RH en CDD')}`),
    section('Centre Hospitalier de la Côte Basque',`<h3>Personnel médical</h3>${link(pdf('2026/05/obstetrique.pdf'),'Gynécologue-Obstétricien')}`),
  ]);
  const vacancies=parseGhtListing(html);
  assert.equal(vacancies.length,4);
  assert.deepEqual(vacancies.map(vacancy=>vacancy.title),['ORTHOPHONISTE – site de St-Jean-de-Luz','Ergothérapeute','Gynécologue-Obstétricien','Assistant RH en CDD']);
  assert.equal(vacancies[0].employer,'Centre Hospitalier de la Côte Basque');
  assert.equal(vacancies[0].category,'Personnel médical');
  assert.equal(vacancies[1].url,pdf('2026/12/ergotherapeute.pdf'));
  assert.deepEqual(vacancies[2].employers,['Centre Hospitalier de Saint-Palais','Centre Hospitalier de la Côte Basque']);
  assert.equal(vacancies[3].url,pdf('2026/04/Avis-N%C2%B01-Assistant-RH-en-CDD.pdf'));
  assert.ok(!vacancies.some(vacancy=>vacancy.title==='Cadre de Santé Bloc Opératoire'));
});

test('GHT listing rejects unrecognized pages and unexpected PDF hosts',()=>{
  assert.throws(()=>parseGhtListing('<html><body><h1>Nous rejoindre</h1></body></html>'),/structure/);
  assert.throws(()=>parseGhtListing(listing([section('Centre Hospitalier de la Côte Basque','<h3>Personnel médical</h3>')])),/No GHT vacancies/);
  assert.throws(()=>parseGhtListing(listing([section('Centre Hospitalier de la Côte Basque',link('https://example.org/offre.pdf','Offre'))])),/Unexpected GHT vacancy URL/);
  assert.throws(()=>parseGhtListing(listing([section('Centre Hospitalier de la Côte Basque',link(pdf('2026/12/a.pdf'),'Poste A')+link(pdf('2026/12/a.pdf'),'Poste B'))])),/different title/);
});

test('GHT call keeps the published member employer and links the official PDF without inventing a deadline',()=>{
  const vacancy={employer:'Centre Hospitalier de Saint-Palais',employers:['Centre Hospitalier de Saint-Palais','Centre Hospitalier de la Côte Basque'],category:'Personnel médical',title:'Gynécologue-Obstétricien',url:pdf('2026/05/obstetrique.pdf')};
  const call=parseGhtCall(vacancy,now);
  assert.equal(call.organization,'Centre Hospitalier de Saint-Palais / Centre Hospitalier de la Côte Basque');
  assert.equal(call.location,'Territoire Navarre Côte Basque');
  assert.equal(call.province,null);assert.equal(call.category,'Sanidad');
  assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.sourceId,'ght-navarre-cote-basque');assert.equal(call.sourceUrl,vacancy.url);
  assert.equal(call.documents.length,1);assert.equal(call.documents[0].url,vacancy.url);
  assert.equal(call.documents[0].kind,'guia');assert.equal(call.documents[0].sha256,null);
  assert.match(call.description,/Centre Hospitalier de Saint-Palais/);
  assert.equal(parseGhtCall(vacancy,now).id,call.id);
});

test('GHT scraper reads the official listing and returns future member vacancies',async()=>{
  const urls:string[]=[];
  const client={text:async(url:string)=>{urls.push(url);return listing([section('Etablissement Public de santé de Garazi',`<h3>Personnel paramédical</h3>${link(pdf('2027/01/aide-soignant.pdf'),'Aide-soignant de nuit')}`)]);}};
  const calls=await scrapeGhtNavarreCoteBasque(client,now);
  assert.deepEqual(urls,[GHT_LISTING]);
  assert.equal(calls.length,1);assert.equal(calls[0].organization,'Etablissement Public de santé de Garazi');
  assert.equal(calls[0].title,'Aide-soignant de nuit');
  assert.equal(calls[0].sourceUrl,pdf('2027/01/aide-soignant.pdf'));
});
