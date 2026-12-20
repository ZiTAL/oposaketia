import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='bunuel-services-2019';
export const BASES='https://www.bunuel.es/wp-content/uploads/2019/03/BASES-CONVOCATORIA-AYUNTAMIENTO.pdf';
const BASES_HASH='60bfc7b99c62679b6faa808b37094aab2284cd4e4a9644d8ca42b91e835c089a';

export function parseBunuelServices2019(pdf:string,sha256:string,now:string):Call {
  const text=clean(pdf);
  const syllabus=pdf.slice(pdf.indexOf('TEMARIO'))
    .replace(/M\.I\. Ayuntamiento de Buñuel CIF: P-3105700 C/g,'')
    .replace(/^\s*-{5,}\s*$/gm,'')
    .replace(/^\s*\d{1,2}\s*$/gm,'');
  const topicMatches=[...syllabus.matchAll(/^\s*(\d{1,2})\.-\s*(.*(?:\n(?!\s*\d{1,2}\.-)[^\n]*)*)/gm)];
  const topics=topicMatches.map(match=>clean(match[2]));
  if(sha256!==BASES_HASH
    ||!text.includes('Resolución nº 16/2019, de 22 de febrero')
    ||!text.includes('una plaza de empleado de servicios múltiples del Ayuntamiento de Buñuel')
    ||!text.includes('retribuciones correspondientes al nivel C')
    ||!text.includes('El régimen de jornada de trabajo será completa')
    ||!text.includes('título de Bachillerato, Formación Profesional de 2º grado o equivalente')
    ||!text.includes('carné de conducir, al menos de categoría B')
    ||!text.includes('plazo de 30 días naturales a contar desde el día siguiente al de la publicación de esta convocatoria en el Boletín Oficial de Navarra')
    ||topics.length!==26
    ||topicMatches.some((match,index)=>Number(match[1])!==index+1)
    ||!topics[0].startsWith('Municipio de Buñuel: calles')
    ||!topics[25].startsWith('Nociones Básicas de Gestión Forestal Integral'))
    throw new Error('Buñuelgo 2019ko deialdia edo oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Navarra');
  call.id=stableId(SOURCE,'resolution-16-2019');
  call.title='Empleado/a de servicios múltiples · 2019';
  call.organization='Ayuntamiento de Buñuel';call.location='Buñuel';call.province='Navarra';
  call.category='Servicios';call.group='C';call.places=1;
  call.educationText='Bachillerato, Formación Profesional de segundo grado o equivalente.';
  call.acceptedQualifications=['bachiller','fp-superior'];
  call.requirements=[call.educationText,'Carné de conducir de categoría B como mínimo.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial a jornada completa. Las bases fijan 30 días naturales desde el día siguiente a su publicación en el BON para solicitar. El plazo histórico está cerrado; no se calcula un último día absoluto. Cobertura exclusiva de este proceso municipal.';
  call.topics=topics;call.syllabusUrl=BASES;call.sourceHash=sha256;
  call.documents=[{title:'Resolución 16/2019 · convocatoria, bases y 26 temas',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeBunuelServices2019(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseBunuelServices2019(bases.text,bases.sha256,now)];
}
