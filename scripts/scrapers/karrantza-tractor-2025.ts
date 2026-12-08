import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='karrantza-tractor-2025';
export const KARRANTZA_LIST='https://www.karrantza.org/es-ES/Ayuntamiento/Trabajo/Paginas/ofertas-vigentes.aspx';
export const KARRANTZA_DETAIL='https://www.karrantza.org/es-ES/Ayuntamiento/Trabajo/Paginas/puesto-conductor-a-tractor-desbrozadora.aspx';
export const KARRANTZA_ANNOUNCEMENT='https://www.karrantza.org/es-ES/Ayuntamiento/Trabajo/conductortractordesbrozadora/02-anuncio-conductor-a-tractor-desbrozadora.pdf';
const ANNOUNCEMENT_SHA256='0137bd488d08552db9728ac6ae09f2c74270c7cbdf6d0dfe3edd014ed4e117e0';

export function parseKarrantzaTractor2025(listHtml:string,detailHtml:string,announcementText:string,announcementHash:string,now:string):Call{
  const list=load(listHtml),detail=load(detailHtml);
  const listed=list('a[href]').toArray().some(node=>
    new URL(list(node).attr('href')!,KARRANTZA_LIST).href===KARRANTZA_DETAIL
    &&/Puesto conductor\/a tractor desbrozadora/i.test(clean(list(node).text())));
  const linked=detail('a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,KARRANTZA_DETAIL).href===KARRANTZA_ANNOUNCEMENT
    &&/Inscripción/i.test(clean(detail(node).text())));
  if(!listed||!linked
    ||clean(detail('h3').first().text())!=='Puesto conductor/a tractor desbrozadora'
    ||announcementHash!==ANNOUNCEMENT_SHA256
    ||!clean(announcementText).includes('OFERTA NÚMERO: 162025004126')
    ||!clean(announcementText).includes('desde 14 de abril hasta el 24 de abril')
    ||!clean(announcementText).includes('En Karrantza, a 14 de abril de 2025'))
    throw new Error('Karrantzako 2025eko traktore gidariaren iragarkia aldatu da');
  const call=baseCall(SOURCE,KARRANTZA_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'conductor-tractor-desbrozadora-2025');
  call.title='Conductor/a de tractor desbrozadora (2025)';
  call.organization='Ayuntamiento de Valle de Carranza';call.location='Karrantza';call.province='Bizkaia';
  call.category='Servicios';call.places=1;call.status='Cerrada';call.deadline='2025-04-24';
  call.description='Oferta municipal 162025004126 publicada en Lanbide para un puesto de conductor/a de tractor desbrozadora. El anuncio municipal fija la inscripción del 14 al 24 de abril de 2025. El proceso terminó con un decreto de contratación publicado en la misma página. Consulta el anuncio original; no se extraen requisitos ni temario.';
  call.documents=[{title:'Anuncio de inscripción municipal',url:KARRANTZA_ANNOUNCEMENT,kind:'guia',checkedAt:now,sha256:announcementHash}];
  call.sourceHash=hash(listHtml+detailHtml+announcementHash);
  return callSchema.parse(call);
}

export async function scrapeKarrantzaTractor2025(client:OfficialClient,now:string):Promise<Call[]>{
  const list=await client.text(KARRANTZA_LIST);
  const detail=await client.text(KARRANTZA_DETAIL);
  const announcement=await pdfText(client,KARRANTZA_ANNOUNCEMENT);
  return [parseKarrantzaTractor2025(list,detail,announcement.text,announcement.sha256,now)];
}
