import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {allowedUrl} from '../scripts/scrapers/http';
import {HENDAYE_EMPLOYMENT,deadlineFrom,parseHendayeListing,parseHendayeNotice,scrapeHendaye} from '../scripts/scrapers/hendaye';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const origin='https://www.hendaye.fr';
const hub=(links:string)=>`<article><h1 class="entry-title">Hendaye recrute</h1><div class="entry-content">${links}</div></article>`;
const listing=hub(`
<h2>Offres d’emploi</h2>
<ul><li>CCAS : <a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/ccas-aide-a-domicile/">Aide à domicile</a></li></ul>
<h2>Service civique</h2>
<ul><li><a href="https://www.service-civique.gouv.fr/trouver-ma-mission/ambassadeur">Mission</a></li></ul>
<h2>Candidature spontanée</h2><p>Lettre et CV.</p>
<h2>Recrutements saisonniers</h2>
<h3>Jobs saisonniers d’été</h3>
<ul><li><a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/">sur cette page</a></li></ul>
<h3>Poste spécifique</h3>
<ul>
<li><a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/saisonnier-agent-de-surveillance-de-la-voie-publique/">Agent de surveillance de la voie publique</a></li>
<li><a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-recenseur/">Agent recenseur</a></li>
<li><a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/fiche-de-poste-referent-handiplage/">Référent handiplage</a></li>
<li><a href="${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-recenseur/">Doublon</a></li>
</ul>
<h2>Logement</h2><p><a href="${origin}/fr/documents-divers/offre-hebergement-saisonniers/">Logement saisonniers</a></p>
`);
const notice=(title:string,body:string,extra='')=>`<article><h1 class="entry-title">${title}</h1><div class="entry-content"><p>${body}</p>${extra}</div></article>`;

test('Hendaye listing follows employment and seasonal sections while ignoring civic service and housing',()=>{
  const offers=parseHendayeListing(listing);
  assert.deepEqual(offers.map(offer=>offer.url),[
    `${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/ccas-aide-a-domicile/`,
    `${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/`,
    `${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/saisonnier-agent-de-surveillance-de-la-voie-publique/`,
    `${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-recenseur/`,
    `${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/fiche-de-poste-referent-handiplage/`,
  ]);
  assert.throws(()=>parseHendayeListing(hub('<h2>Offres d’emploi</h2>')),/sections/);
  assert.throws(()=>parseHendayeListing('<article><h1 class="entry-title">Autre page</h1></article>'),/page changed/);
  assert.throws(()=>parseHendayeListing(hub(`<h2>Offres d’emploi</h2><a href="${origin}/fr/offre-2027/">Offre</a><h2>Recrutements saisonniers</h2><p>Aucun lien</p>`)),/listing/);
});

test('Hendaye parses municipal notices, excludes CCAS and Emploi Territorial links, and does not infer relative dates',()=>{
  const seasonal=parseHendayeNotice(notice('Candidature à un emploi saisonnier','En renfort de ses équipes pour la saison estivale, la Ville d’Hendaye recrute du personnel saisonnier. Les candidatures sont à adresser du 15 février jusqu’au 15 mars 2026 uniquement.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/`,'2026-12-28T00:00:00Z');
  assert.ok(seasonal);
  assert.equal(seasonal.sourceId,'hendaye');
  assert.equal(seasonal.title,'Candidature à un emploi saisonnier');
  assert.equal(seasonal.organization,'Commune d’Hendaye');
  assert.equal(seasonal.location,'Hendaye');
  assert.equal(seasonal.province,'Lapurdi');
  assert.equal(seasonal.deadline,'2026-03-15');
  assert.equal(seasonal.status,'Cerrada');
  assert.equal(seasonal.sourceUrl,`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/`);
  assert.match(seasonal.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(parseHendayeNotice(notice('Candidature à un emploi saisonnier','La Ville d’Hendaye recrute du personnel saisonnier. Les candidatures sont à adresser jusqu’au 15 mars 2026.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/`,'2026-02-01T00:00:00Z')?.status,'Abierta');

  const asvp=parseHendayeNotice(notice('Agent de surveillance de la voie publique (CDD de 2 à 6 mois – entre avril et octobre)','Service STATIONNEMENT. 6 personnes – 2 à 6 mois – entre avril et octobre. Contrôle de l’application des arrêtés municipaux. Sens du service public.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/saisonnier-agent-de-surveillance-de-la-voie-publique/`,'2026-12-28T00:00:00Z');
  assert.ok(asvp);
  assert.equal(asvp.deadline,null);
  assert.equal(asvp.status,'Pendiente de confirmar');

  const census=parseHendayeNotice(notice('Agent recenseur','Dans le cadre du recensement, la Commune d’Hendaye recrute 6 agents recenseurs. Avoir effectué sa collecte au 18 février 2022. Date limite de candidature : avant le 30 novembre du recensement N+1.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-recenseur/`,'2026-12-28T00:00:00Z');
  assert.ok(census);
  assert.equal(census.deadline,null);

  const handiplage=parseHendayeNotice(notice('Référent Handiplage','Contrat saisonnier. Durée du contrat : Du 15 juin au 13 septembre 2026 inclus. Plannings établis par le service DAGR de la Mairie. Formation BNSSA.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/candidature-a-un-emploi-saisonnier/fiche-de-poste-referent-handiplage/`,'2026-12-28T00:00:00Z');
  assert.ok(handiplage);
  assert.equal(handiplage.deadline,null);

  const numeric=parseHendayeNotice(notice('Agent d’accueil','La Commune d’Hendaye recrute un agent d’accueil. Date limite de candidature : 17/01/2027.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-accueil/`,'2026-12-28T00:00:00Z');
  assert.equal(numeric?.deadline,'2027-01-17');
  assert.equal(numeric?.status,'Abierta');

  assert.equal(parseHendayeNotice(notice('CCAS : Aide à domicile','Le CCAS d’Hendaye recrute des aides à domicile.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/ccas-aide-a-domicile/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseHendayeNotice(notice('CCAS : Agent de maintenance EHPAD Haizpean','Le CCAS d’Hendaye recherche un agent de maintenance.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-de-maintenance/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseHendayeNotice(notice('CCAS : Médecin coordonnateur','Le CCAS d’Hendaye recherche un médecin coordonnateur.','<a href="https://www.emploi-territorial.fr/offre/o064250905000825-medecin-coordonnateur">Candidatez</a>'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/medecin-coordonnateur/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseHendayeNotice(notice('Mission de service civique','La Ville d’Hendaye recrute un ambassadeur de proximité en service civique.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/service-civique/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseHendayeNotice(notice('Offre d’emploi','La Communauté d’Agglomération Pays Basque recrute un agent pour Hendaye.'),`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/offre-capb/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(parseHendayeNotice(notice('Actualité','La commune d’Hendaye présente ses animations.'),`${origin}/fr/actualites/animations/`,'2026-12-28T00:00:00Z'),null);
  assert.equal(deadlineFrom('Date limite de candidature : 15 mars 2026. Autre date limite : 20 mars 2026.'),null);
});

test('Hendaye scraper starts at the official hub, follows municipal offers and attaches official PDFs',async()=>{
  const requested:string[]=[];
  const futureUrl=`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/agent-accueil/`;
  const ccasUrl=`${origin}/fr/mairie-services/services-municipaux/hendaye-recrute/ccas-aide-a-domicile/`;
  const pdfUrl=`${origin}/wp-content/uploads/2027/01/offre-accueil.pdf`;
  const testHub=hub(`<h2>Offres d’emploi</h2><ul><li>CCAS : <a href="${ccasUrl}">Aide à domicile</a></li></ul><h2>Recrutements saisonniers</h2><ul><li><a href="${futureUrl}">Agent d’accueil</a></li></ul>`);
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===HENDAYE_EMPLOYMENT)return testHub;
      if(url===futureUrl)return notice('Agent d’accueil','La Commune d’Hendaye recrute un agent d’accueil. Date limite de candidature : 15 février 2027.','<a href="/wp-content/uploads/2027/01/offre-accueil.pdf">Offre PDF</a>');
      if(url===ccasUrl)return notice('CCAS : Aide à domicile','Le CCAS d’Hendaye recrute une aide à domicile.');
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const calls=await scrapeHendaye(client as never,'2026-12-28T00:00:00Z',()=>assert.fail('unexpected warning'));
  assert.equal(calls.length,1);
  assert.equal(calls[0].deadline,'2027-02-15');
  assert.equal(calls[0].status,'Abierta');
  assert.equal(calls[0].documents.length,2);
  assert.equal(calls[0].documents[1].url,pdfUrl);
  assert.match(calls[0].documents[1].sha256??'',/^[a-f0-9]{64}$/);
  assert.ok(requested.includes(HENDAYE_EMPLOYMENT));
});

test('Hendaye is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('hendaye'));
  assert.equal(sources.find(source=>source.id==='hendaye')?.url,HENDAYE_EMPLOYMENT);
  assert.equal(allowedUrl(HENDAYE_EMPLOYMENT).hostname,'www.hendaye.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string; sourceIds:string[]; employmentPageReview?:{outcome?:string; reviewedAt?:string};
  }>;
  const entry=entries.find(item=>item.id==='municipality-hendaye');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('hendaye'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-employment-hub-connected-current-municipal-calls');
  assert.equal(entry.employmentPageReview?.reviewedAt,'2026-12-28');
});
