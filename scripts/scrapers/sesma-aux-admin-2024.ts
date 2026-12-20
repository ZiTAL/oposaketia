import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='sesma-aux-admin-2024';
export const BASES='https://bon.navarra.es/es/anuncio/-/texto/2024/29/35';
const EDUCATION='Graduado Escolar, Formación Profesional de Primer Grado o equivalente';

export function parseSesmaAuxAdmin2024(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const heading=$('p').filter((_,element)=>clean($(element).text())==='ANEXO II.–TEMARIO').first();
  const topics:string[]=[];
  for(let element=heading.next();element.length;element=element.next()){
    const value=clean(element.text());
    const match=value.match(/^(\d+)\.\s*[–-]\s*(.+)$/);
    if(!match)break;
    if(Number(match[1])!==topics.length+1)throw new Error('Sesma 2024 syllabus numbering changed');
    topics.push(match[2]);
  }
  if(clean($('p.a-denominacion').first().text())!=='SESMA'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 29 - 8 de febrero de 2024')
    ||!text.includes('Resolución número 394, de 23 de noviembre de 2023')
    ||!text.includes('relación de aspirantes a desempeñar el puesto de auxiliar administrativo al servicio del Ayuntamiento de Sesma')
    ||!text.includes('Las plazas estarán dotadas con las retribuciones del nivel D')
    ||!text.includes(EDUCATION)
    ||!text.includes('El plazo de presentación de solicitudes será de 15 días naturales')
    ||topics.length!==8
    ||!topics[0].startsWith('La Ley 39/2015')
    ||!topics[7].startsWith('Ley Foral 2/1995'))
    throw new Error('Sesmako 2024ko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'2024-29-35');
  call.title='Auxiliar administrativo/a · contratación temporal';
  call.organization='Ayuntamiento de Sesma';
  call.location='Sesma';call.province='Navarra';
  call.category='Administración';call.group='D';call.places=null;
  call.educationText=EDUCATION+'.';call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText];
  call.deadline=null;call.status='Cerrada';
  call.description='Relación de aspirantes para cubrir necesidades temporales del Ayuntamiento de Sesma. El BON 29/2024 publicó las bases y fijó 15 días naturales desde el día siguiente a su publicación para solicitar; el plazo de inscripción ya concluyó y no se calcula un último día absoluto. No se anuncia un número fijo de plazas. Este proceso histórico no acredita la cobertura completa del empleo municipal.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2024/29/35 · convocatoria, bases y temario',url:BASES,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeSesmaAuxAdmin2024(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseSesmaAuxAdmin2024(await client.text(BASES),now)];
}
