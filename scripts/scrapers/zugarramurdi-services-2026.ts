import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,educationIds,pdfText,stableId} from './shared';

const SOURCE='zugarramurdi-services-2026';
export const NOTICE='https://www.zugarramurdi.es/2026/04/23/convocatoria-para-contratacion-temporal-de-una-persona-desempleada-para-puesto-de-peon-de-servicios-multiples/';
export const BASES='https://www.zugarramurdi.es/wp-content/uploads/sites/36/2026/04/ProtocoloZugarramurdi2026-def.pdf';
export const RESOLUTION='https://www.zugarramurdi.es/wp-content/uploads/sites/36/2026/04/Resolucion-No-10-de-22_04_2026-_Resolucion-alcaldia-Alkatearen-ebazpena_-SEGRA-122475.pdf';

export function parseZugarramurdiServices2026(noticeHtml:string,basesText:string,basesHash:string,resolutionText:string,resolutionHash:string,now:string):Call{
  const $=load(noticeHtml);
  const article=clean($('article').first().text());
  const links=$('article a[href]').toArray().map(node=>new URL($(node).attr('href')!,NOTICE).href.replace(/^http:/,'https:'));
  const bases=clean(basesText),resolution=clean(resolutionText);
  if(!article.includes('Convocatoria para contratación temporal de una persona desempleada para puesto de peón de servicios múltiples.')
    ||!article.includes('23 de junio de 2026, antes de las 14:00 horas')
    ||!links.includes(BASES)||!links.includes(RESOLUTION)
    ||!bases.includes('PROTOCOLO PARA LA CONTRATACIÓN DE UN/A EMPLEADO/A DE SERVICIOS MÚLTIPLES DEL AYUNTAMIENTO DE ZUGARRAMURDI')
    ||!bases.includes('OFERTA Nº 15/2026/001549')
    ||!bases.includes('Graduado escolar, FP1 o equivalente')
    ||!bases.includes('Euskera a nivel hablado')
    ||!bases.includes('permiso de conducir de categoría B')
    ||!bases.includes('Estar inscrito como demandante en el SNE')
    ||!bases.includes('05 de mayo de 2026')
    ||!resolution.includes('Contratación de un Empleado de Servicios Múltiples del Ayuntamiento de Zugarramurdi para el año 2026')
    ||!resolution.includes('Resolución Nº 10 de 22/04/2026'))
    throw new Error('Zugarramurdiko udal-iragarkia edo agiriak aldatu dira');

  const call=baseCall(SOURCE,NOTICE,now,'Navarra');
  call.id=stableId(SOURCE,'15/2026/001549');
  call.title='Peón/a de servicios múltiples · contratación temporal';
  call.organization='Ayuntamiento de Zugarramurdi';call.location='Zugarramurdi';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=1;
  call.educationText='Graduado escolar, FP1 o equivalente.';
  call.acceptedQualifications=educationIds(call.educationText);
  call.language=null;call.languageStatus='unknown';
  call.requirements=[call.educationText,'Euskera a nivel hablado.','Permiso de conducir de categoría B.','Inscripción como demandante en el Servicio Navarro de Empleo y selección en su sondeo.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Contratación temporal de una persona desempleada durante seis meses. El aviso municipal actualizado señala el 23/06/2026, mientras el protocolo PDF señala el 05/05/2026; no se fija una fecha única de cierre. El protocolo describe prueba de conocimiento y entrevista, pero no publica un temario enumerado. Solo se cubre este proceso histórico.';
  call.topics=[];call.syllabusUrl=null;
  call.sourceHash=hash(noticeHtml+basesHash+resolutionHash);
  call.documents=[
    {title:'Protocolo municipal 2026 · requisitos y selección',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
  ];
  return callSchema.parse(call);
}

export async function scrapeZugarramurdiServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const notice=await client.text(NOTICE);
  const bases=await pdfText(client,BASES);
  const resolution=await pdfText(client,RESOLUTION);
  return [parseZugarramurdiServices2026(notice,bases.text,bases.sha256,resolution.text,resolution.sha256,now)];
}
