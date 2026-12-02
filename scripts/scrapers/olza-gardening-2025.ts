import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const OLZA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/159/10';

export function parseOlzaGardening2025(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text())).filter(Boolean);
  const issuer=clean($('p.a-denominacion').first().text());
  const heading=$('h2').toArray().map(node=>clean($(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^\d{1,2}\. /.test(value));
  const numbers=topics.map(value=>Number(value.match(/^(\d{1,2})/)?.[1]));
  if(issuer!=='CENDEA DE OLZA'
    ||!heading.includes('159 - 11 de agosto de 2025')
    ||!paragraphs.some(value=>value.includes('una plaza del puesto de trabajo de servicios múltiples-jardinería al servicio del Ayuntamiento de Cendea de Olza / Oltza Zendea, en régimen laboral fijo'))
    ||!paragraphs.some(value=>value.includes('por turno libre'))
    ||!paragraphs.some(value=>value.includes('encuadrado en el nivel o grupo D'))
    ||!paragraphs.some(value=>value.includes('título de graduado en E.S.O., Graduado Escolar, Formación Profesional de Grado Medio o equivalente'))
    ||!paragraphs.some(value=>value.includes('permiso de conducir vehículos de la clase B'))
    ||!paragraphs.some(value=>value.includes('20 días naturales contados a partir del día siguiente'))
    ||numbers.join(',')!=='1,2,3,4,5,6,7,8,9,10')
    throw new Error('Oltzako 2025eko deialdia edo oinarriak aldatu dira');

  const call=baseCall('olza-gardening-2025',OLZA_BASES,now,'Navarra');
  call.id=stableId('olza-gardening-2025','2025-159-10');
  call.title='Peón/a de servicios múltiples-jardinería';
  call.organization='Ayuntamiento de Cendea de Olza / Oltza Zendea';
  call.location='Cendea de Olza / Oltza Zendea';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de Grado Medio o equivalente.';
  call.requirements=[call.educationText,'Permiso de conducir de clase B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza laboral fija, por turno libre, y listas de contratación temporal. Las bases fijan 20 días naturales desde el día siguiente a la publicación en el BON; no se calcula el último día absoluto. El euskera se valora como mérito, no como requisito. Cobertura de este proceso histórico exclusivamente.';
  call.topics=topics;call.syllabusUrl=OLZA_BASES;
  call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/159/10 · convocatoria, bases y 10 temas',url:OLZA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeOlzaGardening2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseOlzaGardening2025(await client.text(OLZA_BASES),now)];
}
