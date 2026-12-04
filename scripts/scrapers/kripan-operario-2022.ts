import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='kripan-operario-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/142/2022_142_03342_C.pdf';
const BASES_HASH='d6df1aac60dcfd1f5be2cbb7a804c07e40b0e43648be5e18cbc98af34c8f3dd1';

export function parseKripanOperario2022(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE KRIPAN')
    ||!content.includes('2022-03342')
    ||!content.includes('Operario/a de servicios múltiples')
    ||!content.includes('Título de graduado en Educación Secundaria Obligatoria')
    ||!content.includes('Perfil lingüístico 1 Sin fecha de preceptividad')
    ||!content.includes('Dedicación 85,71%')
    ||!content.includes('sistema de concurso de méritos'))
    throw new Error('Kripango 2022ko egonkortze-oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'operario-servicios-multiples-2022');
  call.title='Operario/a de servicios múltiples · estabilización';
  call.organization='Ayuntamiento de Kripan';
  call.location='Kripan';call.province='Araba / Álava';
  call.category='Servicios';call.group='E';call.places=1;
  call.educationText='Título de graduado en Educación Secundaria Obligatoria.';
  call.acceptedQualifications=['eso'];
  call.requirements=['Título de graduado en Educación Secundaria Obligatoria.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza laboral de operario/a de servicios múltiples, con dedicación del 85,71 %, por concurso de méritos de estabilización. El perfil lingüístico 1 no tiene fecha de preceptividad; el euskera se valora como mérito. Las bases publicadas en BOTHA 142/2022 no contienen temario de examen. El plazo histórico está cerrado; no se calcula un último día absoluto a partir del plazo relativo indicado en las bases. Esta fuente cubre solo esta plaza, no las otras dos del mismo anuncio ni procesos actuales.';
  call.documents=[{title:'BOTHA 142/2022, anuncio 2022-03342 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(text);
  return callSchema.parse(call);
}

export async function scrapeKripanOperario2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseKripanOperario2022(bases.text,bases.sha256,now)];
}
