import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='saint-just-ibarre-secretary-2020';
export const SAINT_JUST_IBARRE_NOTICE='https://www.cdg-64.fr/recrutement/pdfOffre/831_AVIS%20RECRUTEMENT.pdf';
const NOTICE_SHA256='af94a9f8281b195f44ce0075fa1f7a4236af8ee168de22cd27c79e1a397fb7e5';

export function parseSaintJustIbarreSecretary2020(pdf:string,pdfHash:string,now:string):Call {
  const notice=clean(pdf);
  if(pdfHash!==NOTICE_SHA256
    ||!notice.includes('LA COMMUNE DE SAINT-JUST-IBARRE')
    ||!notice.includes('UN(E) SECRÉTAIRE DE MAIRIE')
    ||!notice.includes('ADJOINTS ADMINISTRATIFS TERRITORIAUX')
    ||!notice.includes('Date limite de dépôt des candidatures : le 3 SEPTEMBRE 2020, à 12 heures.')
    ||!notice.includes('OCTOBRE 2020.'))
    throw new Error('Saint-Just-Ibarre official recruitment notice changed');

  const call=baseCall(SOURCE,SAINT_JUST_IBARRE_NOTICE,now,'País Vasco francés');
  call.id=stableId(SOURCE,SAINT_JUST_IBARRE_NOTICE);
  call.title='Secrétaire de mairie · 2020';
  call.organization='Commune de Saint-Just-Ibarre';
  call.location='Saint-Just-Ibarre';call.province='Baja Navarra';
  call.category='Administración';call.places=1;
  call.deadline='2020-09-03';call.status='Cerrada';
  call.educationText='El aviso no indica una titulación obligatoria.';
  call.requirements=[];
  call.description='Avis de recrutement CDG 64 pour un poste de secrétaire de mairie à 16 heures par semaine, à pourvoir en octobre 2020. Candidatures avant le 3 septembre 2020 à midi. Le document mentionne le cadre d’emplois des adjoints administratifs territoriaux à partir du deuxième grade et la possibilité d’un recrutement contractuel. Il ne publie ni diplôme obligatoire ni programme d’examen.';
  call.documents=[{title:'CDG 64 · avis de recrutement, août 2020',url:SAINT_JUST_IBARRE_NOTICE,kind:'guia',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=pdfHash;
  return callSchema.parse(call);
}

export async function scrapeSaintJustIbarreSecretary2020(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await pdfText(client,SAINT_JUST_IBARRE_NOTICE);
  return [parseSaintJustIbarreSecretary2020(notice.text,notice.sha256,now)];
}
