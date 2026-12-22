import {z} from 'zod';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,categoryFor,htmlText} from './shared';

export const CMA_JOBS='https://cma-nouvelle-aquitaine.nos-recrutements.fr/jobs';
export const CMA_API='https://cma-nouvelle-aquitaine.nos-recrutements.fr/api/job/list';
const jobSchema=z.object({id:z.union([z.string(),z.number()]),title:z.string().min(1),city:z.string(),descriptionProfile:z.string().optional(),contractType:z.string().optional()});
const listSchema=z.object({numFound:z.number().int().nonnegative(),jobs:z.array(jobSchema)});
const localCities=new Set(['bayonne','anglet','biarritz','saint-jean-de-luz','hendaye','hasparren','saint-palais','mauléon-licharre']);
export function parseCmaPage(value:unknown,now:string):{numFound:number;calls:Call[];count:number}{
  const page=listSchema.parse(value);
  const calls=page.jobs.flatMap(job=>{
    if(!localCities.has(job.city.toLocaleLowerCase('fr').trim()))return [];
    const url=`https://cma-nouvelle-aquitaine.nos-recrutements.fr/job/${job.id}`;
    const call=baseCall('cma-nouvelle-aquitaine',url,now,'País Vasco francés');
    call.title=job.title;call.organization='Chambre de Métiers et de l’Artisanat Nouvelle-Aquitaine';
    call.location=job.city;call.category=categoryFor(job.title);
    call.description=`Offre d'emploi publiée sur le portail officiel de la CMA Nouvelle-Aquitaine${job.contractType?` (${job.contractType})`:''}. Consulter la fiche pour les conditions et la candidature.`;
    call.requirements=job.descriptionProfile?[htmlText(job.descriptionProfile)]:[];
    call.educationText=job.descriptionProfile?htmlText(job.descriptionProfile):call.educationText;
    call.sourceHash=hash(JSON.stringify(job));
    return [callSchema.parse(call)];
  });
  return {numFound:page.numFound,calls,count:page.jobs.length};
}
export async function scrapeCmaNouvelleAquitaine(client:OfficialClient,now:string):Promise<Call[]>{
  const calls:Call[]=[];let total=-1;let seen=0;
  for(let page=1;page<=20;page++){
    const result=parseCmaPage(await client.postJson(CMA_API,{keywords:'',locations:[],contractTypes:[],categories:[],page,rows:100}),now);
    if(total<0)total=result.numFound;
    if(result.numFound!==total||result.count===0&&seen<total)throw new Error('CMA listing changed during pagination');
    seen+=result.count;calls.push(...result.calls);
    if(seen>=total)break;
  }
  if(seen<total||total<0)throw new Error('CMA listing pagination incomplete');
  return calls;
}
