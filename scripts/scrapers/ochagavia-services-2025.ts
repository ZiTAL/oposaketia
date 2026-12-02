import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

export const OCHAGAVIA_BASES='https://bon.navarra.es/es/anuncio/-/texto/2025/227/17';
export const OCHAGAVIA_RESULT='https://www.ochagavia.com/propuesta-de-nombramiento-empleado-a-de-servicios-multiples/';
const RESULT_PDF='https://www.ochagavia.com/wp-content/uploads/2026/06/propuesta-nombramiento.pdf';

export function parseOchagaviaServices2025(bases:string,result:string,now:string):Call{
  const bon=load(bases),municipal=load(result);
  const issuer=clean(bon('p.a-denominacion').first().text());
  const title=clean(bon('p.a-titulo').first().text());
  const heading=bon('h2').toArray().map(node=>clean(bon(node).text())).find(value=>value.startsWith('BOLETÍN Nº'))??'';
  const paragraphs=bon('p').toArray().map(node=>clean(bon(node).text())).filter(Boolean);
  const annex=paragraphs.indexOf('ANEXO II.–TEMARIO');
  const topics=annex<0?[]:paragraphs.slice(annex+1).filter(value=>/^\d{1,2}\.–/.test(value));
  const numbers=topics.map(value=>Number(value.match(/^(\d{1,2})/)?.[1]));
  const resultTitle=clean(municipal('h1.entry-title').first().text());
  if(issuer!=='OCHAGAVÍA'
    ||!title.includes('régimen funcionarial, del puesto de trabajo de empleado de servicios múltiples')
    ||!heading.includes('227 - 13 de noviembre de 2025')
    ||!paragraphs.some(value=>value.includes('un puesto de empleado de servicios múltiples del Ayuntamiento de Ochagavía / Otsagabia'))
    ||!paragraphs.some(value=>value.includes('retribuciones correspondientes al nivel D'))
    ||!paragraphs.some(value=>value.includes('perfil lingüístico preceptivo en euskera: nivel B2'))
    ||!paragraphs.some(value=>value.includes('título de Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente'))
    ||!paragraphs.some(value=>value.includes('carné de conducir, al menos de categoría B'))
    ||!paragraphs.some(value=>value.includes('plazo de 20 días naturales a contar desde el día siguiente'))
    ||numbers.join(',')!==Array.from({length:15},(_,index)=>index+1).join(',')
    ||resultTitle!=='Propuesta de nombramiento empleado/a de servicios múltiples'
    ||!municipal(`.entry-content a[href="${RESULT_PDF}"]`).length)
    throw new Error('Otsagabiko deialdia, emaitza edo 15 gaiak aldatu dira');

  const call=baseCall('ochagavia-services-2025',OCHAGAVIA_BASES,now,'Navarra');
  call.id=stableId('ochagavia-services-2025','2025-227-17');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Ochagavía / Otsagabia';
  call.location='Ochagavía / Otsagabia';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en ESO, Graduado Escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Euskera B2.','Permiso de conducir de categoría B.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Concurso-oposición de una plaza funcionarial y lista para contrataciones temporales. Las bases del BON 227/2025 establecen 20 días naturales para presentar instancias; no se calcula el último día absoluto. La propuesta de nombramiento publicada por el Ayuntamiento el 15/06/2026 confirma que el proceso ya superó la admisión. Cobertura de este proceso histórico, no de todas las convocatorias municipales.';
  call.topics=topics;call.syllabusUrl=OCHAGAVIA_BASES;
  call.sourceHash=hash(bases+result);
  call.documents=[{title:'BON 2025/227/17 · convocatoria, bases y 15 temas',url:OCHAGAVIA_BASES,kind:'bases',checkedAt:now,sha256:hash(bases)}];
  return callSchema.parse(call);
}

export async function scrapeOchagaviaServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  return [parseOchagaviaServices2025(await client.text(OCHAGAVIA_BASES),await client.text(OCHAGAVIA_RESULT),now)];
}
