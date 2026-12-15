import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='urrugne-animators-2027';
export const EMPLOYMENT='https://www.urrugne.fr/offres-d-emploi';
export const NOTICE='https://www.urrugne.fr/recrutement-d-animateurs-animatrices-ete-2027';

export function parseUrrugneAnimators2027(employmentHtml:string,noticeHtml:string,now:string):Call {
  const employment=load(employmentHtml),notice=load(noticeHtml);
  const employmentText=clean(employment('#texte').text());
  const noticeText=clean(notice('main').text());
  if(clean(employment('h1#title').text())!=="Offres d'emploi"
    ||!employmentText.includes('Bienvenue sur l’espace recrutement de la Ville d’Urrugne.')
    ||!employmentText.includes('Animateur / Animatrice - Été 2027')
    ||!employmentText.includes('Date limite de candidature : 31 janvier 2027')
    ||!employmentText.includes('BAFA (Brevet d’Aptitude aux Fonctions d’Animateur).')
    ||!employmentText.includes("Parler l'Euskara est un plus")
    ||clean(notice('h1').first().text())!=="Recrutement d'animateurs/animatrices - Été 2027"
    ||!noticeText.includes("La ville recrute des animateurs et animatrices pour la saison 2027 à l'accueil de loisirs.")
    ||!noticeText.includes('Tu as plus de 17 ans')
    ||!noticeText.includes('Tu possèdes le BAFA ou un diplôme dans la petite enfance')
    ||!noticeText.includes('au plus tard le Samedi 31 janvier 2027'))
    throw new Error('Urrugne municipal recruitment notice changed');

  const call=baseCall(SOURCE,EMPLOYMENT,now,'País Vasco francés');
  call.id=stableId(SOURCE,NOTICE);
  call.title='Animateur / animatrice · accueil de loisirs, été 2027';
  call.organization='Commune d’Urrugne';call.location='Urrugne';call.province='Lapurdi';
  call.category='Servicios';call.places=null;
  call.deadline='2027-01-31';call.status=now.slice(0,10)<=call.deadline?'Abierta':'Cerrada';
  call.educationText='La page d’emploi cite le BAFA; l’annonce municipale accepte le BAFA ou un diplôme dans la petite enfance.';
  call.requirements=['Avoir plus de 17 ans selon l’annonce municipale.'];
  call.description='Recrutement saisonnier d’animateurs et animatrices pour l’accueil de loisirs en été 2027. CV et lettre de motivation à adresser au maire au plus tard le 31 janvier 2027. Le basque est un atout, sans être obligatoire. Le nombre de postes et un programme d’examen ne sont pas publiés. Les deux pages municipales présentent des formulations différentes sur le diplôme.';
  call.documents=[{title:'Urrugne · annonce municipale animateurs été 2027',url:NOTICE,kind:'guia',checkedAt:now,sha256:hash(noticeHtml)}];
  call.sourceHash=hash(employmentHtml+'\n'+noticeHtml);
  return callSchema.parse(call);
}

export async function scrapeUrrugneAnimators2027(client:OfficialClient,now:string):Promise<Call[]> {
  const employment=await client.text(EMPLOYMENT);
  const notice=await client.text(NOTICE);
  return [parseUrrugneAnimators2027(employment,notice,now)];
}
