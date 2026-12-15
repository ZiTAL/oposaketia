import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ciboure-employment-2026-2027';
export const CIBOURE_OFFERS='https://mairie-ciboure.fr/offres-d-emploi';
export const CIBOURE_CENSUS_PDF='https://mairie-ciboure.fr/media/ciboure/offre-d-emploi-agents-recenseurs-131026.pdf';
export const CIBOURE_SEASONAL='https://mairie-ciboure.fr/emplois-saisonniers-2027';
export const CIBOURE_SEASONAL_PDF='https://mairie-ciboure.fr/media/ciboure/actualites/emplois-saisonniers-fiche-de-renseignements-2027.pdf';
const CENSUS_SHA256='0ce564ef8ae207e90bcae083943ad880d599148327979fbecb839d76aaa6ea99';
const SEASONAL_SHA256='e6972d98c2e62ea14396fee90401d67b796a38084ac4cc7a99a7fee7fc40b071';

function verifiedPage(html:string,page:string,pdf:string,heading:string,deadline:string) {
  const $=load(html);
  const content=clean($('#texte').text());
  const linked=$('#texte a[href]').toArray().some(node=>new URL($(node).attr('href')!,page).href===pdf);
  if(!linked||!content.includes(heading)||!content.includes(deadline))
    throw new Error('Ciboure municipal recruitment page changed');
}

export function parseCiboureEmployment(
  offersHtml:string,censusText:string,censusHash:string,
  seasonalHtml:string,seasonalText:string,seasonalHash:string,now:string,
):Call[] {
  verifiedPage(offersHtml,CIBOURE_OFFERS,CIBOURE_CENSUS_PDF,'Agents recenseurs (h/f)','9 novembre 2026');
  verifiedPage(seasonalHtml,CIBOURE_SEASONAL,CIBOURE_SEASONAL_PDF,"personnel saisonnier pour l'été 2027",'avant le 19 février 2027');
  const census=clean(censusText),seasonal=clean(seasonalText);
  if(censusHash!==CENSUS_SHA256||!census.includes('Objet : offre d’emploi d’agents recenseurs')
    ||!census.includes('avant le 9 novembre 2026')
    ||!census.includes('Avoir le permis B et/ou BSR et disposer d’un véhicule'))
    throw new Error('Ciboure census notice changed');
  if(seasonalHash!==SEASONAL_SHA256||!seasonal.includes('EMPLOIS SAISONNIERS – ETE 2027')
    ||!seasonal.includes('avant le 19 février 2027')
    ||!seasonal.includes('BAFA et/ou BPJEPS obligatoire')
    ||!seasonal.includes('Agent de surveillance de la voie publique (ASVP)'))
    throw new Error('Ciboure seasonal form changed');

  const censusCall=baseCall(SOURCE,CIBOURE_OFFERS,now,'País Vasco francés');
  censusCall.id=stableId(SOURCE,CIBOURE_CENSUS_PDF);
  censusCall.title='Agents recenseurs · 2027';
  censusCall.organization='Commune de Ciboure';censusCall.location='Ciboure';censusCall.province='Lapurdi';
  censusCall.category='Servicios';censusCall.places=null;censusCall.deadline='2026-11-09';censusCall.status='Cerrada';
  censusCall.educationText='La fiche de poste ne précise aucun diplôme obligatoire.';
  censusCall.requirements=['Être majeur.','Permis B et/ou BSR et véhicule requis.'];
  censusCall.description='Recrutement municipal d’agents recenseurs en vacation du 4 janvier au 26 février 2027. La fiche de poste indique environ 28 heures hebdomadaires et le dépôt des candidatures avant le 9 novembre 2026. La maîtrise du basque est appréciée, sans être obligatoire. Le nombre de postes et un programme d’examen ne sont pas publiés.';
  censusCall.documents=[{title:'Ciboure · fiche de poste agents recenseurs, 13 octobre 2026',url:CIBOURE_CENSUS_PDF,kind:'guia',checkedAt:now,sha256:censusHash}];
  censusCall.sourceHash=hash(offersHtml+censusHash);

  const seasonalCall=baseCall(SOURCE,CIBOURE_SEASONAL,now,'País Vasco francés');
  seasonalCall.id=stableId(SOURCE,CIBOURE_SEASONAL_PDF);
  seasonalCall.title='Recrutement saisonnier · été 2027';
  seasonalCall.organization='Commune de Ciboure';seasonalCall.location='Ciboure';seasonalCall.province='Lapurdi';
  seasonalCall.category='Servicios';seasonalCall.places=null;seasonalCall.deadline=null;
  seasonalCall.status=now.slice(0,10)<'2027-02-19'?'Pendiente de confirmar':'Cerrada';
  seasonalCall.educationText='Qualifications variables selon le poste : BAFA et/ou BPJEPS obligatoire pour animateur ALSH; BAFA obligatoire pour animateur club Donibane. Les autres mentions de permis B, BAFA et PSC1 sont appréciées ou souhaitées selon le poste.';
  seasonalCall.requirements=[];
  seasonalCall.description='Campagne municipale pour plusieurs emplois saisonniers de l’été 2027 dans les services enfance, éducation, techniques et police municipale. La page et le formulaire demandent les candidatures avant le 19 février 2027; cette formulation ne fixe pas explicitement un dernier jour inclusif. Le formulaire indique des disponibilités en juin, juillet, août et septembre. Le nombre de postes et un programme d’examen ne sont pas publiés.';
  seasonalCall.documents=[{title:'Ciboure · fiche de renseignements emplois saisonniers 2027',url:CIBOURE_SEASONAL_PDF,kind:'guia',checkedAt:now,sha256:seasonalHash}];
  seasonalCall.sourceHash=hash(seasonalHtml+seasonalHash);
  return [callSchema.parse(censusCall),callSchema.parse(seasonalCall)];
}

export async function scrapeCiboureEmployment(client:OfficialClient,now:string):Promise<Call[]> {
  const offers=await client.text(CIBOURE_OFFERS);
  const census=await pdfText(client,CIBOURE_CENSUS_PDF);
  const seasonalPage=await client.text(CIBOURE_SEASONAL);
  const seasonal=await pdfText(client,CIBOURE_SEASONAL_PDF);
  return parseCiboureEmployment(offers,census.text,census.sha256,seasonalPage,seasonal.text,seasonal.sha256,now);
}
