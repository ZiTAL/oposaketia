import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='chambre-agriculture-pa-ovins-2026';
export const OFFER='https://pa.chambres-agriculture.fr/fileadmin/user_upload/298_chambre_dagriculture_des_pyrenees-atlantiques/4-votre_Chambre/OffresEmploisStages/CA64_Offre_DD_6_mois_rempla_Suzanne_R_Conseiller_spe._Ovins_FH_04.2026.pdf';
const OFFER_HASH='ca15b35870a006e49957efaeb19048034074c202b7b2f4712cd34c7d9ff8f1ba';

export function parseChambreAgriculturePaOvins2026(text:string,sha256:string,now:string):Call {
  const content=clean(text);
  if(sha256!==OFFER_HASH
    ||!content.includes('Chambre d’agriculture des Pyrénées-Atlantiques')
    ||!content.includes('CONSEILLER(ERE) SPECIALISE(E) ELEVAGE OVINS')
    ||!content.includes('SAINT-PALAIS (64)')
    ||!content.includes('MISSION DE 6 MOIS')
    ||!content.includes('Formation ingénieur agri-agro')
    ||!content.includes('Permis B exigé')
    ||!content.includes('avant le 7 mai 2026'))
    throw new Error('L’offre ovine de la Chambre d’agriculture 64 doit être réexaminée');

  const call=baseCall(SOURCE,OFFER,now,'País Vasco francés');
  call.id=stableId(SOURCE,'conseiller-elevage-ovins-2026');
  call.title='Conseiller/ère spécialisé/e en élevage ovin · mission de six mois';
  call.organization='Chambre d’agriculture des Pyrénées-Atlantiques';
  call.location='Saint-Palais';call.province='Baja Navarra';
  call.category='Servicios';call.places=null;
  call.educationText='Formation ingénieur agri-agro, métiers du conseil en élevage.';
  call.requirements=[call.educationText,'Permis B exigé.'];
  call.deadline='2026-05-07';call.status='Cerrada';
  call.description='Offre d’emploi historique pour une mission de six mois à Saint-Palais, annoncée pour le 15 juin 2026. Candidatures avant le 7 mai 2026. Le PDF ne publie ni concours, ni nombre de places, ni programme d’épreuves. Ce connecteur ne couvre pas les autres offres de la chambre.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Offre officielle · conseiller/ère spécialisé/e élevage ovin, avril 2026',url:OFFER,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeChambreAgriculturePaOvins2026(client:OfficialClient,now:string):Promise<Call[]> {
  const offer=await pdfText(client,OFFER);
  return [parseChambreAgriculturePaOvins2026(offer.text,offer.sha256,now)];
}
