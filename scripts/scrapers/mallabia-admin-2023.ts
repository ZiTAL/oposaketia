import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='mallabia-admin-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/mallabia_administrativo/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/mallabia_administrativo/es_def/adjuntos/BASES-Mallabia.pdf';
const BASES_HASH='cc126755fd740c14e377ddafffc93b6ba28a6833bd1a15f289ebc66ab1ba7d76';

export function parseMallabiaAdmin2023(html:string,text:string,sha256:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(text);
  if(!linked||!page.includes('administrativo/a')||!page.includes('21/04/2023')
    ||!page.includes('22/05/2023')||!page.includes('Plaza 3 Administrativo contabilidad')
    ||sha256!==BASES_HASH||!bases.includes('BOB-2022a241-(II-5659)')
    ||!bases.includes('Se convocan 3 plazas de la subescala Administrativa')
    ||!bases.includes('Bachiller Superior o equivalente')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Mallabiako 2023ko administrari-deialdia berrikusi behar da');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-2023');
  call.title='Administrativo/a · estabilización';
  call.organization='Ayuntamiento de Mallabia';call.location='Mallabia';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=3;
  call.educationText='Bachiller Superior o equivalente.';
  call.acceptedQualifications=['bachiller'];
  call.requirements=[call.educationText,'Los puestos tienen perfiles lingüísticos preceptivos 2, 3 y 2, respectivamente; consultar las bases para cada plaza.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Tres plazas funcionariales por concurso excepcional de estabilización: dos de jornada completa y una de contabilidad al 16%. La ficha de Euskadi indica fin de solicitudes el 22/05/2023, mientras que la página municipal indica 19/05/2023; no se fija una fecha absoluta por la discrepancia. No hay temario de examen. Proceso histórico cerrado; no cubre las demás convocatorias municipales ni vacantes actuales.';
  call.documents=[{title:'BOB 241/2022 · bases generales y específicas (II-5659)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeMallabiaAdmin2023(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseMallabiaAdmin2023(html,bases.text,bases.sha256,now)];
}
