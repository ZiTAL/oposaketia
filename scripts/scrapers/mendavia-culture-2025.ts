import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,extractTopics,pdfText,stableId} from './shared';

const SOURCE='mendavia-culture-2025';
export const PAGE='https://www.mendavia.es/transparencia/informacion-institucional-cargos-electos-y-personal-del-ayuntamiento/';
export const BASES='https://www.mendavia.es/wp-content/uploads/sites/53/2025/03/CONVOCATORIA-PLAZA-TECNICO-cultura.pdf';
const BASES_HASH='110fa6c25bae85e0c625755be0f33465234589c05002a9c5fe4132b810338416';

export function parseMendaviaCulture2025(html:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html);
  const heading=$('strong').filter((_,element)=>clean($(element).text())==='CONVOCATORIAS PÚBLICAS DE EMPLEO').first();
  const item=heading.closest('p').nextAll('ol,ul').first().find('li').filter((_,element)=>
    clean($(element).text()).includes('Convocatoria para la provisión de una plaza de técnico de cultura con funciones de técnico/a de deporte')).first();
  const links=new Set(item.find('a[href]').toArray().map(element=>{
    const url=new URL($(element).attr('href')!,PAGE);url.protocol='https:';return url.href;
  }));
  const bases=clean(basesText);
  if(!item.length||!clean(item.text()).includes('Acta Tribunal calificador méritos fase concurso técnico cultura')
    ||!links.has(BASES)||basesHash!==BASES_HASH
    ||!bases.includes('al servicio del Ayuntamiento de Mendavia')
    ||!bases.includes('un título de Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente')
    ||!bases.includes('permiso de conducir de clase B1')
    ||!bases.includes('ANEXO II.–TEMARIO'))
    throw new Error('Mendaviako 2025eko kultura-teknikariaren deialdia edo oinarriak aldatu dira');
  const topics=extractTopics(basesText);
  if(topics.length!==24)throw new Error('Mendaviako gai-zerrenda berrikusi behar da');
  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2025-tecnico-cultura-deporte');
  call.title='Técnico/a de cultura con funciones de técnico/a de deporte';
  call.organization='Ayuntamiento de Mendavia';call.location='Mendavia';call.province='Navarra';
  call.category='Servicios';call.group='B';call.places=1;
  call.educationText='Diplomatura o Grado Universitario, Ingeniería Técnica, Arquitectura Técnica o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Permiso de conducir de clase B1.'];
  call.status='Cerrada';call.deadline=null;
  call.description='Convocatoria de 2025 para una plaza laboral fija, modalidad de contrato de relevo, mediante concurso-oposición. Las bases fijan treinta días naturales desde la publicación en el BON, con prórroga si el final cae en día inhábil; no se calcula una fecha absoluta. La página municipal publica fases posteriores de la selección.';
  call.topics=topics;call.syllabusUrl=BASES;
  call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Bases y anexo II del técnico de cultura · 2025',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapeMendaviaCulture2025(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseMendaviaCulture2025(html,bases.text,bases.sha256,now)];
}
