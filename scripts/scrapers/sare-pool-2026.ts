import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='sare-pool-2026';
export const PAGE='https://www.sare.fr/la-mairie-recrute';
export const OFFER='https://www.sare.fr/media/sare/actualites/offre-emploi-saisonnier-mns.pdf';

export function parseSarePool2026(pageHtml:string,pdf:string,pdfHash:string,now:string):Call {
  const $=load(pageHtml);
  const heading=clean($('h1').first().text());
  const links=$(`a[href]`).filter((_,node)=>{
    try {return new URL($(node).attr('href')!,PAGE).href===OFFER;} catch {return false;}
  });
  const pageText=clean($('main').text());
  const text=clean(pdf);
  if(heading!=="Offres d'emplois"||links.length!==1
    ||!pageText.includes('Deux emplois saisonniers de surveillant(e) de baignade')
    ||!text.includes('LA COMMUNE DE SARE RECRUTE')
    ||!text.includes('DEUX SURVEILLANTS DE BAIGNADE (F/H)')
    ||!text.includes('PISCINE MUNICIPALE')
    ||!text.includes('Type de contrat : Saisonnier – contractuels')
    ||!text.includes('Titulaire du BNSSA (Brevet National de Sécurité et de Sauvetage Aquatique) en cours de validité')
    ||!text.includes('Détenir le PSE1 ou PSE2 (Premiers Secours en Équipe de niveau 1 ou 2) à jour de formation continue')
    ||!text.includes('Certificat médical d\'aptitude à la surveillance de baignade')
    ||!text.includes('avant le 20 décembre 2026'))
    throw new Error('Sare recruitment page or official offer changed');

  const call=baseCall(SOURCE,PAGE,now,'País Vasco francés');
  call.id=stableId(SOURCE,OFFER);
  call.title='Deux surveillants de baignade · piscine municipale';
  call.organization='Commune de Sare';call.location='Sare';call.province='Lapurdi';
  call.places=2;call.category='Servicios';
  call.educationText='BNSSA en cours de validité (brevet de sauvetage aquatique).';
  call.requirements=[call.educationText,'PSE1 ou PSE2 à jour de formation continue.','Certificat médical d’aptitude à la surveillance de baignade.'];
  call.deadline='2026-12-20';call.status=now.slice(0,10)<call.deadline?'Abierta':'Cerrada';
  call.description='Deux contrats saisonniers pour la piscine municipale, de juin à septembre, à temps plein ou partiel. Le dossier doit parvenir avant le 20 décembre 2026. Le basque et une expérience similaire sont appréciés, sans être indiqués comme obligatoires. Aucun programme d’examen n’est publié.';
  call.documents=[{title:'Offre municipale officielle · surveillants de baignade',url:OFFER,kind:'bases',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=hash(pageHtml+pdfHash);
  return callSchema.parse(call);
}

export async function scrapeSarePool2026(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const offer=await pdfText(client,OFFER);
  return [parseSarePool2026(page,offer.text,offer.sha256,now)];
}
