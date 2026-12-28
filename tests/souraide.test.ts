import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SOURAIDE_MEDIA,parseSouraideImage,parseSouraidePdf,scrapeSouraide,souraideMediaUrl,type SouraideMedia} from '../scripts/scrapers/souraide';
import {allowedUrl} from '../scripts/scrapers/http';
import {recurringSourceIds} from '../scripts/recurring-sources';
import {sources} from '../scripts/sources';

const now='2026-12-28T19:54:36Z';
const media=(overrides:Partial<SouraideMedia>={}):SouraideMedia=>({
  id:1,
  date:'2026-12-20T10:00:00',
  slug:'information-municipale',
  link:'https://commune-souraide.fr/information-municipale/',
  source_url:'https://commune-souraide.fr/wp-content/uploads/2026/12/information.jpg',
  title:{rendered:'Information municipale'},
  media_type:'image',
  mime_type:'image/jpeg',
  media_details:{width:1200,height:1600},
  ...overrides,
});
const pdfItem=(overrides:Partial<SouraideMedia>={})=>media({
  id:2,
  slug:'avis-recrutement-10-2024',
  link:'https://commune-souraide.fr/avis-recrutement-10-2024/',
  source_url:'https://commune-souraide.fr/wp-content/uploads/2024/10/Avis-recrutement-10-2024.pdf',
  title:{rendered:'Avis recrutement 10-2024'},
  media_type:'file',
  mime_type:'application/pdf',
  media_details:undefined,
  ...overrides,
});

test('Souraide PDF notices require a municipal recruiter and extract only explicit dates',()=>{
  const sha='a'.repeat(64);
  const atp=parseSouraidePdf(pdfItem(),{
    text:'LA COMMUNE DE SOURAÏDE (1 540 habitants)\nRECRUTE\nUN AGENT TECHNIQUE POLYVALENT (H/F)\nPoste à temps complet\nadjoints techniques territoriaux\nDate limite de dépôt des candidatures : le 11 novembre 2024, à 8 heures.',
    sha256:sha,
  },now);
  assert.ok(atp);
  assert.equal(atp.sourceId,'souraide');
  assert.equal(atp.title,'Agent technique polyvalent (H/F)');
  assert.equal(atp.organization,'Commune de Souraïde');
  assert.equal(atp.location,'Souraïde');
  assert.equal(atp.province,'Lapurdi');
  assert.equal(atp.deadline,'2024-11-11');
  assert.equal(atp.status,'Cerrada');
  assert.equal(atp.sourceUrl,'https://commune-souraide.fr/wp-content/uploads/2024/10/Avis-recrutement-10-2024.pdf');
  assert.equal(atp.documents[0].url,atp.sourceUrl);
  assert.equal(atp.documents[0].sha256,sha);

  const cdd=parseSouraidePdf(pdfItem({
    title:{rendered:'Annonce CDD 1 mois cantine'},
    slug:'annonce-cdd-1-mois-cantine',
    source_url:'https://commune-souraide.fr/wp-content/uploads/2024/12/Annonce-CDD-1-mois-cantine.pdf',
  }),{
    text:'CDD\n1 mois à pourvoir\nLe Maire de Souraïde recherche un\nAgent de restauration et d’entretien H/F\nsur la période du 16/01/2025 au 16/02/2025\nTemps partiel 10h hebdo',
    sha256:'b'.repeat(64),
  },now);
  assert.ok(cdd);
  assert.equal(cdd.title,'Annonce CDD 1 mois cantine');
  assert.equal(cdd.deadline,null);
  assert.equal(cdd.status,'Pendiente de confirmar');

  const numeric=parseSouraidePdf(pdfItem(),{
    text:'La mairie de Souraïde recrute un agent technique. Date limite de candidature : 17/01/2027.',
    sha256:'c'.repeat(64),
  },now);
  assert.equal(numeric?.deadline,'2027-01-17');
  assert.equal(numeric?.status,'Abierta');

  assert.equal(parseSouraidePdf(pdfItem(),{
    text:'LA COMMUNAUTE D’AGGLOMERATION PAYS BASQUE RECRUTE pour la piscine de Souraïde. Dans le cadre d’une convention de gestion établie avec la commune de Souraïde, la Communauté d’Agglomération Pays Basque recrute deux agents polyvalents. Au plus tard le 21 mars 2023.',
    sha256:'d'.repeat(64),
  },now),null);
  assert.equal(parseSouraidePdf(pdfItem({title:{rendered:'Avis recrutement'},slug:'avis-recrutement'}),{
    text:'LA COMMUNE DE CAMBO RECRUTE UN AGENT TECHNIQUE.',
    sha256:'e'.repeat(64),
  },now),null);
});

test('Souraide image notices ignore generic icons and index official notice images',()=>{
  const call=parseSouraideImage(media({
    id:7079,
    date:'2026-01-24T11:09:18',
    slug:'2026-avis-recrutement-agent-h-f',
    link:'https://commune-souraide.fr/2026-avis-recrutement-agent-h-f/',
    source_url:'https://commune-souraide.fr/wp-content/uploads/2026/01/2026-AVIS-Recrutement-Agent-H-F.jpg',
    title:{rendered:'2026 AVIS Recrutement Agent H-F'},
    media_details:{width:1241,height:1755},
  }),'f'.repeat(64),now);
  assert.ok(call);
  assert.equal(call.title,'2026 AVIS Recrutement Agent H-F');
  assert.equal(call.organization,'Commune de Souraïde');
  assert.equal(call.deadline,null);
  assert.equal(call.status,'Pendiente de confirmar');
  assert.equal(call.documents[0].sha256,'f'.repeat(64));

  assert.equal(parseSouraideImage(media({
    id:6067,
    slug:'offre-emploi',
    source_url:'https://commune-souraide.fr/wp-content/uploads/2024/10/Offre-emploi.png',
    title:{rendered:'Offre emploi'},
    mime_type:'image/png',
    media_details:{width:267,height:189},
  }),'g'.repeat(64),now),null);
  assert.throws(()=>parseSouraideImage(media({
    title:{rendered:'2026 AVIS Recrutement Agent H-F'},
    source_url:'https://example.org/wp-content/uploads/2026/01/avis.jpg',
  }),'h'.repeat(64),now));
});

test('Souraide scraper pages the official media feed, verifies images and deduplicates PDFs',async()=>{
  const imageUrl='https://commune-souraide.fr/wp-content/uploads/2026/01/2026-AVIS-Recrutement-Agent-H-F.jpg';
  const pdfUrl='https://commune-souraide.fr/wp-content/uploads/2024/10/Avis-recrutement-10-2024.pdf';
  const duplicatePdfUrl='https://commune-souraide.fr/wp-content/uploads/2024/10/Avis-recrutement-10-2024-1.pdf';
  const page1=[
    media({
      id:7079,
      slug:'2026-avis-recrutement-agent-h-f',
      source_url:imageUrl,
      title:{rendered:'2026 AVIS Recrutement Agent H-F'},
    }),
    ...Array.from({length:99},(_,index)=>media({
      id:100+index,
      slug:`information-${index}`,
      source_url:`https://commune-souraide.fr/wp-content/uploads/2026/12/information-${index}.jpg`,
      title:{rendered:`Information municipale ${index}`},
    })),
  ];
  const page2=[
    pdfItem({source_url:pdfUrl}),
    pdfItem({id:6051,source_url:duplicatePdfUrl}),
  ];
  const requested:string[]=[];
  const client={
    text:async(url:string)=>{
      requested.push(url);
      if(url===souraideMediaUrl(1))return JSON.stringify(page1);
      if(url===souraideMediaUrl(2))return JSON.stringify(page2);
      throw Error(url);
    },
    get:async(url:string)=>{
      assert.equal(url,imageUrl);
      return {body:Buffer.from([0xff,0xd8,0xff,0xd9]),type:'image/jpeg'};
    },
  };
  const warnings:string[]=[];
  const calls=await scrapeSouraide(client as never,now,message=>warnings.push(message),async(url)=>{
    assert.ok(url===pdfUrl||url===duplicatePdfUrl);
    return {
      text:'LA COMMUNE DE SOURAÏDE RECRUTE UN AGENT TECHNIQUE POLYVALENT (H/F). Date limite de dépôt des candidatures : le 11 novembre 2024, à 8 heures.',
      sha256:'i'.repeat(64),
    };
  });
  assert.deepEqual(requested,[souraideMediaUrl(1),souraideMediaUrl(2)]);
  assert.deepEqual(warnings,[]);
  assert.equal(calls.length,2);
  assert.ok(calls.some(call=>call.sourceUrl===imageUrl&&call.deadline===null));
  const pdf=calls.find(call=>call.sourceUrl===pdfUrl);
  assert.ok(pdf);
  assert.equal(pdf.deadline,'2024-11-11');
  assert.equal(pdf.status,'Cerrada');
});

test('Souraide is registered as a recurring official source and recorded in the inventory',()=>{
  assert.ok(recurringSourceIds.includes('souraide'));
  assert.equal(sources.find(source=>source.id==='souraide')?.url,SOURAIDE_MEDIA);
  assert.equal(allowedUrl(SOURAIDE_MEDIA).hostname,'commune-souraide.fr');
  const entries=JSON.parse(readFileSync('docs/inventory/municipalities.json','utf8')) as Array<{
    id:string;
    sourceIds:string[];
    employmentPageReview?:{
      outcome?:string;
      reviewedAt?:string;
      municipalMediaFeedUrl?:string;
      historicalNoticeUrls?:string[];
      historicalNoticeSha256?:Record<string,string>;
    };
  }>;
  const entry=entries.find(item=>item.id==='municipality-souraide');
  assert.ok(entry);
  assert.ok(entry.sourceIds.includes('souraide'));
  assert.equal(entry.employmentPageReview?.outcome,'reusable-official-media-feed-connected-historical-souraide-calls');
  assert.equal(entry.employmentPageReview?.reviewedAt,now);
  assert.equal(entry.employmentPageReview?.municipalMediaFeedUrl,SOURAIDE_MEDIA);
  assert.ok(entry.employmentPageReview?.historicalNoticeUrls?.includes('https://commune-souraide.fr/wp-content/uploads/2026/01/2026-AVIS-Recrutement-Agent-H-F.jpg'));
  assert.equal(entry.employmentPageReview?.historicalNoticeSha256?.['Avis-recrutement-10-2024.pdf'],'256c5b910011e3a7361f180c2615297255f90229bee3e8819bd899066317607d');
});
