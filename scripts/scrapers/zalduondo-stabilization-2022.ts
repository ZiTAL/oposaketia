import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='zalduondo-stabilization-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/146/2022_146_03449_C.pdf';
const BASES_HASH='98bcf86e7aed490b94bc635bab5b8e959665d49133da6a7cbc95fa5463732623';

export function parseZalduondoStabilization2022(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('2022-03449')
    ||!content.includes('AYUNTAMIENTO DE ZALDUONDO')
    ||!content.includes('Se convocan 1 plaza de la subescala auxiliar de la Escala de Administración General')
    ||!content.includes('se exige la titulación de Graduado en ESO o equivalente')
    ||!content.includes('El sistema de selección será el de concurso')
    ||!content.includes('perfil lingüístico PL-2, de carácter preceptivo')
    ||!content.includes('Del presente proceso selectivo no se creará bolsa de empleo.'))
    throw new Error('Zalduondo: revisar las bases de estabilización de 2022');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2022-03449');
  call.title='Auxiliar administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Zalduondo';
  call.location='Zalduondo';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado en ESO o equivalente.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Euskera, perfil lingüístico 2 preceptivo (desde el 23/02/2016).'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza funcionarial de turno libre por concurso de méritos en la estabilización excepcional de 2022; jornada del 60 %. El BOE-A-2023-7980 publicó el extracto el 29/03/2023 y abrió veinte días hábiles desde el día siguiente. No se calcula una fecha final absoluta. Las bases no crean bolsa de empleo ni incluyen temario de examen. Esta fuente cubre sólo esta plaza histórica, no otras convocatorias ni vacantes actuales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'BOTHA 146/2022, anuncio 2022-03449 · convocatoria y bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeZalduondoStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseZalduondoStabilization2022(bases.text,bases.sha256,now)];
}
