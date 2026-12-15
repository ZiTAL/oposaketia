import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='idaux-mendy-secretary-2024';
export const IDAUX_MENDY_NOTICE='https://www.salies-de-bearn.fr/images/5_En_1_clic/offre_emploi/2024/Avis_IDAUX_MENDY.pdf';
const NOTICE_SHA256='b7d17efd590ad04b15c0e36babec273f22369cc5d53900e90354ba4d5b15bdb3';

export function parseIdauxMendySecretary2024(pdf:string,pdfHash:string,now:string):Call {
  const notice=clean(pdf);
  if(pdfHash!==NOTICE_SHA256
    ||!notice.includes('LA COMMUNE DE IDAUX-MENDY')
    ||!notice.includes('UN SECRÉTAIRE GENERAL DE MAIRIE (H/F)')
    ||!notice.includes('Poste à temps non complet : 21h/semaine')
    ||!notice.includes('Date limite de dépôt des candidatures : le 11 février 2024, à 8 heures.'))
    throw new Error('Idaux-Mendy official recruitment notice changed');

  const call=baseCall(SOURCE,IDAUX_MENDY_NOTICE,now,'País Vasco francés');
  call.id=stableId(SOURCE,IDAUX_MENDY_NOTICE);
  call.title='Secrétaire général de mairie · 2024';
  call.organization='Commune d’Idaux-Mendy';
  call.location='Idaux-Mendy';call.province='Zuberoa';
  call.category='Administración';call.places=1;
  call.deadline='2024-02-11';call.status='Cerrada';
  call.educationText='L’avis ne précise aucun diplôme obligatoire.';
  call.requirements=[];
  call.description='Avis de recrutement de la commune pour un poste de secrétaire général de mairie à 21 heures par semaine. Le dépôt des candidatures via le CDG 64 se terminait le 11 février 2024 à 8 heures. Les cadres d’emplois indiqués sont ceux des adjoints administratifs et des rédacteurs territoriaux; le recrutement contractuel est possible. L’avis ne publie ni diplôme obligatoire ni programme d’examen.';
  call.documents=[{title:'Commune d’Idaux-Mendy · avis de recrutement 2024',url:IDAUX_MENDY_NOTICE,kind:'guia',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=pdfHash;
  return callSchema.parse(call);
}

export async function scrapeIdauxMendySecretary2024(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await pdfText(client,IDAUX_MENDY_NOTICE);
  return [parseIdauxMendySecretary2024(notice.text,notice.sha256,now)];
}
