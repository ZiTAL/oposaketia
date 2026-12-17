import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='urnieta-aot-2025';
export const PAGE='https://udal.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6797/0/72/ver';
export const BASES='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/03/14/c2501670.pdf';
const BASES_HASH='045484cfd3c403edebe457bbdf9edd36ccc5f9d7c31584737fc6477c8dacc706';

export function parseUrnietaAot2025(html:string,basesText:string,basesHash:string,now:string):Call {
  const $=load(html);
  const page=clean($('body').text());
  const linked=$('a[href]').toArray().some(element=>new URL($(element).attr('href')!,PAGE).href===BASES);
  const bases=clean(basesText);
  if(!linked||basesHash!==BASES_HASH
    ||!page.includes('2024IOPE0001')
    ||!page.includes('Administrazio orokorreko teknikaria (AOT)')
    ||!page.includes('Urnietako Udala')
    ||!page.includes('16/05/2025 - 12/06/2025')
    ||!bases.includes('AYUNTAMIENTO DE URNIETA')
    ||!bases.includes('una plaza de Técnico/a')
    ||!bases.includes('Grupo de clasificación: A, subgrupo A1')
    ||!bases.includes('Perfil Lingüístico: C2')
    ||!bases.includes('Licenciatura en Derecho, en Ciencias')
    ||!bases.includes('Actuario o Grado equivalente')
    ||!bases.includes('plazo de 20 días')
    ||!bases.includes('TEMARIO GENERAL')
    ||!bases.includes('TEMARIO ESPECÍFICO'))
    throw new Error('Urnieta: revisar la ficha y las bases del AOT de 2025');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2024iope0001');
  call.title='Técnico/a de Administración General (AOT) · 2025';
  call.organization='Ayuntamiento de Urnieta';call.location='Urnieta';call.province='Gipuzkoa';
  call.category='Administración';call.group='A1';call.places=1;
  call.educationText='Licenciatura en Derecho, Ciencias Políticas, Económicas o Empresariales, Intendente Mercantil, Actuario o grado equivalente según las bases.';
  call.acceptedQualifications=['derecho','ciencias-politicas','economia'];
  call.requirements=[call.educationText,'Euskera C2 (perfil lingüístico 4), acreditable mediante prueba del proceso.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline='2025-06-12';call.status='Cerrada';call.syllabusUrl=BASES;call.topics=[];
  call.description='Plaza funcionarial A1 de turno libre por concurso-oposición. La sede oficial indica inscripción del 16/05/2025 al 12/06/2025 y publica actuaciones del proceso hasta diciembre de 2026. Las bases del BOG 50/2025 contienen los temarios general y específico; no se transcriben los temas del PDF a dos columnas. Esta ficha cubre sólo este proceso histórico, no otras convocatorias ni vacantes actuales.';
  call.documents=[{title:'BOG 50/2025 · convocatoria, bases y temarios',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(html+basesHash);
  return callSchema.parse(call);
}

export async function scrapeUrnietaAot2025(client:OfficialClient,now:string):Promise<Call[]> {
  const html=await client.text(PAGE);
  const bases=await pdfText(client,BASES);
  return [parseUrnietaAot2025(html,bases.text,bases.sha256,now)];
}
