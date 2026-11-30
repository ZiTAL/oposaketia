import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

export const FONTELLAS_PAGE='https://www.fontellas.es/contratacion-empleado-servicios-multiples-agosto-2026/';
export const FONTELLAS_BASES='https://www.fontellas.es/wp-content/uploads/2026/08/Resolucion-de-Alcaldia-30-206-bases-contratacion-personal-servcios-multiples-brigada-municipal-por-acumulacion-de-trabajo.pdf';

export function parseFontellasServices(page:string,pdf:string,sha256:string,now:string):Call{
  const $=load(page);
  const text=clean(pdf);
  const linked=$('a[href]').toArray().some(node=>{
    const raw=$(node).attr('href');
    if(!raw)return false;
    const url=new URL(raw,FONTELLAS_PAGE);
    return url.hostname==='www.fontellas.es' && url.pathname===new URL(FONTELLAS_BASES).pathname;
  });
  if(!linked
    ||!clean($('body').text()).includes('Convocatoria para la Contratación Temporal de un empleado de Servicios Múltiples para la Brigada Municipal')
    ||!text.includes('RESOLUCION DE ALCALDIA 30/2026')
    ||!text.includes('la contratación temporal de un empleado de servicios múltiples, nivel E, en régimen laboral, al servicio del Ayuntamiento de Fontellas')
    ||!text.includes('título de certificado de escolaridad o equivalente')
    ||!text.includes('No hallarse inhabilitado ni suspendido para el ejercicio de funciones públicas')
    ||!text.includes('miércoles 19/08/2026 (incluido)')
    ||!text.includes('Se valorarán los servicios prestados por cuenta ajena como trabajador de servicios múltiples')
    ||!text.includes('Fontellas, a 17 de agosto de 2026'))
    throw new Error('Fontellasko 2026ko udal-deialdia edo oinarriak aldatu dira');

  const call=baseCall('fontellas-services-2026',FONTELLAS_PAGE,now,'Navarra');
  call.id=stableId('fontellas-services-2026','resolucion-30-2026');
  call.title='Empleado/a de servicios múltiples · brigada municipal';
  call.organization='Ayuntamiento de Fontellas';call.location='Fontellas';call.province='Navarra';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Nacionalidad española, de otro Estado miembro de la UE o de un Estado amparado por los tratados aplicables, en los términos de las bases.','Edad mínima de 16 años y capacidad física y psíquica para el puesto.','No estar inhabilitado o suspendido para funciones públicas ni separado de una Administración pública.'];
  call.language=null;call.languageStatus='unknown';call.deadline='2026-08-19';call.status='Cerrada';
  call.description='Contratación temporal por acumulación de trabajo, prevista entre el 20/08/2026 y el 31/10/2026. La selección valora experiencia en servicios múltiples; las bases no publican temario de examen. Plazo de solicitud finalizado a las 14:00 del 19/08/2026.';
  call.topics=[];call.syllabusUrl=null;call.sourceHash=hash(page+sha256);
  call.documents=[{title:'Resolución de Alcaldía 30/2026 · bases',url:FONTELLAS_BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeFontellasServices(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(FONTELLAS_PAGE);
  const pdf=await pdfText(client,FONTELLAS_BASES);
  return [parseFontellasServices(page,pdf.text,pdf.sha256,now)];
}
