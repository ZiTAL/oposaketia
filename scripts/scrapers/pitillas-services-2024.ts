import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='pitillas-services-2024';
export const PAGE='https://www.pitillas.es/portal/seccion.aspx?N=290';
export const BASES='https://www.pitillas.es/docs/Pdfs/20240425_Otros_Bases_Bases_contratacion_de_empleado_servicios_multiples.pdf';
const BASES_HASH='5642cba06b3e81a317b9d80387f8d433aa39e0b2be156f3582c91af62ce2918d';

export function parsePitillasServices2024(html:string,basesText:string,basesHash:string,now:string):Call{
  const $=load(html);
  const article=$('article.hentry').filter((_,node)=>$(node).find(`a[href="${new URL(BASES).pathname}"]`).length>0).first();
  const page=clean(article.text()),bases=clean(basesText);
  if(!article.length||!page.includes('al servicio del ayuntamiento de Pitillas')
    ||basesHash!==BASES_HASH
    ||!bases.includes('Bases aprobadas por Resolución de Alcaldia 31/2024 del 25/4/2024')
    ||!bases.includes('AL SERVICIO DEL AYUNTAMIENTO DE PITILLAS')
    ||!bases.includes('contratación temporal de una plaza de operario de servicios múltiples')
    ||!bases.includes('Graduado en E.S.O., Graduado escolar, Formación Profesional de primer grado o equivalente')
    ||!bases.includes('Hallarse en posesión del permiso de conducir B')
    ||!bases.includes('documento de alta y renovación de demanda de empleo o documento de mejora de empleo (DARDE)')
    ||!bases.includes('17/5/2024 a las 23:59 horas')
    ||!bases.includes('ANEXO II TEMARIO'))
    throw new Error('Pitillasko 2024ko zerbitzu anitzeko oinarriak aldatu dira');
  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'2024-operario-servicios-multiples');
  call.title='Operario/a de servicios múltiples · contratación temporal';
  call.organization='Ayuntamiento de Pitillas';call.location='Pitillas';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado en E.S.O., Graduado escolar, Formación Profesional de primer grado o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.requirements=[call.educationText,'Alta o mejora de empleo (DARDE).','Permiso de conducir B.'];
  call.deadline='2024-05-17';call.status='Cerrada';
  call.description='Convocatoria de 2024 para una contratación temporal y una relación de aspirantes. Las bases municipales fijan el plazo hasta el 17 de mayo de 2024 a las 23:59 y contienen 16 temas en el anexo II. El proceso tiene documentos de tribunal posteriores; no representa una inscripción abierta.';
  call.syllabusUrl=BASES;call.sourceHash=hash(html+BASES_HASH);
  call.documents=[{title:'Bases firmadas y anexo II · Resolución 31/2024',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH}];
  return callSchema.parse(call);
}

export async function scrapePitillasServices2024(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parsePitillasServices2024(html,bases.text,bases.sha256,now)];
}
