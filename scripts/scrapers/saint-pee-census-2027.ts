import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='saint-pee-census-2027';
export const PAGE='https://saintpeesurnivelle.fr/offre-d-emploi-agents-recenseurs-vacataires';
export const OFFER='https://saintpeesurnivelle.fr/media/stpee/actualites/annonce-recrutement-agents-recenseurs-rp2027.pdf';

export function parseSaintPeeCensus2027(html:string,pdf:string,pdfHash:string,now:string):Call {
  const $=load(html);
  const linked=$('a[href]').toArray().some(node=>new URL($(node).attr('href')!,PAGE).href===OFFER);
  const text=clean(pdf);
  if(clean($('h1').first().text())!=="OFFRE D'EMPLOI : AGENTS RECENSEURS VACATAIRES"
    ||!linked
    ||!text.includes('Appel à candidature - Commune Saint-Pée-sur-Nivelle')
    ||!text.includes('17 agents recenseurs vacataires')
    ||!text.includes('du 12 janvier au 25 février 2027')
    ||!text.includes('Être équipé d’un véhicule (permis exigé)')
    ||!text.includes('Langue basque appréciée')
    ||!text.includes('Date limite de candidature : 27 novembre 2026.'))
    throw new Error('Saint-Pée census notice or official PDF changed');

  const call=baseCall(SOURCE,PAGE,now,'País Vasco francés');
  call.id=stableId(SOURCE,OFFER);
  call.title='Agents recenseurs vacataires · recensement 2027';
  call.organization='Commune de Saint-Pée-sur-Nivelle';call.location='Saint-Pée-sur-Nivelle';call.province='Lapurdi';
  call.places=17;call.category='Servicios';call.deadline='2026-11-27';call.status='Cerrada';
  call.educationText='Aucun diplôme obligatoire indiqué dans l’annonce municipale.';
  call.requirements=['Véhicule et permis exigés.','Téléphone portable requis.','Disponibilité quotidienne, y compris le samedi.','Discrétion professionnelle et confidentialité exigées.'];
  call.description='Recrutement municipal de 17 agents vacataires pour le recensement du 12 janvier au 25 février 2027. La connaissance de la commune et la langue basque sont appréciées, sans être indiquées comme obligatoires. Candidatures closes le 27 novembre 2026. Aucun programme d’examen n’est publié.';
  call.documents=[{title:'Annonce municipale officielle · agents recenseurs 2027',url:OFFER,kind:'bases',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=hash(html+pdfHash);
  return callSchema.parse(call);
}

export async function scrapeSaintPeeCensus2027(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const offer=await pdfText(client,OFFER);
  return [parseSaintPeeCensus2027(html,offer.text,offer.sha256,now)];
}
