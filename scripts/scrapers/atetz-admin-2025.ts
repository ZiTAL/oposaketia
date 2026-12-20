import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='atetz-admin-2025';
export const ATETZ_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/171/13';
const EDUCATION='título de Bachiller, Formación profesional de segundo grado o equivalente a alguno de los anteriores';

export function parseAtetzAdmin2025(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p').toArray().map(node=>clean($(node).text()));
  const text=paragraphs.join(' ');
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const end=paragraphs.indexOf('ANEXO III.–NORMAS DE GESTIÓN DE LAS LISTAS DE CONTRATACIÓN');
  const topics=annex<0||end<=annex?[]:paragraphs.slice(annex+1,end).filter(value=>/^\d+\.–/.test(value));
  if(clean($('p.a-denominacion').first().text())!=='ATETZ'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 171 - 28 de agosto de 2025')
    ||!text.includes('una plaza de oficial administrativo/a del Ayuntamiento de Atetz en régimen funcionarial')
    ||!text.includes('una plaza de puesto de trabajo de oficial administrativo/a, en régimen funcionarial y nivel C')
    ||!text.includes(EDUCATION)
    ||!text.includes('nivel C1 de euskera')
    ||!text.includes('en el plazo de veinte días naturales, contados a partir del siguiente al de publicación de esta convocatoria en el Boletín Oficial de Navarra')
    ||!paragraphs.includes('Código del anuncio: L2510921')
    ||topics.map(value=>Number(value.match(/^(\d+)\.–/)?.[1])).join(',')!==Array.from({length:14},(_,i)=>i+1).join(','))
    throw new Error('Atetzko 2025eko deialdia edo oinarriak aldatu dira');

  const call=baseCall(SOURCE,ATETZ_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2025-171-13');
  call.title='Oficial administrativo/a';
  call.organization='Ayuntamiento de Atetz';call.location='Atetz';call.province='Navarra';
  call.category='Administración';call.group='C';call.places=1;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=educationIds(EDUCATION);
  call.requirements=[call.educationText,'Acreditación de euskera C1 o titulación oficialmente equivalente.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial a jornada completa y constitución de una relación para provisión temporal. El BON 171/2025 fija veinte días naturales desde el día siguiente a su publicación para solicitar. Proceso histórico cerrado; no se calcula un último día absoluto ni se cubren otros procesos municipales.';
  call.topics=topics;call.syllabusUrl=ATETZ_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2025/171/13 · convocatoria, bases y 14 temas',url:ATETZ_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeAtetzAdmin2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseAtetzAdmin2025(await client.text(ATETZ_BASES),now)];
}
