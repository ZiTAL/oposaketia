import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ispaster-cleaner-2023';
export const INDEX='https://www.ispaster.net/es-ES/Tramites/Paginas/proceso-estabilizacion-empleo.aspx';
export const MUNICIPAL_BASES='https://www.bizkaia.eus/lehendakaritza/Bao_bob/2022/12/12/II-5353_cas.pdf';
export const SPECIFIC_BASES='https://www.euskadi.eus/contenidos/empleo_publico/ispaster_operario_limpieza/es_def/ISPASTER_OPERRIOLIMPIEZAESPECIFICASII-5353_cas.pdf';
export const BOE='https://www.boe.es/boe/dias/2023/06/19/pdfs/BOE-A-2023-14514.pdf';
const BASES_HASH='062ee1d96c4de74161ea278ed2183b8ccaf8ffcd791d168fe323e1b15c61ef74';
const BOE_HASH='f7bef786a7d7501ff5790c1e53dd41ab9e419d047c1cec0d726a0169187b1016';

export function parseIspasterCleaner2023(html:string,basesText:string,basesHash:string,boeText:string,boeHash:string,now:string):Call{
  const $=load(html);
  const panel=$('.accordion-panel').filter((_,node)=>/Operario\/a de limpieza/i.test(clean($(node).text()))).first();
  const links=panel.find('a[href]').toArray().map(node=>new URL($(node).attr('href')!,INDEX).href);
  const content=clean(panel.text());
  if(!panel.length||!content.includes('Fecha fin: 17/07/2023')||!content.includes('Turno libre - PL2P - 1')
    ||!links.includes(MUNICIPAL_BASES)||!links.includes(BOE)
    ||basesHash!==BASES_HASH||boeHash!==BOE_HASH
    ||!clean(basesText).includes('Ayuntamiento de Ispaster')
    ||!clean(basesText).includes('1 plaza de Operario de Limpieza')
    ||!clean(boeText).includes('Ayuntamiento de Ispaster (Bizkaia)')
    ||!clean(boeText).includes('Una plaza de Operario/a de limpieza'))
    throw new Error('Ispaster cleaner call or official documents changed');
  const call=baseCall(SOURCE,INDEX,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2023-14514-operario-limpieza');
  call.title='Operario/a de limpieza · estabilización 2023';
  call.organization='Ayuntamiento de Ispaster';call.location='Ispaster';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.status='Cerrada';call.deadline='2023-07-17';
  call.description='Proceso histórico de estabilización por concurso en turno libre. El portal municipal publica el fin de solicitudes el 17/07/2023. Consulta las bases específicas para requisitos y baremo. Este conector cubre sólo la plaza de limpieza de los tres procesos del portal.';
  call.documents=[
    {title:'Bases específicas · BOB 234/2022 (copia oficial Euskadi)',url:SPECIFIC_BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'Convocatoria · BOE-A-2023-14514',url:BOE,kind:'guia',checkedAt:now,sha256:boeHash},
  ];
  call.sourceHash=hash(html+basesHash+boeHash);
  return callSchema.parse(call);
}

export async function scrapeIspasterCleaner2023(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(INDEX);
  const bases=await pdfText(client,SPECIFIC_BASES);
  const boe=await pdfText(client,BOE);
  return [parseIspasterCleaner2023(html,bases.text,bases.sha256,boe.text,boe.sha256,now)];
}
