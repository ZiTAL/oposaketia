import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MSA_LISTING, parseMsaDetail, parseMsaListing, scrapeMsaSudAquitaine} from '../scripts/scrapers/msa-sud-aquitaine';

const now='2026-12-30T00:00:00.000Z';
const card=(id:string,title:string,location:string,published='26/10/2026')=>`<div class="list_item"><div class="left"><h3><a class="titreOffre" href="/nos-offres-demploi?offre=${id}">${title}</a></h3><div><p class="location"><span class="sr-only">Lieu : </span>${location}</p><p class="mobile_statut">CDI, Statut Employé</p></div></div><div class="right"><p><span class="datePublication">Publié le ${published}</span><span>CDI</span></p></div></div>`;
const listing=(items:string[],count=items.length)=>`<html><body><div class="nbResult"><p><strong>${count}</strong> offres d'emploi trouvées</p></div><section id="ListeOffres"><div class="list_item-group">${items.join('')}</div></section></body></html>`;
const detail=(id:string,title:string,location:string,contract='CDI',mission='Mission publiée sur la fiche.',profile='Formation : Bac + 3 en gestion administrative.')=>`<html><body><div id="singleOffre"><h2 class="offre-titre">${title}</h2><div class="offre-meta"><p class="offre-meta__list"><strong class="offre-meta__item offre-meta__titre">Offre n°${id}</strong>${location?`<span class="offre-meta__item offre-meta__lieu"><span class="sr-only">Localisation : </span>${location}</span>`:''}<span class="offre-meta__item offre-meta__contrat"><span class="sr-only">Type de contrat : </span>${contract}</span></p></div><div class="offre-section"><h3>Descriptif du poste</h3><div class="offre-description">${mission}</div></div><div class="offre-section"><h3>Descriptif du profil</h3><div class="offre-description">${profile}</div></div></div></body></html>`;

test('MSA listing parses the official Sud Aquitaine filter and rejects unfiltered or inconsistent cards',()=>{
  const offers=parseMsaListing(listing([
    card('1110227',"Gestionnaire de l'Action Sanitaire et Sociale - CDD",'MSA Sud Aquitaine, '),
    card('1123649','ASSISTANT(E) RH Généraliste CDI','MSA Sud Aquitaine, Pau'),
  ]));
  assert.deepEqual(offers.map(offer=>offer.id),['1110227','1123649']);
  assert.equal(offers[1].url,'https://recrutement.msa.fr/nos-offres-demploi/?offre=1123649');
  assert.equal(offers[1].location,'MSA Sud Aquitaine, Pau');
  assert.deepEqual(parseMsaListing(listing([])),[]);
  assert.throws(()=>parseMsaListing(listing([card('1','Titre','MSA Sud Aquitaine, Pau')],2)),/count mismatch/);
  assert.throws(()=>parseMsaListing(listing([card('1','Titre','MSA Sud Aquitaine, Pau'),card('1','Titre','MSA Sud Aquitaine, Bayonne')])),/repeats/);
  assert.throws(()=>parseMsaListing(listing([card('1','Titre','MSA Limousin, Tulle')])),/filtered/);
  assert.throws(()=>parseMsaListing('<html><body></body></html>'),/count missing/);
});

test('MSA detail keeps only an explicit Iparralde workplace and never invents a deadline',()=>{
  const offer={id:'1123649',url:'https://recrutement.msa.fr/nos-offres-demploi/?offre=1123649',title:'ASSISTANT(E) RH Généraliste CDI',location:'MSA Sud Aquitaine, Pau'};
  const call=parseMsaDetail(detail('1123649','ASSISTANT(E) RH Généraliste CDI','MSA Sud Aquitaine à Bayonne'),offer,now);
  assert.ok(call);
  assert.equal(call.location,'Bayonne');assert.equal(call.province,'Lapurdi');
  assert.equal(call.organization,'MSA Sud Aquitaine');
  assert.equal(call.deadline,null);assert.equal(call.status,'Pendiente de confirmar');
  assert.match(call.description,/Bayonne/);assert.match(call.description,/CDI/);
  assert.match(call.educationText,/Bac \+ 3/);assert.equal(call.requirements.length,1);
  assert.equal(call.sourceUrl,offer.url);assert.equal(call.sourceId,'msa-sud-aquitaine');
  assert.equal(parseMsaDetail(detail('1123649','ASSISTANT(E) RH Généraliste CDI','MSA Sud Aquitaine à Pau'),offer,now),null);
  assert.equal(parseMsaDetail(detail('1123649','ASSISTANT(E) RH Généraliste CDI','MSA Sud Aquitaine à Bayonne ou Pau'),offer,now),null);
  const unlocated=parseMsaDetail(detail('1110227',"Gestionnaire de l'Action Sanitaire et Sociale - CDD",''),{...offer,id:'1110227',location:'MSA Sud Aquitaine, '},now);
  assert.equal(unlocated,null);
  const fallback=parseMsaDetail(detail('1110227','Gestionnaire','','CDD'),{...offer,id:'1110227',title:'Gestionnaire',location:'MSA Sud Aquitaine, Bayonne'},now);
  assert.equal(fallback?.location,'Bayonne');
  assert.throws(()=>parseMsaDetail(detail('999','Autre','MSA Sud Aquitaine à Bayonne'),offer,now),/reference mismatch/);
  assert.throws(()=>parseMsaDetail('<html></html>',offer,now),/structure/);
});

test('MSA scraper reads the filtered official listing and skips Pau and unlocated offers',async()=>{
  const urls:string[]=[];
  const client={text:async(url:string)=>{
    urls.push(url);
    if(url===MSA_LISTING)return listing([
      card('1','Gestionnaire','MSA Sud Aquitaine, '),
      card('2','Assistant RH','MSA Sud Aquitaine, Pau'),
      card('3','Agent administratif','MSA Sud Aquitaine, Bayonne'),
    ]);
    if(url.endsWith('?offre=1'))return detail('1','Gestionnaire','');
    if(url.endsWith('?offre=2'))return detail('2','Assistant RH','MSA Sud Aquitaine à Pau');
    return detail('3','Agent administratif','MSA Sud Aquitaine à Bayonne');
  }};
  const calls=await scrapeMsaSudAquitaine(client,now,()=>{assert.fail('unexpected warning');});
  assert.equal(calls.length,1);assert.equal(calls[0].location,'Bayonne');
  assert.equal(urls[0],MSA_LISTING);assert.equal(urls.length,4);
  const emptyUrls:string[]=[];
  const empty=await scrapeMsaSudAquitaine({text:async(url:string)=>{emptyUrls.push(url);return listing([]);}},now,()=>{});
  assert.equal(empty.length,0);assert.deepEqual(emptyUrls,[MSA_LISTING]);
});
