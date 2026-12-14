import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zamudio-administrativo-2022';
export const PAGE='https://www.zamudio.eus/es-ES/Ayuntamiento/empleo-publico/Paginas/concurso-oposicion.aspx';
const ROOT='https://www.zamudio.eus/es-ES/Ayuntamiento/empleo-publico/Documents/';
export const DOCUMENTS=[
  {url:ROOT+'20240221-anuncio-bob-bases-generales-concurso-oposicion-publicadas-cas.pdf',sha256:'5584d72b7eeed8d92d019fda8c991dc44e06290609dc6a2fbf2f5ec44f64ac5d',marker:'BOB-2022k248-(II-6320)',title:'BOB 248/2022 · bases generales',kind:'bases'},
  {url:ROOT+'20240221-anuncio-bob-convocatoria-bases-concurso-oposicion-administrativo-cas.pdf',sha256:'3dc1fe909a5a37d3646861b6a9b1dd7e654bbc09f443a64b73a40dc1975ba18c',marker:'BOB-2022k248-(II-6319)',title:'BOB 248/2022 · bases específicas y temario',kind:'bases'},
  {url:ROOT+'20240221-anuncio-bob-correccion-errores-convocatoria-administrativo-concurso-oposicion-cas.pdf',sha256:'4eeb64b417069e72910c29f181f2b7b0fa2aa031fb100f81e58d417bdad11c10',marker:'BOB-2023a128-(II-3105)',title:'BOB 128/2023 · primera corrección',kind:'bases'},
  {url:ROOT+'20240229-correccion-errores-admin-zamudio-cas.pdf',sha256:'23062af2c037adb2419e1acd26c096cac3408ed0e1cb54652b6b30112177d057',marker:'BOB-2024a039-(II-861)',title:'BOB 39/2024 · corrección del temario',kind:'bases'},
  {url:ROOT+'20240229-anuncio-boe-convocatoria-concurso-oposicion-zamudio.pdf',sha256:'fba728a90a46f4a90b4241e53200f5641a6ae406305062ec2736c1e71e9b6478',marker:'BOE-A-2024-3908',title:'BOE 53/2024 · anuncio de convocatoria',kind:'guia'}
] as const;

export function parseZamudioAdministrativo2022(pageHtml:string,documents:readonly {text:string;sha256:string}[],now:string):Call {
  const $=load(pageHtml);
  const page=clean($('#main-content').text());
  const links=new Set($('#main-content a[href]').toArray().map(element=>{
    const url=new URL($(element).attr('href')!,PAGE);
    if(url.protocol==='http:')url.protocol='https:';
    return url.href;
  }));
  if(!page.includes('Administrativo/a')||!page.includes('Fecha inicio: 01/03/2024')||!page.includes('Fecha fin: 02/04/2024')
    ||documents.length!==DOCUMENTS.length||DOCUMENTS.some((document,index)=>!links.has(document.url)
      ||documents[index].sha256!==document.sha256||!clean(documents[index].text).includes(document.marker))
    ||!clean(documents[1].text).includes('una plaza de Administrativo/a')
    ||!clean(documents[1].text).includes('subgrupo C1')
    ||!clean(documents[2].text).includes('Primera prueba')
    ||!clean(documents[3].text).includes('TEMARIO GENERAL')
    ||!clean(documents[4].text).includes('veinte días hábiles'))
    throw new Error('Zamudio Administrativo/a call or official documents changed');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'administrativo-estabilizacion-2022');
  call.title='Administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Zamudio';call.location='Zamudio';call.province='Bizkaia';
  call.category='Administración';call.group='C1';call.places=1;call.status='Cerrada';
  call.deadline='2024-04-02';
  call.syllabusUrl=DOCUMENTS[1].url;
  call.description='Una plaza de Administrativo/a C1 por concurso-oposición de turno libre en la estabilización de 2022. El BOE publicó la convocatoria el 29/02/2024 con veinte días hábiles desde el día siguiente. La página municipal indica inscripción del 01/03/2024 al 02/04/2024; el plazo está cerrado. Las bases específicas incluyen el temario, corregido en febrero de 2024. Consulta todos los documentos para los requisitos y el programa vigentes.';
  call.documents=DOCUMENTS.map((document,index)=>({title:document.title,url:document.url,kind:document.kind,checkedAt:now,sha256:documents[index].sha256}));
  call.sourceHash=hash(pageHtml+documents.map(document=>document.sha256).join(''));
  return callSchema.parse(call);
}

export async function scrapeZamudioAdministrativo2022(client:OfficialClient,now:string):Promise<Call[]> {
  const page=await client.text(PAGE);
  const documents=[];
  for(const document of DOCUMENTS)documents.push(await pdfText(client,document.url));
  return [parseZamudioAdministrativo2022(page,documents,now)];
}
