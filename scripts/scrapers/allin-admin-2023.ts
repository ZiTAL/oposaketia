import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='allin-admin-2023';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2023/54/27';

export function parseAllinAdmin2023(html:string,now:string):Call{
  const $=load(html);
  const issuer=clean($('p.a-denominacion').first().text());
  const title=clean($('p.a-titulo').first().text());
  const bulletin=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const paragraphs=$('p[class^="foral-"]').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const annex=paragraphs.indexOf('ANEXO II');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^\d{1,2}\.\s*[–-]/.test(value));
  if(issuer!=='ALLÍN'
    ||title!=='Convocatoria para la provisión por oposición, de una plaza de oficial administrativo'
    ||!bulletin.includes('54 - 16 de marzo de 2023')
    ||!paragraphs.some(value=>value.includes('al servicio del Ayuntamiento de Allin, mediante oposición y en régimen funcionarial'))
    ||!paragraphs.some(value=>value.includes('título de bachiller, formación profesional de segundo grado o equivalente'))
    ||!paragraphs.some(value=>value.includes('plazo de 30 días naturales contados a partir del siguiente al de la publicación'))
    ||topics.length!==14
    ||topics.some((topic,index)=>!topic.startsWith(`${index+1}.`))
    ||!topics[0].includes('El padrón municipal de habitantes')
    ||!topics[13].includes('Manejo de navegadores'))
    throw new Error('Allingo administrari ofizialaren BONeko oinarriak edo gai-zerrenda aldatu dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2023-54-27-oficial-administrativo');
  call.title='Oficial administrativo/a';
  call.organization='Ayuntamiento de Allín';call.location='Allín';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText='Bachiller, formación profesional de segundo grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria histórica de una plaza funcionarial por oposición. El BON 54/2023 establece 30 días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula aquí una fecha absoluta. Las personas aprobadas sin plaza forman una relación para contratación temporal.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2023/54/27 · convocatoria, bases y 14 temas',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeAllinAdmin2023(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseAllinAdmin2023(await client.text(BASES),now)];
}
