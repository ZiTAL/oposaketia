import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='menaka-stabilization-2023';
const ROOT='https://www.xn--meaka-pta.eus/es-ES/Tramites/Paginas/';
export const INDEX=ROOT+'proceso-estabilizacion-empleo.aspx';
export const BOE='https://boe.es/boe/dias/2023/03/27/pdfs/BOE-A-2023-7814.pdf';
const BOE_SHA256='96023d57b06cc8c43774999d1ff89a39994a9daccedc9119568a1438fb434cad';
const PROCESSES=[
  {slug:'ope-auxiliar-administrativo.aspx',title:'Auxiliar administrativo/a',boeTitle:'Una plaza de Auxiliar Administrativo',category:'Administración' as const,profile:'PL2P'},
  {slug:'ope-auxiliar-bibliotecario.aspx',title:'Auxiliar bibliotecario/a',boeTitle:'Una plaza de Auxiliar de Biblioteca',category:'Administración' as const,profile:'PL2NP'},
  {slug:'ope-operario-servicios-multiples.aspx',title:'Empleado/a Servicios Múltiples',boeTitle:'Una plaza de Empleado de Servicios Múltiples',category:'Servicios' as const,profile:'PL1NP'},
];

export function parseMenakaStabilization2023(indexHtml:string,pages:string[],boeText:string,boeHash:string,now:string):Call[]{
  const index=load(indexHtml);
  const indexText=clean(index('body').text());
  const notice=clean(boeText);
  const linked=index('a[href]').toArray().map(node=>new URL(index(node).attr('href')!,INDEX).href);
  if(pages.length!==PROCESSES.length||boeHash!==BOE_SHA256
    ||!indexText.includes('Proceso de Estabilización de Empleo')
    ||!indexText.includes('Listado de plazas')
    ||!linked.includes(BOE)
    ||!notice.includes('Ayuntamiento de Meñaka (Bizkaia)')
    ||!notice.includes('BOE-A-2023-7814')
    ||!notice.includes('sistema de concurso')
    ||!notice.includes('veinte días hábiles'))
    throw new Error('Review Meñaka 2023 stabilization source and BOE notice');

  return PROCESSES.map((process,i)=>{
    const url=ROOT+process.slug;
    const $=load(pages[i]);
    const title=clean($('title').text());
    const body=clean($('body').text());
    const links=$('a[href]').toArray().map(node=>new URL($(node).attr('href')!,url).href);
    if(!linked.includes(url)||!title.includes(process.title)||!body.includes('Turno libre')
      ||!body.includes(process.profile)||!body.includes('Fecha inicio: 28/03/2023')
      ||!body.includes('Fecha fin: 27/04/2023')||!links.includes(BOE)
      ||!notice.includes(process.boeTitle))
      throw new Error(`Review Meñaka process: ${process.slug}`);
    const call=baseCall(SOURCE,url,now,'Euskadi');
    call.id=stableId(SOURCE,process.slug);
    call.title=process.title+' · estabilización 2023';
    call.organization='Ayuntamiento de Meñaka';call.location='Meñaka';call.province='Bizkaia';
    call.places=1;call.category=process.category;call.status='Cerrada';call.deadline='2023-04-27';
    call.educationText='La titulación de acceso no se ha verificado en las bases oficiales; consulta las bases del BOB.';
    call.requirements=['Consulta las bases oficiales del BOB para los requisitos de acceso y el perfil lingüístico.'];
    call.description=`Plaza de turno libre por concurso de méritos en el proceso extraordinario de estabilización. La página municipal indica ${process.profile} y solicitudes del 28/03/2023 al 27/04/2023. El BOE confirma la convocatoria; las bases y su corrección enlazadas al BOB devolvieron HTML de control de acceso en esta revisión. No se extraen requisitos ni temario de esos documentos. Proceso histórico cerrado; no acredita vacantes actuales.`;
    call.documents=[{title:'BOE-A-2023-7814 · convocatoria de tres plazas',url:BOE,kind:'bases',checkedAt:now,sha256:boeHash}];
    call.sourceHash=hash(title+body+boeHash);
    return callSchema.parse(call);
  });
}

export async function scrapeMenakaStabilization2023(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(INDEX);
  const pages=await Promise.all(PROCESSES.map(process=>client.text(ROOT+process.slug)));
  const boe=await pdfText(client,BOE);
  return parseMenakaStabilization2023(index,pages,boe.text,boe.sha256,now);
}
