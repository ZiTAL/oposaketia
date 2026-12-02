import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

export const ORBAIZETA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/202/16';

export function parseOrbaizetaServices2025(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const issuer=clean($('p.a-denominacion').first().text());
  const heading=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const start=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const end=paragraphs.indexOf('ANEXO III.–BAREMO');
  const topics=start<0||end<=start?[]:paragraphs.slice(start+1,end).filter(value=>/^Tema\s*\d{1,2}\.–/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^Tema\s*(\d{1,2})/)?.[1]));
  if(issuer!=='ORBAIZETA'
    ||!heading.includes('202 - 9 de octubre de 2025')
    ||!paragraphs.some(value=>value.includes('una plaza de persona empleada de servicios múltiples, en régimen funcionarial'))
    ||!paragraphs.some(value=>value.includes('al servicio del Ayuntamiento de Orbaizeta'))
    ||!paragraphs.some(value=>value.includes('retribuciones del nivel D'))
    ||!paragraphs.some(value=>value.includes('título de Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente'))
    ||!paragraphs.some(value=>value.includes('carnet de conducir vehículos de la clase B'))
    ||!paragraphs.some(value=>value.includes('treinta días naturales contados a partir del siguiente al de la publicación'))
    ||numbers.join(',')!==Array.from({length:20},(_,i)=>i+1).join(','))
    throw new Error('Orbaizetako 2025eko deialdia edo oinarriak aldatu dira');

  const call=baseCall('orbaizeta-services-2025',ORBAIZETA_BASES,now,'Navarra');
  call.id=stableId('orbaizeta-services-2025','2025-202-16');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Orbaizeta';
  call.location='Orbaizeta';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Permiso de conducir de clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial y relación de aspirantes para contratación temporal. Las bases fijan 30 días naturales desde el día siguiente a la publicación en el BON, prorrogados al siguiente día hábil si el último es inhábil; no se calcula el último día absoluto. El euskera se valora como mérito. Cobertura de este proceso histórico exclusivamente.';
  call.topics=topics;call.syllabusUrl=ORBAIZETA_BASES;
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/202/16 · convocatoria, bases y 20 temas',url:ORBAIZETA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeOrbaizetaServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseOrbaizetaServices2025(await client.text(ORBAIZETA_BASES),now)];
}
