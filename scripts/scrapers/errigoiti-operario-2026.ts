import {load} from 'cheerio';
import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='errigoiti-operario-2026';
export const ERRIGOITI_INDEX='https://www.errigoiti.net/es-ES/Ayuntamiento/Oferta-publica-empleo/Paginas/default.aspx';
export const ERRIGOITI_DETAIL='https://www.errigoiti.net/es-ES/Ayuntamiento/Oferta-publica-empleo/Paginas/una-plaza-operario-servicios-multiples.aspx';
export const ERRIGOITI_BASES='https://www.errigoiti.net/es-ES/Ayuntamiento/Oferta-publica-empleo/unaplazaoperarioserviciosmultiple/20260817-bases.pdf';
const BASES_SHA256='1fa5c3d6cca90082c36b68ca1284388406ba04b0a64048c8ea0e90159f232333';

export function parseErrigoitiOperario2026(indexHtml:string,detailHtml:string,basesText:string,basesHash:string,now:string):Call{
  const index=load(indexHtml),detail=load(detailHtml);
  const listed=index('a[href]').toArray().some(node=>
    new URL(index(node).attr('href')!,ERRIGOITI_INDEX).href===ERRIGOITI_DETAIL
    &&/Una plaza de operario de servicios múltiples/i.test(clean(index(node).text())));
  const linked=detail('a[href]').toArray().some(node=>
    new URL(detail(node).attr('href')!,ERRIGOITI_DETAIL).href===ERRIGOITI_BASES
    &&/^Bases\b/i.test(clean(detail(node).text())));
  const bases=clean(basesText);
  if(!listed||!linked||basesHash!==BASES_SHA256
    ||!bases.includes('BOB-2026a151-(II-4318)')
    ||!bases.includes('Ayuntamiento de Errigoiti')
    ||!bases.includes('1 plaza de Empleado/a de servicios múltiples')
    ||!bases.includes('Concurso-oposición libre'))
    throw new Error('Errigoiti call or official bases changed');
  const call=baseCall(SOURCE,ERRIGOITI_DETAIL,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-servicios-multiples-2026');
  call.title='Operario/a de servicios múltiples (2026)';
  call.organization='Ayuntamiento de Errigoiti';call.location='Errigoiti';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.status='Cerrada';call.deadline=null;
  call.description='Convocatoria de turno libre para una plaza laboral fija por concurso-oposición. El plazo de veinte días hábiles tras el anuncio del BOE de 17/08/2026 está cerrado. Las fuentes oficiales consultadas discrepan sobre el último día, por lo que no se fija una fecha absoluta. Consulta las bases para los requisitos y el programa.';
  call.documents=[{title:'Convocatoria y bases · BOB 151/2026',url:ERRIGOITI_BASES,kind:'bases',checkedAt:now,sha256:basesHash}];
  call.sourceHash=hash(indexHtml+detailHtml+basesHash);
  return callSchema.parse(call);
}

export async function scrapeErrigoitiOperario2026(client:OfficialClient,now:string):Promise<Call[]>{
  const index=await client.text(ERRIGOITI_INDEX);
  const detail=await client.text(ERRIGOITI_DETAIL);
  const bases=await pdfText(client,ERRIGOITI_BASES);
  return [parseErrigoitiOperario2026(index,detail,bases.text,bases.sha256,now)];
}
