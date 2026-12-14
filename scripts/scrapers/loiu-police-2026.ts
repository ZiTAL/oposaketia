import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='loiu-police-2026';
export const PAGE='https://www.euskadi.eus/contenidos/empleo_publico/ope_2026_avpe_conjunta7/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/ope_2026_avpe_conjunta7/es_def/Bases-gastelaniaz.pdf';
const BASES_SHA256='6b7ef7b3492b29fdc98f0e123802a758cbaff21bf598cf06d9c58d18eb92c67a';

export function parseLoiuPolice2026(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html),page=clean($('body').text()),bases=clean(basesText);
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const loiuRow=bases.match(/\bLoiu\s+2\s+([\s\S]{0,800}?)\bMungia\s+\d+\b/)?.[1]??'';
  if(!linked||!page.includes('593. (430 Ertzaintza y 163 Policía Local)')
    ||!page.includes('26 de noviembre de 2026')||basesHash!==BASES_SHA256
    ||!bases.includes('2026/4557')||!bases.includes('jueves 29 de octubre de 2026')
    ||!loiuRow.includes('Clase Policía Municipal')||!loiuRow.includes('Subgrupo C1')
    ||!loiuRow.includes('Perfil lingüístico 2 de la administración (euskera), con fecha de preceptividad vencida'))
    throw new Error('Loiu police call or official joint bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'policia-local-conjunta-7-2026');
  call.title='Agente de Policía Local · convocatoria conjunta 7';
  call.organization='Ayuntamiento de Loiu';call.location='Loiu';call.province='Bizkaia';
  call.category='Servicios';call.group='C1';call.places=2;
  call.educationText='Título de Bachiller o equivalente, o cualquier otro de nivel superior, según la ficha oficial de la convocatoria conjunta.';
  call.requirements=['Perfil lingüístico 2 de la administración (euskera), con fecha de preceptividad vencida para las dos plazas de Loiu. Consulta las bases para los demás requisitos y permisos de conducción.'];
  call.deadline='2026-11-26';call.status='Cerrada';
  call.description='Dos plazas de Policía Local de Loiu en la séptima convocatoria conjunta de la Academia Vasca de Policía y Emergencias, por concurso-oposición libre. El plazo de inscripción terminó el 26/11/2026. La convocatoria también incluye plazas de otros cuerpos y municipios, que este registro no representa.';
  call.documents=[{title:'BOPV 207/2026 · convocatoria conjunta y bases (2026/4557)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeLoiuPolice2026(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE),bases=await pdfText(client,BASES);
  return [parseLoiuPolice2026(html,bases.text,bases.sha256,now)];
}
