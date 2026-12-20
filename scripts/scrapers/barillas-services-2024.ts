import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {parseBonLocalArticle,parseBonLocalSummary} from './bon-local';
import {clean,stableId} from './shared';

const SOURCE='barillas-services-2024';
const bulletin={url:'https://bon.navarra.es/es/boletin/-/sumario/2024/221',year:2024,number:221,publishedAt:'2024-10-31'};
export const BARILLAS_BASES='https://bon.navarra.es/es/anuncio/-/texto/2024/221/35';
const title='Convocatoria para la provisión, mediante concurso-oposición, de una plaza de empleado de servicios múltiples';

export function parseBarillasServices2024(summary:string,article:string,now:string):Call{
  const item=parseBonLocalSummary(summary,bulletin).find(row=>row.url===BARILLAS_BASES&&row.issuer==='BARILLAS'&&row.title===title);
  if(!item)throw new Error('Barillasko BON deialdia edo izenburua aldatu da');
  const $=load(article),paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const legalText=paragraphs.join('\n');
  if(!legalText.includes('una plaza de empleado de servicios múltiples al servicio del ayuntamiento de Barillas, en régimen funcionarial y nivel D')
    ||!legalText.includes('graduado en E.S.O, Graduado escolar, formación profesional de grado medio o equivalente')
    ||!legalText.includes('–Estar en posesión del permiso de conducir clase B.')
    ||!legalText.includes('plazo de quince días naturales contados a partir del día siguiente al de su publicación')
    ||!legalText.includes('ANEXO II.–TEMARIO'))
    throw new Error('Barillasko 2024ko oinarriak aldatu dira; eskuz berrikusi');
  const call=parseBonLocalArticle(article,item,now);
  if(!call)throw new Error('Barillasko BON deialdia ezin izan da egiaztatu');
  if(call.topics.length!==19||!call.topics[0].startsWith('1.–Barillas:')||!call.topics[18].startsWith('19.–Piscinas municipales:'))
    throw new Error('Barillasko 19 gaiak aldatu dira');
  call.id=stableId(SOURCE,BARILLAS_BASES);call.sourceId=SOURCE;
  call.organization='Ayuntamiento de Barillas';call.location='Barillas';
  call.group='D';call.places=1;call.status='Cerrada';call.deadline=null;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de grado medio o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Permiso de conducir clase B.'];
  call.description='Plaza funcionarial de empleado de servicios múltiples, nivel D, mediante concurso-oposición. Las bases publicadas en el BON el 31/10/2024 fijaron quince días naturales para presentar solicitudes y un temario de 19 materias. También prevén una relación de aspirantes para contratación temporal. Proceso histórico cerrado; este origen cubre únicamente esta convocatoria, no futuras vacantes.';
  call.sourceHash=hash(legalText);
  return callSchema.parse(call);
}

export async function scrapeBarillasServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  const summary=await client.text(bulletin.url);
  const article=await client.text(BARILLAS_BASES);
  return [parseBarillasServices2024(summary,article,now)];
}
