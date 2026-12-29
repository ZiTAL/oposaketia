import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseArsDetail, parseArsFeed, scrapeArsNouvelleAquitaine} from '../scripts/scrapers/ars-nouvelle-aquitaine';

const now='2026-12-29T00:00:00.000Z';
const feed=(items:string)=>`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Export RSS des offres - Seulement les offres à la une : Non / Département : France--&gt;Nouvelle-Aquitaine--&gt;Pyrénées Atlantiques (64)</title><link>https://ars-nouvelle-aquitaine-recrute.talent-soft.com/handlers/offerRss.ashx?LCID=1036&amp;Rss_JobDepartment=242</link>${items}</channel></rss>`;
const item=(id:string,reference:string,city:string)=>`<item><link>https://ars-nouvelle-aquitaine-recrute.talent-soft.com/Pages/Offre/detailoffre.aspx?idOffre=${id}&amp;idOrigine=2307&amp;LCID=1036&amp;offerReference=${reference}</link><category>Santé</category><category>CDD</category><category>${city}</category><title>${reference} - Agent d'accueil H/F</title></item>`;
const detail=(reference:string,city:string,deadline:string)=>`<html><body><div class="ts-offer-page__reference"><h3>Référence</h3>${reference}</div><div id="contenu-ficheoffre"><h1>Agent d'accueil H/F</h1><p id="fldjobdescription_jobtitle">Agent d'accueil H/F</p><p id="fldoffer_date1">${deadline}</p><p id="fldjobdescription_contract">CDD</p><p id="fldjobdescription_description1">Mission à ${city}.</p><p id="fldjobdescription_description2">Profil demandé : expérience administrative.</p><p id="fldlocation_joblocation">${city}</p><p id="fldapplicantcriteria_customcodetablevalue1">CV et lettre de motivation</p><table><tr><td class="colPJTitle"><h3><span>Fiche de poste (Visible Candidat)</span></h3><span class="attachment__name">fiche.pdf (100 Ko)</span></td><td><a class="attachment__download" href="/Handlers/download.ashx?filetype=1&amp;fileguid=abc&amp;offerid=1">Télécharger</a></td></tr></table></div></body></html>`;

test('ARS official department-64 RSS feed parses current and future offers',()=>{
  const listings=parseArsFeed(feed(item('1','2027-0001','Bayonne')+item('2','2027-0002','Pau')));
  assert.deepEqual(listings.map(listing=>listing.reference),['2027-0001','2027-0002']);
  assert.equal(listings[0].url,'https://ars-nouvelle-aquitaine-recrute.talent-soft.com/Pages/Offre/detailoffre.aspx?idOffre=1&idOrigine=2307&LCID=1036&offerReference=2027-0001');
  assert.equal(listings[0].title,"Agent d'accueil H/F");
  assert.deepEqual(parseArsFeed(feed('')),[]);
  assert.throws(()=>parseArsFeed(feed('').replace('Pyrénées Atlantiques (64)','Gironde (33)')),/department-64/);
  assert.throws(()=>parseArsFeed(feed(item('1','2027-0001','Bayonne')+item('1','2027-0001','Bayonne'))),/repeats/);
});

test('ARS detail keeps only explicit Iparralde workplace and links official attachments',()=>{
  const listing={url:'https://ars-nouvelle-aquitaine-recrute.talent-soft.com/Pages/Offre/detailoffre.aspx?idOffre=1&idOrigine=2307&LCID=1036&offerReference=2027-0001',reference:'2027-0001',title:"Agent d'accueil H/F"};
  const call=parseArsDetail(detail('2027-0001','Bayonne','15/01/2027'),listing,now);
  assert.ok(call);
  assert.equal(call.location,'Bayonne');assert.equal(call.province,'Lapurdi');
  assert.equal(call.deadline,'2027-01-15');assert.equal(call.status,'Abierta');
  assert.equal(call.documents.length,1);
  assert.match(call.documents[0].url,/^https:\/\/ars-nouvelle-aquitaine-recrute\.talent-soft\.com\/Handlers\/download\.ashx\?/);
  assert.equal(parseArsDetail(detail('2027-0002','Pau','15/01/2027'),{...listing,reference:'2027-0002'},now),null);
  assert.throws(()=>parseArsDetail('<html></html>',listing,now),/structure/);
});

test('ARS scraper reads future local offers from the filtered feed and skips other 64 workplaces',async()=>{
  const urls:string[]=[];
  const client={text:async(url:string)=>{
    urls.push(url);
    if(url.includes('offerRss.ashx'))return feed(item('1','2027-0001','Bayonne')+item('2','2027-0002','Pau'));
    return url.includes('idOffre=1&')?detail('2027-0001','Bayonne','15/01/2027'):detail('2027-0002','Pau','15/01/2027');
  }};
  const calls=await scrapeArsNouvelleAquitaine(client,now,()=>{assert.fail('unexpected warning');});
  assert.equal(calls.length,1);assert.equal(calls[0].location,'Bayonne');assert.equal(urls.length,3);
  assert.equal((await scrapeArsNouvelleAquitaine({text:async()=>feed('')},now,()=>{})).length,0);
});
