import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='obanos-services-2024';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2024/61',year:2024,number:61,publishedAt:'2024-03-21'};
export const OBANOS_BASES='https://bon.navarra.es/es/anuncio/-/texto/2024/61/31';
const title='Convocatoria para la provisión, mediante concurso-oposición, de dos plazas de empleado de servicios múltiples';

export function parseObanosServices2024(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===OBANOS_BASES&&row.issuer==='OBANOS'&&row.title===title);
  if(!item)throw new Error('Obanos BON notice or title changed');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  if(!legalText.includes('dos plazas de personal de servicios múltiples al servicio del Ayuntamiento de Obanos')
    ||!legalText.includes('carácter de personal funcionario')
    ||!legalText.includes('nivel D')
    ||!legalText.includes('Graduado Escolar, Graduado en E.S.O., Formación Profesional de Grado Medio o equivalente')
    ||!legalText.includes('carnet de conducir vehículos de la clase B')
    ||!legalText.includes('plazo de 30 días naturales contados a partir del siguiente al de su publicación')
    ||!legalText.includes('ANEXO II.–TEMARIO'))throw new Error('Obanos 2024 bases changed; review manually');
  const call=parseBonLocalArticle(article,item,now);
  if(!call)throw new Error('Obanos BON call could not be verified');
  if(call.topics.length!==11||!call.topics[0].startsWith('Tema 1.–El municipio de Obanos:')||!call.topics[10].startsWith('Tema 11.–Informática nivel de usuario.'))throw new Error('Obanos syllabus changed');
  call.id=stableId(SOURCE,OBANOS_BASES);call.sourceId=SOURCE;
  call.organization='Ayuntamiento de Obanos';call.location='Obanos';
  call.group='D';call.places=2;call.status='Cerrada';call.deadline=null;
  call.educationText='Graduado Escolar, Graduado en ESO, Formación Profesional de Grado Medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Carnet de conducir vehículos de la clase B.'];
  call.description='Dos plazas funcionariales de servicios múltiples, nivel D, mediante concurso-oposición. Las bases publicadas en el BON el 21/03/2024 fijaron 30 días naturales para solicitudes y un temario de 11 materias. Proceso histórico cerrado; esta fuente cubre sólo esta convocatoria, no otras vacantes ni el tablón municipal.';
  call.sourceHash=hash(legalText);
  return callSchema.parse(call);
}

export async function scrapeObanosServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseObanosServices2024(await client.text(bulletin.url),await client.text(OBANOS_BASES),now)];
}
