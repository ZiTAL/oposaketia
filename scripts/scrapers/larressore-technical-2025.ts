import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='larressore-technical-2025';
export const LARRESSORE_NOTICE='https://www.cdg-64.fr/recrutement/pdfOffre/1883_AVIS%20ATP%20referent%20des%20ST.pdf';
const NOTICE_SHA256='674aa50e79a1cf0f49c598c85718b24c636ac0cb6c39668ecddf5d038b5af2a5';

export function parseLarressoreTechnical2025(pdf:string,pdfHash:string,now:string):Call {
  const notice=clean(pdf);
  if(pdfHash!==NOTICE_SHA256
    ||!notice.includes('LA COMMUNE DE LARRESSORE')
    ||!notice.includes('UN AGENT TECHNIQUE POLYVALENT REFERENT DES SERVICES TECHNIQUES (H/F)')
    ||!notice.includes('Poste à temps complet')
    ||!notice.includes('Formation requise : CAP, Brevet professionnel')
    ||!notice.includes('Permis B exigé.')
    ||!notice.includes('Date limite de dépôt des candidatures : le 7 mars 2025 à 8 heures.'))
    throw new Error('Larressore official recruitment notice changed');

  const call=baseCall(SOURCE,LARRESSORE_NOTICE,now,'País Vasco francés');
  call.id=stableId(SOURCE,LARRESSORE_NOTICE);
  call.title='Agent technique polyvalent référent des services techniques · 2025';
  call.organization='Commune de Larressore';
  call.location='Larressore';call.province='Lapurdi';
  call.category='Servicios';call.places=1;
  call.deadline='2025-03-07';call.status='Cerrada';
  call.educationText='Formation requise : CAP, Brevet professionnel (métiers du bâtiment et/ou des espaces verts/ et/ou agricole).';
  call.requirements=[call.educationText,'Permis B exigé.'];
  call.description='Avis de recrutement de la commune publié par le CDG 64 pour un poste technique à temps complet. Dépôt des candidatures avant le 7 mars 2025 à 8 heures; entretiens prévus le 19 mars 2025. Le document prévoit aussi une possible voie contractuelle et ne publie pas de programme d’examen.';
  call.documents=[{title:'CDG 64 · avis de recrutement de Larressore 2025',url:LARRESSORE_NOTICE,kind:'guia',checkedAt:now,sha256:pdfHash}];
  call.sourceHash=pdfHash;
  return callSchema.parse(call);
}

export async function scrapeLarressoreTechnical2025(client:OfficialClient,now:string):Promise<Call[]> {
  const notice=await pdfText(client,LARRESSORE_NOTICE);
  return [parseLarressoreTechnical2025(notice.text,notice.sha256,now)];
}
