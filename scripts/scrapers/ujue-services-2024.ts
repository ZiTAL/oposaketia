import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='ujue-services-2024';
export const BON='https://bon.navarra.es/es/anuncio/-/texto/2024/176/36';

export function parseUjueServices2024(html:string,now:string):Call{
  const $=load(html);
  const text=clean($('body').text());
  const heading=$('p').filter((_,element)=>clean($(element).text())==='ANEXO II.–TEMARIO').first();
  const topics:string[]=[];
  for(let element=heading.next();element.length;element=element.next()){
    const value=clean(element.text());
    if(value.startsWith('Nota: Todas las materias'))break;
    const match=value.match(/^(\d+)\.\s*[–-]\s*(.+)$/);
    if(match){
      if(Number(match[1])!==topics.length+1)throw new Error('Ujuéko gai-zerrenda ez dago ordenatuta');
      topics.push(match[2]);
    }
  }
  if(clean($('p.a-denominacion').first().text())!=='UJUÉ'
    ||!clean($('h2').first().text()).includes('BOLETÍN Nº 176 - 29 de agosto de 2024')
    ||!text.includes('El Pleno del ayuntamiento de Ujué / Uxue, en sesión celebrada el 1 de agosto de 2024')
    ||!text.includes('una plaza de empleado de servicios múltiples en régimen laboral fijo')
    ||!text.includes('servicios múltiples, grupo D')
    ||!text.includes('Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente')
    ||!text.includes('Hallarse en posesión del permiso de conducir B1')
    ||!text.includes('treinta días naturales contados a partir del siguiente al de la publicación')
    ||topics.length!==15
    ||!topics[0].startsWith('Reglas básicas de aritmética y geometría')
    ||!topics[14].startsWith('Seguridad vial: primeros auxilios'))
    throw new Error('Ujuéko 2024ko BON deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BON,now,'Navarra');
  call.id=stableId(SOURCE,'2024-176-36');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Ujué / Uxue';
  call.location='Ujué / Uxue';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Permiso de conducir B1.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza laboral fija. El BON 176/2024 establece treinta días naturales desde el día siguiente a su publicación para presentar solicitudes; no se calcula un último día absoluto. El permiso C y los títulos adicionales se valoran como méritos, no como requisitos. Convocatoria histórica cerrada; no acredita la cobertura completa del empleo municipal.';
  call.topics=topics;call.syllabusUrl=BON;call.sourceHash=hash(html);
  call.documents=[{title:'BON 2024/176/36 · convocatoria, bases y temario',url:BON,kind:'bases',checkedAt:now,sha256:hash(html)}];
  return callSchema.parse(call);
}

export async function scrapeUjueServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseUjueServices2024(await client.text(BON),now)];
}
