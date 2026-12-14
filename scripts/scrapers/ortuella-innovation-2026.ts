import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ortuella-innovation-2026';
export const ORTUELLA_INDEX='https://www.ortuella.eus/es-ES/Servicios/Trabajo/Paginas/OfertaPublicadeEmpleo.aspx';
export const ORTUELLA_DETAIL='https://www.ortuella.eus/es-ES/Servicios/Trabajo/Paginas/20261028-convocatoria-sistema-concurso-agente-innovacion-programa-temporal.aspx';
export const ORTUELLA_BASES='https://www.ortuella.eus/es-ES/Servicios/Trabajo/convocatoria_proceso_selectivo_seleccin_mediante e/20261026-bases-reguladoras-proceso-selectivo-agente-innovación.pdf';
const BASES_SHA256='f9a8fd0d18184437dbec271e39e987e1db7ed1ae52e5047ffa34938c557f553f';

export function parseOrtuellaInnovation2026(indexHtml:string,detailHtml:string,basesText:string,basesHash:string,now:string):Call{
  const index=load(indexHtml),detail=load(detailHtml);
  const listed=index('a[href]').toArray().some(node=>
    new URL(index(node).attr('href')!,ORTUELLA_INDEX).href===ORTUELLA_DETAIL
    &&/agente de innovación para la ejecución de programa temporal/i.test(clean(index(node).text())));
  const linked=detail('a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,ORTUELLA_DETAIL).href===new URL(ORTUELLA_BASES).href
    &&/Bases reguladoras proceso selectivo Agente de Innovación/i.test(clean(detail(node).text())));
  const body=clean(detail('body').text());
  const bases=clean(basesText);
  if(!listed||!linked||basesHash!==BASES_SHA256
    ||!/plazo de inscripción es desde el 24 de octubre hasta el 13 de noviembre de 2026, ambos inclusive/i.test(body)
    ||!bases.includes('BOB-2026a204-(II-5441)')
    ||!bases.includes('Ayuntamiento de Ortuella')
    ||!/selección, mediante el sistema de concurso, de un\/una funcionario\/a interino\/a, encuadrado en el subgrupo de titulación A2/i.test(bases))
    throw new Error('Ortuella innovation call or official bases changed');
  const call=baseCall(SOURCE,ORTUELLA_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'agente-innovacion-programa-temporal-2026');
  call.title='Agente de Innovación para programa temporal (2026)';
  call.organization='Ayuntamiento de Ortuella';call.location='Ortuella';call.province='Bizkaia';
  call.category='Administración';call.group='A2';call.places=1;
  call.status='Cerrada';call.deadline='2026-11-13';
  call.description='Selección por concurso de una persona funcionaria interina A2 para un programa temporal. La página municipal fija la inscripción del 24/10/2026 al 13/11/2026, ambos inclusive; el plazo está cerrado. Consulta las bases originales para la titulación, otros requisitos y la valoración de méritos.';
  call.documents=[{title:'Convocatoria y bases originales · BOB 204/2026',url:ORTUELLA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeOrtuellaInnovation2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(ORTUELLA_INDEX);
  const detail=await client.text(ORTUELLA_DETAIL);
  const bases=await pdfText(client,ORTUELLA_BASES);
  return [parseOrtuellaInnovation2026(index,detail,bases.text,bases.sha256,now)];
}
