import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='valtierra-gaita-2025';
export const PAGE='https://www.valtierra.es/actualidad/tablon/';
export const BASES='https://www.valtierra.es/wp-content/uploads/2025/09/ANEXO-I-Bases-Relacion-aspirantes-a-Profesor-de-Gaita-y-Tambor.pdf';
export const RESOLUTION='https://www.valtierra.es/wp-content/uploads/2025/09/Resolucion_N_381_de_29092025_Constitucion_relacion_aspirantes_profesor_gaita_y_tambor_-_SEGRA_94002.pdf';
const BASES_HASH='3ede56fe9332aa37ce9e779e94d391ee38665c3a0685c8a7097b129ba9184867';
const RESOLUTION_HASH='2a6e4e49739b2330e2ed3ceb3f39172e9f51bfb5531dd3336c5182c48db342a2';

export function parseValtierraGaita2025(html:string,basesText:string,basesHash:string,resolutionText:string,resolutionHash:string,now:string):Call {
  const $=load(html);
  const row=$('tr').filter((_,node)=>clean($(node).find('td').first().text())==='Contratación profesor/a de gaita y tambor').first();
  const links=row.find('a[href]').toArray().map(node=>new URL($(node).attr('href')!,PAGE).href);
  const bases=clean(basesText),resolution=clean(resolutionText);
  if(!row.length||!links.includes(BASES)||!links.includes(RESOLUTION)
    ||basesHash!==BASES_HASH||resolutionHash!==RESOLUTION_HASH
    ||!bases.includes('AYUNTAMIENTO DE VALTIERRA')
    ||!bases.includes('PROFESOR/A DE GAITA Y TAMBOR')
    ||!bases.includes('título de grado medio en cualquier especialidad (plan 66)')
    ||!bases.includes('título profesional de música en cualquier especialidad con conocimientos en Gaita y Tambor')
    ||!resolution.includes('Resolución 379/2025')
    ||!resolution.includes('se constituye relación de aspirantes')
    ||!resolution.includes('Ayuntamiento de Valtierra'))
    throw new Error('Valtierrako gaita eta danborreko deialdia edo agiriak aldatu dira');

  const call=baseCall(SOURCE,PAGE,now,'Navarra');
  call.id=stableId(SOURCE,'profesor-gaita-tambor-2025');
  call.title='Profesor/a de gaita y tambor · relación de contratación temporal';
  call.organization='Ayuntamiento de Valtierra';call.location='Valtierra';call.province='Navarra';
  call.category='Educación';call.group='B';call.places=null;
  call.educationText='Título de grado medio en cualquier especialidad (plan 66) o título profesional de música en cualquier especialidad, con conocimientos de gaita y tambor.';
  call.requirements=[call.educationText];
  call.status='Cerrada';call.deadline=null;
  call.description='Relación de aspirantes para necesidades de contratación temporal en la escuela municipal de música. La resolución de 29/09/2025 constituye la relación; no implica una plaza fija ni inscripción abierta. Consulta las bases para los demás requisitos. No se publica un número fijo de plazas.';
  call.sourceHash=hash(html+BASES_HASH+RESOLUTION_HASH);
  call.documents=[
    {title:'Bases municipales · profesorado de gaita y tambor',url:BASES,kind:'bases',checkedAt:now,sha256:BASES_HASH},
    {title:'Resolución municipal de constitución de la relación · 29/09/2025',url:RESOLUTION,kind:'guia',checkedAt:now,sha256:RESOLUTION_HASH},
  ];
  return callSchema.parse(call);
}

export async function scrapeValtierraGaita2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  const resolution=await pdfText(client,RESOLUTION);
  return [parseValtierraGaita2025(html,bases.text,bases.sha256,resolution.text,resolution.sha256,now)];
}
