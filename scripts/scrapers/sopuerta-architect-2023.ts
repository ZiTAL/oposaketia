import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='sopuerta-architect-2023';
export const PAGE='https://www.euskadi.eus/web01-sedeopec/es/contenidos/empleo_publico/sopuerta_arquitec/es_def/index.shtml';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/sopuerta_arquitec/es_def/adjuntos/Sopuerta_cas.pdf';
const BASES_SHA256='47280e61b9cad6781b4659a3f01dae5c2851e82121be37b0c22477daa8a3b435';

export function parseSopuertaArchitect2023(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const links=new Set($('a[href]').toArray().map(element=>new URL($(element).attr('href')!,PAGE).href));
  const bases=clean(basesText);
  if(!page.includes('Ayuntamiento de Sopuerta')||!page.includes('Arquitecto/a Técnico/a')
    ||!page.includes('17/05/2023')||!page.includes('13/06/2023')||!links.has(BASES)
    ||basesHash!==BASES_SHA256||!bases.includes('BOB-2022i248-(II-6327)')
    ||!bases.includes('Se convoca 1 plaza de personal laboral, categoría profesional de Arquitecto Técnico')
    ||!bases.includes('El sistema de selección será el de concurso'))
    throw new Error('Sopuerta architect call or official bases changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'architect-2023');
  call.title='Arquitecto/a técnico/a · estabilización 2023';
  call.organization='Ayuntamiento de Sopuerta';call.location='Sopuerta';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=1;
  call.deadline='2023-06-13';call.status='Cerrada';
  call.description='Una plaza histórica de arquitecto/a técnico/a por turno libre y concurso de méritos. Las bases la califican como personal laboral, mientras la ficha de Euskadi indica personal funcionario; no se importa la clase de empleo. El plazo cerró en 2023. Esta fuente no cubre las demás convocatorias municipales.';
  call.documents=[{title:'BOB 248/2022 · bases generales y específicas (II-6327)',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(basesHash);
  return callSchema.parse(call);
}

export async function scrapeSopuertaArchitect2023(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseSopuertaArchitect2023(html,bases.text,bases.sha256,now)];
}
