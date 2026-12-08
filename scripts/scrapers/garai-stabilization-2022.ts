import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='garai-stabilization-2022';
export const BASES='https://www.euskadi.eus/contenidos/empleo_publico/garai_opera_limpie/es_def/adjuntos/basesgarai.pdf';
const BASES_HASH='1fb084905a06c47803403e4986d251d9f4bc0cc15a51175419fe9ed974b39467';

export function parseGaraiStabilization2022(text:string,sha256:string,now:string):Call[]{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('Ayuntamiento de Garai')
    ||!content.includes('Núm. 244 Lunes, 26 de diciembre de 2022')
    ||!content.includes('Aprobación de las Bases generales y específicas, y convocatoria de las')
    ||!content.includes('Se convoca una plaza de laboral fijo en la categoría')
    ||!content.includes('Operario/a de Limpieza, por el turno libre')
    ||!content.includes('de peón, por el turno libre')
    ||!content.includes('certificado de escolaridad o equivalente.'))
    throw new Error('Garaiko 2022ko egonkortze-oinarriak berrikusi behar dira');

  return [
    {key:'cleaning',title:'Operario/a de limpieza',detail:'Jornada del 22,86 % y PL1 preceptivo desde el 07/07/2001.'},
    {key:'peon',title:'Peón',detail:'Jornada completa y PL1 preceptivo desde el 27/12/2010.'},
  ].map(({key,title,detail})=>{
    const call=baseCall(SOURCE,BASES,now,'Euskadi');
    call.id=stableId(SOURCE,key);
    call.title=title;
    call.organization='Ayuntamiento de Garai';
    call.location='Garai';call.province='Bizkaia';
    call.category='Servicios';call.group='AP';call.places=1;
    call.educationText='Certificado de escolaridad o titulación equivalente, según las bases específicas.';
    call.acceptedQualifications=[];
    call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo para el puesto.'];
    call.deadline=null;call.status='Cerrada';
    call.description=`Plaza laboral fija de turno libre por concurso de méritos en la estabilización excepcional de 2022. ${detail} El BOE de 20/04/2023 fijó veinte días hábiles desde el día siguiente a su publicación; no se calcula el último día absoluto. Proceso histórico sin temario de examen; no cubre otras convocatorias municipales.`;
    call.sourceHash=hash(text);
    call.documents=[{title:'Convocatoria y bases generales y específicas · BOB 244/2022, II-5823 (copia oficial de Euskadi)',url:BASES,kind:'bases',checkedAt:now,sha256}];
    return callSchema.parse(call);
  });
}

export async function scrapeGaraiStabilization2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return parseGaraiStabilization2022(bases.text,bases.sha256,now);
}
