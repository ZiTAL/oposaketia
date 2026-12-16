import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ajangiz-operario-2023';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/ajangiz_oper_mul/es_def/adjuntos/Bases_Ajangiz_Oper_Ser_Mul.pdf';
const BASES_HASH='edc1d7a032a79b881c8fc22c266050346c79817e46956baaff95a3f0fec2cf9a';

export function parseAjangizOperario2023(text:string,sha256:string,now:string):Call {
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('BOB-2023a052-(II-1080)')
    ||!bases.includes('Ayuntamiento de Ajangiz')
    ||!bases.includes('CONCURSO - OPOSICIÓN LIBRE, DE LA PLAZA DE OPERARIO')
    ||!bases.includes('vacantes: 1')
    ||!bases.includes('Certificado de escolaridad')
    ||!bases.includes('Permiso de conducción tipo B')
    ||!bases.includes('TEMARIO GENERAL Y ESPECÍFICO'))
    throw new Error('Ajangiz 2023 operario bases require review');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2023-8909');
  call.title='Operario/a de servicios múltiples · convocatoria 2023';
  call.organization='Ayuntamiento de Ajangiz';call.location='Ajangiz';call.province='Bizkaia';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad.';call.acceptedQualifications=[];
  call.language={name:'euskera',level:'B1'};call.languageStatus='known';
  call.requirements=[call.educationText,'Perfil lingüístico 1 de euskera preceptivo.','Permiso de conducción tipo B.'];
  call.deadline=null;call.status='Cerrada';call.syllabusUrl=BASES;
  call.description='Convocatoria histórica de una plaza laboral fija de operario/a de servicios múltiples, por concurso-oposición libre. El BOB 52/2023 contiene las bases y el temario en el anexo I; el BOE-A-2023-8909 publicó el extracto el 10 de abril de 2023 y fijó veinte días hábiles para solicitar. La inscripción y la selección han concluido. Esta ficha no cubre la bolsa municipal de 2026 ni acredita vacantes actuales.';
  call.documents=[{title:'BOB 52/2023 · convocatoria, bases y temario (II-1080)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeAjangizOperario2023(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseAjangizOperario2023(bases.text,bases.sha256,now)];
}
