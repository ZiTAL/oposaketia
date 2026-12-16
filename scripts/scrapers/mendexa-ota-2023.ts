import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='mendexa-ota-2023';
export const PAGE='https://www.mendexa.net/es-ES/Noticias/Paginas/20230403-contratacion-de-dos-trabajadores-de-ota-2023.aspx';
export const NOTICE='https://www.mendexa.net/es-ES/Noticias/Documents/20230403-ota-iragarkia.pdf';
const NOTICE_HASH='1cbe88c3adf9ce266db7de4a9c43d69a175054bdad634856ba94fb970236520b';

export function parseMendexaOta2023(html:string,noticeHash:string,now:string):Call{
  const $=load(html);
  const title=clean($('#titlenews h3').text());
  const date=clean($('.articleInfoBox .date').first().text());
  const body=$('.contentArticle').first();
  const bodyText=clean(body.text());
  const links=body.find('a[href]').toArray().map(node=>new URL($(node).attr('href')!,PAGE).href);
  if(title!=='Convocatoria para la contratación de dos trabajadores de OTA 2023'
    ||date!=='03/04/2023'
    ||!links.includes(NOTICE)
    ||noticeHash!==NOTICE_HASH)
    throw new Error('Mendexa OTA 2023 call or official notice changed');
  // The scanned one-page municipal notice was read visually and pinned by digest.
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2023-ota-two-summer-workers');
  call.title='Dos trabajadores de OTA-TAO · verano 2023';
  call.organization='Ayuntamiento de Mendexa';call.location='Mendexa';call.province='Bizkaia';
  call.places=2;call.category='Servicios';call.status='Cerrada';call.deadline='2023-04-25';
  call.educationText='El anuncio municipal exige graduado escolar, bachillerato elemental, FP de primer grado o título equivalente, y conocimiento de euskera sin nivel indicado.';
  call.description='Contratación temporal del 1 de junio al 30 de septiembre de 2023. Solicitudes del 1 al 25 de abril de 2023. Se valoran las cargas familiares y los idiomas distintos del euskera; la selección consiste en valoración de currículum y entrevista. No publica temario.';
  call.documents=[{title:'Anuncio municipal · OTA-TAO 2023',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash}];
  call.sourceHash=hash(title+date+bodyText+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeMendexaOta2023(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const notice=(await client.get(NOTICE)).body;
  if(!notice.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Mendexa OTA 2023 notice is not a PDF');
  return [parseMendexaOta2023(html,hash(notice),now)];
}
