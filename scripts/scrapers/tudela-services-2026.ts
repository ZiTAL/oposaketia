import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,stableId} from './shared';

const SOURCE='tudela-services-2026';
export const DETAIL='https://sede.tudela.es/sta/CarpetaPublic/doEvent?APP_CODE=STA&PAGE_CODE=CATALOGO&DETALLE=6269007754155577706002';
export const RESOLUTION='https://sede.tudela.es/sta/docs/GetDocumentServlet?CUD=16342122251236270530&HASH_CUD=902fe6b173c3dcc869c9b8c46150ed2dc52cf50f&APP_CODE=STA';
export const BASES='https://sede.tudela.es/sta/docs/GetDocumentServlet?CUD=16342122457345041616&HASH_CUD=50bdb2fa7c119dd62e71d2fb8c2358ff54748640&APP_CODE=STA';
export const RESOLUTION_HASH='35c8ff332cc946acf828ea07e8114d9abde6771cabc6d0c3d81fd0fd9acf9544';
export const BASES_HASH='d9822617adac5d5600d3412e4ad64601eb88a12842e46ca1e25103f9e766c4bb';

export function parseTudelaServices2026(html:string,resolutionHash:string,basesHash:string,now:string):Call{
  const $=load(html);
  const fields=new Map($('.section-entry').toArray().map(entry=>[
    clean($(entry).find('dt.entry-label').first().text()),
    clean($(entry).find('dd.entry-value').first().text()),
  ]));
  const title=clean($('.detail-title').first().text());
  const links=$('a[href*="GetDocumentServlet"]').toArray().map(element=>({
    title:clean($(element).text()),
    url:new URL($(element).attr('href')??'',DETAIL).href,
  }));
  if(title!=='Convocatoria para la provisión, mediante concurso-oposición de quince plazas de empleado/a de servicios múltiples (nivel/grupo D)'
    ||!fields.get('Finalidad')?.includes('quince plazas de empleado/a de servicios múltiples (nivel/grupo D), al servicio del Ayuntamiento de Tudela')
    ||fields.get('Quien lo puede Presentar')!=='Las personas aspirantes deben estar en posesión de Graduado escolar, Graduado en ESO, o título declarado equivalente, y cumplir el resto de los requisitos establecidos en la convocatoria.'
    ||fields.get('Plazos de Presentación')!=='13/05/2026 00:00:00 - 01/06/2026 23:59:00'
    ||!links.some(link=>link.title==='000A. Resolución'&&link.url===RESOLUTION)
    ||!links.some(link=>link.title==='000B. Bases de la convocatoria'&&link.url===BASES)
    ||resolutionHash!==RESOLUTION_HASH||basesHash!==BASES_HASH)
    throw new Error('Tudelako 2026ko zerbitzu anitzeko deialdia edo dokumentuak berrikusi behar dira');

  const call=baseCall(SOURCE,DETAIL,now,'Navarra');
  call.id=stableId(SOURCE,'11/2026/CONVA');
  call.title='Empleado/a de servicios múltiples';
  call.organization='Ayuntamiento de Tudela';
  call.location='Tudela';call.province='Navarra';
  call.category='Servicios';call.group='D';call.places=15;
  call.educationText='Graduado escolar, Graduado en ESO o título declarado equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText];
  call.deadline='2026-06-01';call.status='Cerrada';
  call.description='Concurso-oposición convocado por el Ayuntamiento de Tudela, con solicitudes del 13 de mayo al 1 de junio de 2026. La resolución de alcaldía 1964/2026 enumera 14 puestos municipales y uno de Tudela-Cultura entre las vacantes de las ofertas de empleo; los códigos definitivos dependen del concurso de traslado previo. Proceso histórico cerrado. El PDF de las bases está publicado como imagen y no se extrae de él un temario ni requisitos adicionales.';
  call.sourceHash=hash(html);
  call.documents=[
    {title:'Resolución de Alcaldía 1964/2026',url:RESOLUTION,kind:'bases',checkedAt:now,sha256:RESOLUTION_HASH},
    {title:'Bases oficiales de la convocatoria',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH},
  ];
  return callSchema.parse(call);
}

export async function scrapeTudelaServices2026(client:OfficialClient,now:string):Promise<Call[]>{
  const html=await client.text(DETAIL);
  const resolution=(await client.get(RESOLUTION)).body;
  const bases=(await client.get(BASES)).body;
  if(!resolution.subarray(0,5).equals(Buffer.from('%PDF-'))
    ||!bases.subarray(0,5).equals(Buffer.from('%PDF-')))
    throw new Error('Tudelako oinarrietako estekek ez dute PDFrik itzuli');
  return [parseTudelaServices2026(html,hash(resolution),hash(bases),now)];
}
