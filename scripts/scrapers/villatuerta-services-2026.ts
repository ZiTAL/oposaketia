import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,stableId} from './shared';

const SOURCE='villatuerta-services-2026';
export const VILLATUERTA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2026/143/42';

export function parseVillatuertaServices2026(html:string,now:string):Call{
  const $=load(html);
  const paragraphs=$('p[class^="foral-"]').map((_,node)=>clean($(node).text())).get();
  const text=paragraphs.join('\n');
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^\d+\.\u2013/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^(\d+)/)?.[1]));
  const education='Bachillerato, Formación Profesional de segundo grado o equivalente';
  if(clean($('p.a-denominacion').first().text())!=='VILLATUERTA'
    ||!clean($('p.a-titulo').first().text()).startsWith('Concurso-oposición de una plaza de empleado/a de servicios múltiples')
    ||!$('h2').map((_,node)=>clean($(node).text())).get().some(value=>value.includes('BOLETÍN Nº 143 - 23 de julio de 2026'))
    ||!text.includes('Resolución de Alcaldía número 103/2026, de 25 de junio de 2026')
    ||!text.includes('una plaza del puesto de trabajo de empleado/a de servicios múltiples, en régimen funcionarial, nivel C, al servicio del Ayuntamiento de Villatuerta, a jornada completa')
    ||!text.includes(education)
    ||!text.includes('d) Permiso de conducir B.')
    ||!text.includes('en el plazo de treinta días naturales, contados a partir del siguiente al de publicación de esta convocatoria en el Boletín Oficial de Navarra')
    ||!$('p').toArray().some(node=>clean($(node).text())==='Código del anuncio: L2609267')
    ||numbers.join(',')!==Array.from({length:14},(_,i)=>i+1).join(','))
    throw new Error('Villatuertako 2026ko deialdia, oinarriak edo 14 gaiak aldatu dira');

  const call=baseCall(SOURCE,VILLATUERTA_BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2026-143-42');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Villatuerta';
  call.location='Villatuerta';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText=education+'.';call.acceptedQualifications=educationIds(education);
  call.requirements=[call.educationText,'Permiso de conducir B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial a jornada completa. El BON 143/2026 fija treinta días naturales desde el día siguiente a su publicación para solicitar. El plazo histórico está cerrado; no se calcula un último día absoluto. Las bases prevén una relación de aspirantes para provisión temporal. Cobertura exclusiva de este proceso.';
  call.topics=topics;call.syllabusUrl=VILLATUERTA_BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2026/143/42 · convocatoria, bases y 14 temas',url:VILLATUERTA_BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeVillatuertaServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseVillatuertaServices2026(await client.text(VILLATUERTA_BASES),now)];
}
