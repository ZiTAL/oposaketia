import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,linkList,pdfText,stableId} from './shared';

const SOURCE='arratzu-services-2025';
export const INDEX='https://www.arratzu.eus/es-ES/Ayuntamiento/Empleo-publico/Paginas/convocatorias-vigentes.aspx';
export const PAGE='https://www.arratzu.eus/es-ES/Ayuntamiento/Empleo-publico/Paginas/oficial-servicios-multiples.aspx';
export const BASES='https://www.arratzu.eus/es-ES/Ayuntamiento/Empleo-publico/oficial_servicios_multiples/20250129-correccion-errores-anuncio-convocatoria-bases-plaza-servicios-cas.pdf';

export function parseArratzuServices2025(index:string,page:string,now:string):Call{
  if(!linkList(load(index),'a[href]',INDEX).some(link=>link.url===PAGE&&link.title==='Oficial de servicios múltiples'))
    throw new Error('Arratzu services call is not in the municipal employment list');
  const $=load(page);
  if(clean($('h3.ms-WPTitle').first().text())!=='Oficial de servicios múltiples')
    throw new Error('Arratzu services page title changed');
  if(!linkList($,'td.CSPFileName a[href]',PAGE).some(link=>link.url===BASES))
    throw new Error('Arratzu corrected bases are missing');
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2025-849');
  call.title='Oficial de servicios múltiples';
  call.organization='Ayuntamiento de Arratzu';call.location='Arratzu';call.province='Bizkaia';
  call.category='Servicios';call.group='C2';call.places=1;
  call.deadline=null;call.status='Cerrada';
  call.description='Convocatoria de turno libre por concurso-oposición para una plaza laboral fija. El BOE publicó la convocatoria el 18 de enero de 2025; el plazo de quince días hábiles ya venció. La página municipal permanece bajo «Convocatorias vigentes», pero no acredita inscripción abierta. Consulta las bases corregidas para los requisitos y el programa.';
  call.documents=[{title:'Bases completas corregidas (BOB 3/2025)',url:BASES,kind:'bases',checkedAt:null,sha256:null}];
  call.sourceHash=hash(index+page);
  return callSchema.parse(call);
}

export async function scrapeArratzuServices2025(client:OfficialClient,now:string):Promise<Call[]>{
  const call=parseArratzuServices2025(await client.text(INDEX),await client.text(PAGE),now);
  const pdf=await pdfText(client,BASES);
  const content=clean(pdf.text);
  if(!content.includes('Ayuntamiento de Arratzu')||!content.includes('Corrección de errores en el anuncio de la convocatoria')||!content.includes('PLAZA DE OFICIAL')||!content.includes('SERVICIOS MULTIPLES DEL AYUNTAMEINTO DE ARRATZU'))
    throw new Error('Arratzu corrected bases identity changed');
  call.documents[0].checkedAt=now;call.documents[0].sha256=pdf.sha256;
  return [callSchema.parse(call)];
}
