import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='mendexa-ota-2026';
export const PAGE='https://www.mendexa.net/es-ES/Noticias/Paginas/20260331-taoko-langile-bi-kontratatzeko-deialdia.aspx';
export const NOTICE='https://www.mendexa.net/es-ES/Noticias/Documents/20260331-tao-iragarkia.pdf';
const NOTICE_HASH='d592cb5b28380d3d1a65a3b4db56925bc518b68beeb0a85200dba47a11fc5437';

export function parseMendexaOta2026(html:string,notice:Buffer,now:string):Call{
  const $=load(html);
  const title=clean($('#titlenews h3').text());
  const date=clean($('.articleInfoBox .date').first().text());
  const body=$('.contentArticle').first();
  const bodyText=clean(body.text());
  const links=body.find('a[href]').toArray().map(node=>new URL($(node).attr('href')!,PAGE).href);
  const noticeHash=hash(notice);
  if(title!=='Convocatoria para la contratación de dos trabajadores de OTA-TAO'
    ||date!=='31/03/2026'
    ||!bodyText.includes('PLAZO: del 1 al 22 de abril de 2026')
    ||!links.includes(NOTICE)
    ||!notice.subarray(0,5).equals(Buffer.from('%PDF-'))
    ||noticeHash!==NOTICE_HASH)
    throw new Error('Mendexa OTA 2026 call or official notice changed');
  // The municipal PDF is a scanned one-page announcement. Its pinned digest
  // identifies the notice reviewed visually; no OCR-derived fields are used.
  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2026-ota-two-workers-and-pool');
  call.title='Dos trabajadores de OTA-TAO y bolsa de trabajo · verano 2026';
  call.organization='Ayuntamiento de Mendexa';call.location='Mendexa';call.province='Bizkaia';
  call.places=2;call.category='Servicios';call.status='Cerrada';call.deadline='2026-04-22';
  call.educationText='El anuncio municipal exige graduado escolar, bachillerato elemental, FP de primer grado o título equivalente, y conocimiento de euskera sin nivel indicado.';
  call.description='Contratación temporal para el verano de 2026 y constitución de bolsa de trabajo. El anuncio municipal fija solicitudes del 1 al 22 de abril de 2026. La selección consiste en valoración de currículum y entrevista; no publica temario. La vigencia actual de la bolsa no está verificada.';
  call.documents=[{title:'Anuncio municipal · OTA-TAO 2026',url:NOTICE,kind:'bases',checkedAt:now,sha256:noticeHash}];
  call.sourceHash=hash(title+date+bodyText+noticeHash);
  return callSchema.parse(call);
}

export async function scrapeMendexaOta2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(PAGE);
  const notice=(await client.get(NOTICE)).body;
  return [parseMendexaOta2026(html,notice,now)];
}
