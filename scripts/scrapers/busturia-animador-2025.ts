import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='busturia-animador-2025';
export const BUSTURIA_LIST='https://www.busturia.eus/es-ES/Ayuntamiento/empleo-publico/Paginas/default.aspx';
export const BUSTURIA_DETAIL='https://www.busturia.eus/es-ES/Ayuntamiento/empleo-publico/Paginas/empleo-proceso-animador-sociocultural-bibliotecario.aspx';
export const BUSTURIA_BASES='https://www.busturia.eus/es-ES/Ayuntamiento/empleo-publico/2025procesoanimador/01-bases-cas.pdf';
const BASES_SHA256='9d53cd6bc73600b49926dba8a31a7bf1a289b0f4f9bfe522ed7f53baac9cb311';

export function parseBusturiaAnimador2025(listHtml:string,detailHtml:string,basesText:string,basesHash:string,now:string):Call{
  const list=load(listHtml),detail=load(detailHtml);
  const listLinks=list('a[href]').toArray().filter(node=>
    new URL(list(node).attr('href')!,BUSTURIA_LIST).href===BUSTURIA_DETAIL
    &&/Proceso animador sociocultural\/bibliotecario/i.test(clean(list(node).text())));
  const basesLinks=detail('a[href]').toArray().filter(node=>
    new URL(detail(node).attr('href')!,BUSTURIA_DETAIL).href===BUSTURIA_BASES
    &&/Convocatoria y bases para la provisión en propiedad de una plaza/i.test(clean(detail(node).text())));
  if(listLinks.length!==1||basesLinks.length!==1
    ||clean(detail('h3').first().text())!=='Proceso animador sociocultural/bibliotecario'
    ||basesHash!==BASES_SHA256
    ||!clean(basesText).includes('Ayuntamiento de Busturia')
    ||!clean(basesText).includes('BOB-2025a147-(II-4704)')
    ||!clean(basesText).includes('una plaza de Animador/a Socio-Cultural/Bibliotecario/a')
    ||!clean(basesText).includes('acceso libre por Concurso-Oposición'))
    throw new Error('Busturiako deialdia edo oinarri ofizialak aldatu dira');
  const call=baseCall(SOURCE,BUSTURIA_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'animador-sociocultural-bibliotecario-2025');
  call.title='Animador/a sociocultural/bibliotecario/a (2025)';
  call.organization='Ayuntamiento de Busturia';call.location='Busturia';call.province='Bizkaia';
  call.category='Servicios';call.group='C1';call.places=1;
  call.status='Cerrada';call.deadline=null;
  call.description='Convocatoria municipal de 2025 para una plaza laboral fija por concurso-oposición de acceso libre. La página municipal publica actuaciones posteriores hasta abril de 2026; el plazo de inscripción terminó. Consulta las bases para los requisitos y el programa. No se calcula una fecha límite a partir del plazo relativo de las bases.';
  call.documents=[{title:'Convocatoria y bases · BOB 147/2025',url:BUSTURIA_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(listHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeBusturiaAnimador2025(client:OfficialClient,now:string):Promise<Call[]>{
  const list=await client.text(BUSTURIA_LIST);
  const detail=await client.text(BUSTURIA_DETAIL);
  const bases=await pdfText(client,BUSTURIA_BASES);
  return [parseBusturiaAnimador2025(list,detail,bases.text,bases.sha256,now)];
}
