import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='macaye-census-2026';
export const PAGE='https://macaye.fr/recrutement-dun-agent-recenseur-de-janvier-a-fevrier-2026/';
export const NOTICE='https://macaye.fr/wp-content/uploads/2025/09/FIche_recrutement_agent_recenseur.jpg';
const NOTICE_SHA256='8664838ee16f33559f1a04b12cbaa51d6157f2c8936820783c483ef2542330b2';

export function parseMacayeCensus2026(html:string,notice:Buffer,now:string):Call[] {
  const $=load(html);
  const heading=clean($('h1').first().text());
  const linked=$('img[srcset]').toArray().some(node=>
    ($(node).attr('srcset')??'').split(',').some(candidate=>candidate.trim().split(/\s+/)[0]===NOTICE));
  const noticeHash=hash(notice);
  if(heading!=="Recrutement d’un agent recenseur de Janvier à Février 2026"
    ||!linked||notice.subarray(0,3).toString('hex')!=='ffd8ff'
    ||noticeHash!==NOTICE_SHA256)
    throw new Error('Macaye: avis municipal absent ou modifié');

  const call=baseCall(SOURCE,PAGE,now,'País Vasco francés');
  call.id=stableId(SOURCE,NOTICE);
  call.title='Agent recenseur · 2026';
  call.organization='Commune de Macaye';call.location='Macaye';call.province='Lapurdi';
  call.category='Servicios';call.places=1;call.deadline=null;call.status='Cerrada';
  call.educationText="L’avis municipal ne précise aucun diplôme obligatoire.";
  call.requirements=[];
  call.description="Recrutement municipal d’un agent recenseur pour le recensement du 15 janvier au 14 février 2026. L’avis demande une disponibilité du lundi au samedi, des capacités relationnelles et une connaissance minimale d’Internet et des SMS. La connaissance du basque est souhaitée si possible, sans niveau ni obligation indiqués. Candidatures par courriel ou courrier à la mairie. L’avis ne fixe pas de date limite précise et ne publie ni bases de sélection ni programme d’examen. La période de travail est passée.";
  call.documents=[{title:'Macaye · avis de recrutement agent recenseur 2026',url:NOTICE,kind:'guia',checkedAt:now,sha256:noticeHash}];
  call.sourceHash=hash(html+noticeHash);
  return [callSchema.parse(call)];
}

export async function scrapeMacayeCensus2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const response=await client.get(NOTICE);
  if(!/image\/jpeg/i.test(response.type))throw new Error('Macaye: avis non JPEG');
  return parseMacayeCensus2026(html,response.body,now);
}
