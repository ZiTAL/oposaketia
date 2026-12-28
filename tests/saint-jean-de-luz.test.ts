import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {SAINT_JEAN_DE_LUZ_POSTS,parseSaintJeanDeLuzPosts,scrapeSaintJeanDeLuz,saintJeanDeLuzPostsUrl} from '../scripts/scrapers/saint-jean-de-luz';
import {allowedUrl,hash} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T20:09:35Z';
const post=(id:number,title:string,content:string,date='2026-12-20T10:00:00',link=`https://www.saintjeandeluz.fr/offre-${id}/`)=>({
  id,
  date,
  link,
  title:{rendered:title},
  content:{rendered:content,protected:false},
});

test('Saint-Jean-de-Luz feed parses municipal recruitment notices and explicit deadlines only',()=>{
  const posts=[
    post(616837,'Recrutement des emplois saisonniers 2027, jusqu’au 19 mars',`<p>La Ville de Saint-Jean-de-Luz lance sa campagne de recrutementde personnel saisonnier pour l&rsquo;année 2027.</p><p>Les personnes intéressées sont invitées à déposer leur candidature exclusivement en ligne, avant le jeudi 19 mars 2027.</p><a href="https://demarches.adullact.org/commencer/candidature-emploi-saisonnier-2027-ville-de-saint-de-luz">Déposez votre candidature ici</a>`,'2026-12-17T17:37:34','https://www.saintjeandeluz.fr/recrutement-des-emplois-saisonniers-2027-jusquau-19-mars/'),
    post(512385,'MNS 2026 : la Ville de Saint-Jean-de-Luz recrute !',`<p>La Ville de Saint-Jean-de-Luz lance le recrutement des Maîtres-Nageurs Sauveteurs (MNS).</p><p>La sélection finale se déroulera lors d’un « stage mer », du 10 au 12 avril 2026.</p><p>Date limite de candidature : vendredi 20 mars 2026.</p><a href="/wp-content/uploads/2026/01/mns-fiche-de-renseignements-inscription-saison-2026.pdf">Télécharger la fiche</a>`,'2026-01-28T09:00:58','https://www.saintjeandeluz.fr/recrutement-mns-26/'),
    post(516328,'Emplois saisonniers 2026 : la Ville de Saint-Jean-de-Luz recrute',`<p>La Ville de Saint-Jean-de-Luz a lancé ses campagnes de recrutement.</p><p>Candidatures jusqu’au 20 mars 2026.</p><p>Les fiches doivent être transmises avant le 22 mars 2026.</p><p>Date limite : 15 mars 2026.</p>`,'2026-02-10T09:30:37','https://www.saintjeandeluz.fr/emplois-saisonniers-2026/'),
    post(700,'Recrutement d’un agent d’accueil',`<p>La ville lance le recrutement d’un agent d’accueil à Saint-Jean-de-Luz.</p><p>Date limite de candidature : 15 janvier 2027.</p>`,'2026-12-18T09:00:00'),
    post(619328,'Les candidatures sont ouvertes pour l’édition 2027 !',`<p>Le Printemps de Ducontenia prépare son retour. Les artistes sont invités à proposer leurs œuvres.</p><p>Contact : direction de la culture – ville de Saint-Jean-de-Luz.</p>`,'2026-12-28T09:00:10','https://www.saintjeandeluz.fr/candidatures-ouvertes-edition-2027/'),
    post(608344,'Trois lieux à faire vivre : la Ville lance un appel à candidatures',`<p>La Ville ouvre les candidatures pour l’exploitation de trois emplacements.</p><p>Le dossier de candidature est à remettre à la mairie de Saint-Jean-de-Luz, service du domaine public.</p>`,'2026-11-18T08:00:34','https://www.saintjeandeluz.fr/trois-lieux-a-faire-vivre-la-ville-lance-un-appel-a-candidatures/'),
    post(701,'Offre d’emploi – Communauté d’Agglomération Pays Basque',`<p>La Communauté d’Agglomération Pays Basque recrute un agent pour Saint-Jean-de-Luz. Date limite : 20 janvier 2027.</p>`,'2026-12-18T09:00:00'),
    post(702,'Recrutement saisonnier – Saint-Jean-de-Luz Animations, Commerces et Événements',`<p>Saint-Jean-de-Luz Animations, Commerces et Événements recrute environ 20 saisonniers. Date limite : 15 mars 2026.</p>`,'2026-12-18T09:00:00'),
    post(703,'Offre d’emploi – agent technique',`<p>La Ville de Saint-Jean-de-Luz recrute un agent technique.</p><a href="https://www.emploi-territorial.fr/offre/abc">Voir l’offre</a>`,'2026-12-18T09:00:00'),
    post(704,'La ville recherche 5 agents recenseurs',`<p>La municipalité de Saint-Jean-de-Luz recrute 5 agents recenseurs.</p><p>Dépôt des candidatures avant le 16 novembre 2025.</p>`,'2025-10-21T10:00:43','https://www.saintjeandeluz.fr/la-ville-recherche-5-agents-recenseurs-2/'),
  ];
  const calls=parseSaintJeanDeLuzPosts(posts,now);
  assert.deepEqual(calls.map(call=>call.title),[
    'Recrutement des emplois saisonniers 2027, jusqu’au 19 mars',
    'MNS 2026 : la Ville de Saint-Jean-de-Luz recrute !',
    'Emplois saisonniers 2026 : la Ville de Saint-Jean-de-Luz recrute',
    'Recrutement d’un agent d’accueil',
  ]);
  const [current,mns,summary,generic]=calls;
  assert.ok(current.id.startsWith('saint-jean-de-luz-'));
  assert.equal(current.sourceId,'saint-jean-de-luz');
  assert.equal(current.organization,'Commune de Saint-Jean-de-Luz');
  assert.equal(current.location,'Saint-Jean-de-Luz');
  assert.equal(current.province,'Lapurdi');
  assert.equal(current.deadline,'2027-03-19');
  assert.equal(current.status,'Abierta');
  assert.equal(current.sourceUrl,'https://www.saintjeandeluz.fr/recrutement-des-emplois-saisonniers-2027-jusquau-19-mars/');
  assert.equal(current.documents.length,1);
  assert.equal(current.documents[0].url,current.sourceUrl);
  assert.match(current.documents[0].sha256??'',/^[a-f0-9]{64}$/);
  assert.equal(mns.deadline,'2026-03-20');
  assert.equal(mns.status,'Cerrada');
  assert.equal(mns.documents.length,2);
  assert.equal(mns.documents[1].url,'https://www.saintjeandeluz.fr/wp-content/uploads/2026/01/mns-fiche-de-renseignements-inscription-saison-2026.pdf');
  assert.equal(mns.documents[1].sha256,null);
  assert.equal(summary.deadline,null);
  assert.equal(summary.status,'Pendiente de confirmar');
  assert.equal(generic.deadline,'2027-01-15');
  assert.equal(generic.status,'Abierta');
  assert.equal(parseSaintJeanDeLuzPosts([post(800,'La ville recherche 5 agents recenseurs',`<p>La municipalité de Saint-Jean-de-Luz recrute 5 agents recenseurs.</p><p>Dépôt des candidatures avant le 16 novembre 2025.</p>`,'2025-10-21T10:00:43')],now).length,0);
  assert.throws(()=>parseSaintJeanDeLuzPosts([posts[0],posts[0]],now),/repeats a published post/);
  assert.throws(()=>parseSaintJeanDeLuzPosts([post(801,'Offre d’emploi',`<p>La Ville de Saint-Jean-de-Luz recrute.</p>`,'bad-date')],now),/Invalid Saint-Jean-de-Luz publication date/);
  assert.throws(()=>parseSaintJeanDeLuzPosts([post(802,'Offre d’emploi',`<p>La Ville de Saint-Jean-de-Luz recrute.</p>`,'2026-12-18T09:00:00','https://example.org/offre')],now),/Unexpected Saint-Jean-de-Luz URL/);
  assert.throws(()=>parseSaintJeanDeLuzPosts([post(803,'Offre d’emploi',`<p>La Ville de Saint-Jean-de-Luz recrute.</p>`,'2026-12-18T09:00:00','https://www.saintjeandeluz.fr/offre?x=1')],now),/Unexpected Saint-Jean-de-Luz publication URL/);
});

test('Saint-Jean-de-Luz scraper pages the rolling feed and verifies linked PDFs',async()=>{
  const after=new Date(Date.parse(now)-365*86400000).toISOString();
  const requested:string[]=[];
  const futureUrl='https://www.saintjeandeluz.fr/offre-901/';
  const pdfUrl='https://www.saintjeandeluz.fr/wp-content/uploads/2026/12/fiche-2027.pdf';
  const page1=[
    post(900,'Recrutement des emplois saisonniers 2027',`<p>La Ville de Saint-Jean-de-Luz recrute du personnel saisonnier.</p><p>Date limite de candidature : 19 mars 2027.</p>`),
    ...Array.from({length:99},(_,index)=>post(index+1,`Information municipale ${index+1}`,`<p>La Ville informe.</p>`)),
  ];
  const page2=[post(901,'Offre d’emploi – agent d’entretien',`<p>La Ville de Saint-Jean-de-Luz recherche un agent d’entretien.</p><p>avant le 15 février 2027</p><a href="/wp-content/uploads/2026/12/fiche-2027.pdf">Fiche de poste</a><a href="https://example.com/fausse.pdf">Fausse fiche</a>`,'2026-12-21T10:00:00',futureUrl)];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===saintJeanDeLuzPostsUrl(1,after))return JSON.stringify(page1);
      if(url===saintJeanDeLuzPostsUrl(2,after))return JSON.stringify(page2);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,pdfUrl);
      return {body:Buffer.from('%PDF-1.4 test'),type:'application/pdf'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeSaintJeanDeLuz(client as never,now,message=>warnings.push(message));
  assert.deepEqual(requested,[saintJeanDeLuzPostsUrl(1,after),saintJeanDeLuzPostsUrl(2,after)]);
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  const paged=calls.find(call=>call.sourceUrl===futureUrl);
  assert.ok(paged);
  assert.equal(paged.deadline,'2027-02-15');
  assert.equal(paged.status,'Abierta');
  assert.equal(paged.documents.length,2);
  assert.equal(paged.documents[1].url,pdfUrl);
  assert.equal(paged.documents[1].sha256,hash(Buffer.from('%PDF-1.4 test')));
  assert.equal(paged.documents[1].checkedAt,now);
  assert.match(paged.sourceHash??'',/^[a-f0-9]{64}$/);
});

test('Saint-Jean-de-Luz is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('saint-jean-de-luz'));
  assert.equal(sources.find(source=>source.id==='saint-jean-de-luz')?.url,SAINT_JEAN_DE_LUZ_POSTS);
  assert.equal(allowedUrl(SAINT_JEAN_DE_LUZ_POSTS).hostname,'www.saintjeandeluz.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:Record<string,unknown>;
  }>;
  const entry=entries.find(item=>item.id==='municipality-saint-jean-de-luz');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('saint-jean-de-luz'));
  assert.ok(entry.sourceIds.includes('emploi-territorial'));
  assert.ok(entry.sourceIds.includes('choisir-public'));
  const review=entry.employmentPageReview;
  assert.ok(review);
  assert.equal(review.outcome,'reusable-official-news-feed-connected-open-saint-jean-de-luz-call');
  assert.equal(review.reviewedAt,now);
  assert.equal(review.officialPostsFeedUrl,SAINT_JEAN_DE_LUZ_POSTS);
  assert.equal(review.municipalRecruitmentNoticeUrl,'https://www.saintjeandeluz.fr/recrutement-des-emplois-saisonniers-2027-jusquau-19-mars/');
  assert.equal(review.municipalRecruitmentNoticePublishedAt,'2026-12-17');
  assert.equal(review.municipalRecruitmentNoticeDeadline,'2027-03-19');
  assert.equal(review.municipalRecruitmentNoticeContentSha256,'8116fd4451e4e341a5a9ecf121f130058d26afd12c8ba89d8779ddf46870d7d4');
  assert.equal((review.municipalRecruitmentPdfSha256 as Record<string,string>)['mns-fiche-de-renseignements-inscription-saison-2026.pdf'],'4073f7aaada66f0c30b60ef41e1dd3de88683778168272b0831f6d525f7bbcb7');
  assert.equal((review.municipalRecruitmentPdfSha256 as Record<string,string>)['fiche-de-renseignements-2026.pdf'],'fbd569f02b4ed557baa99a6ec7aec132589ae2c52ab0327c42f960220d71af24');
  assert.equal((review.historicalMunicipalNoticeContentSha256 as Record<string,string>)['recrutement-mns-26'],'38ef6c901c3319ee11578fa5db3a62b1dc2f522c5e69f4f927e1ab84c6622368');
  assert.equal(review.localCommerceOffersUrl,'https://www.saintjeandeluz.boutique/espace-commercants/offres-emploi/');
  assert.match(String(review.priorReview),/single-current-campaign-no-reusable-listing/);
});
