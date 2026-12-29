import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FT_FEED, franceTravailWorkplaceTown, parseFranceTravailDetail, parseFranceTravailFeed, scrapeFranceTravail} from '../scripts/scrapers/france-travail';

const now='2026-12-30T00:00:00.000Z';
const feed=(items:string)=>`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Export RSS des offres - Seulement les offres à la une : Non / Région : DR Nouvelle-Aquitaine--&gt;Pyrénées Atlantiques (64)</title><link>https://recrute.francetravail.org/handlers/offerRss.ashx?LCID=1036&amp;Rss_JobRegion=4142</link>${items}</channel></rss>`;
const item=(id:string,reference:string)=>`<item><link>https://recrute.francetravail.org/Pages/Offre/detailoffre.aspx?idOffre=${id}&amp;idOrigine=502&amp;LCID=1036&amp;offerReference=${reference}</link><category>CDD</category><title>${reference} - CONSEILLER(E) RELATION DEMANDEUR D'EMPLOI</title></item>`;
const detail=(reference:string,location:string,deadline?:string)=>`<html><body><div class="ts-offer-page__reference"><h3>Référence</h3>${reference}</div><div id="contenu-ficheoffre"><h1>CONSEILLER(E) RELATION DEMANDEUR D'EMPLOI</h1><p id="fldjobdescription_jobtitle">CONSEILLER(E) RELATION DEMANDEUR D'EMPLOI</p>${deadline?`<p id="fldoffer_date1">${deadline}</p>`:''}<p id="fldjobdescription_contract">CDD</p><p id="fldjobdescription_customcodetablevalue1">6 mois</p><p id="fldjobdescription_jobtime">Temps complet</p><p id="fldjobdescription_description1">Mission publiée par France Travail à ${location}.</p><p id="fldjobdescription_description2">Profil relationnel et rédactionnel.</p><p id="fldjobdescription_salaryrange">1 969 €</p><p id="fldlocation_location_geographicalareacollection">${location}</p><p id="fldlocation_shorttext1">Déplacements dans le département.</p><p id="fldapplicantcriteria_treenode_diploma">Aucun diplôme</p><p id="fldapplicantcriteria_experiencelevel">Aucune</p><table><tr><td class="colPJTitle"><h3><span>Fiche de poste (Visible Candidat)</span></h3><span class="attachment__name">fiche.pdf (100 Ko)</span></td><td><a class="attachment__download" href="/Handlers/download.ashx?filetype=1&amp;fileguid=abc&amp;offerid=1">Télécharger</a></td></tr></table></div></body></html>`;

test('France Travail department-64 RSS feed parses current and future offers',()=>{
  const listings=parseFranceTravailFeed(feed(item('92056','2026-92056')+item('92301','2026-92301')));
  assert.deepEqual(listings.map(listing=>listing.reference),['2026-92056','2026-92301']);
  assert.equal(listings[0].url,'https://recrute.francetravail.org/Pages/Offre/detailoffre.aspx?idOffre=92056&idOrigine=502&LCID=1036&offerReference=2026-92056');
  assert.equal(listings[0].title,"CONSEILLER(E) RELATION DEMANDEUR D'EMPLOI");
  assert.deepEqual(parseFranceTravailFeed(feed('')),[]);
  assert.throws(()=>parseFranceTravailFeed(feed('').replace('Pyrénées Atlantiques (64)','Gironde (33)')),/department-64/);
  assert.throws(()=>parseFranceTravailFeed(feed(item('1','2027-0001')+item('1','2027-0001'))),/repeats/);
  assert.throws(()=>parseFranceTravailFeed(feed('<item><link>https://example.org/Pages/Offre/detailoffre.aspx?idOffre=1&amp;offerReference=2027-0001</link><title>2027-0001 - Agent</title></item>')),/Unexpected France Travail offer URL/);
});

test('France Travail detail keeps only a single explicit Iparralde workplace',()=>{
  assert.equal(franceTravailWorkplaceTown('DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence BAYONNE'),'Bayonne');
  assert.equal(franceTravailWorkplaceTown('DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence ST JEAN DE LUZ'),'Saint-Jean-de-Luz');
  assert.equal(franceTravailWorkplaceTown('DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence PAU LYAUTEY'),null);
  assert.equal(franceTravailWorkplaceTown('Agence BAYONNE ou Agence ST JEAN DE LUZ'),null);
  assert.equal(franceTravailWorkplaceTown('Agence BAYONNE / Agence PAU'),null);
  const listing={url:'https://recrute.francetravail.org/Pages/Offre/detailoffre.aspx?idOffre=1&idOrigine=502&LCID=1036&offerReference=2027-0001',reference:'2027-0001',title:"CONSEILLER(E) RELATION DEMANDEUR D'EMPLOI"};
  const call=parseFranceTravailDetail(detail('2027-0001','DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence BAYONNE'),listing,now);
  assert.ok(call);
  assert.equal(call.organization,'France Travail');assert.equal(call.location,'Bayonne');assert.equal(call.province,'Lapurdi');
  assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.sourceId,'france-travail');assert.equal(call.sourceUrl,listing.url);
  assert.match(call.description,/Mission publiée par France Travail/);assert.match(call.description,/Type de contrat : CDD/);
  assert.equal(call.documents.length,1);assert.match(call.documents[0].url,/^https:\/\/recrute\.francetravail\.org\/Handlers\/download\.ashx\?/);
  assert.equal(parseFranceTravailDetail(detail('2027-0001','DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence PAU LYAUTEY'),listing,now),null);
  const dated=parseFranceTravailDetail(detail('2027-0001','Agence BAYONNE','15/01/2027'),listing,now);
  assert.equal(dated?.deadline,'2027-01-15');assert.equal(dated?.status,'Abierta');
  assert.throws(()=>parseFranceTravailDetail(detail('2027-0002','Agence BAYONNE'),listing,now),/reference mismatch/);
  assert.throws(()=>parseFranceTravailDetail('<html></html>',listing,now),/structure/);
  assert.throws(()=>parseFranceTravailDetail(detail('2027-0001','Agence BAYONNE').replace('/Handlers/download.ashx?','https://example.org/Handlers/download.ashx?'),listing,now),/Unexpected France Travail attachment URL/);
});

test('France Travail scraper reads future local offers from the department-64 feed and skips other 64 workplaces',async()=>{
  const urls:string[]=[];
  const client={text:async(url:string)=>{
    urls.push(url);
    if(url===FT_FEED)return feed(item('1','2027-0001')+item('2','2026-92056'));
    return url.includes('idOffre=1&')?detail('2027-0001','DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence ST JEAN DE LUZ'):detail('2026-92056','DR Nouvelle-Aquitaine, Pyrénées Atlantiques (64), Agence PAU LYAUTEY');
  }};
  const calls=await scrapeFranceTravail(client,now,()=>{assert.fail('unexpected warning');});
  assert.equal(calls.length,1);assert.equal(calls[0].location,'Saint-Jean-de-Luz');assert.equal(urls.length,3);
  assert.equal((await scrapeFranceTravail({text:async()=>feed('')},now,()=>{})).length,0);
});
