import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='alonsotegi-sociocultural-2022';
export const BASES='https://www.ivap.euskadi.eus/contenidos/empleo_publico/alonsotegi_tec_socio_cultural/es_def/adjuntos/Bases_Alonsotegi.pdf';
const BASES_HASH='1087b1ed291dd50211470baaf7a7844a4b240bf31695f243ab890bbd8e4742eb';

export function parseAlonsotegiSociocultural2022(text:string,sha256:string,now:string):Call {
  const bases=clean(text);
  if(sha256!==BASES_HASH
    ||!bases.includes('BOB-2022a237-(II-5105)')
    ||!bases.includes('Ayuntamiento de Alonsotegi')
    ||!bases.includes('Técnico/a socio- cul tural')
    ||!bases.includes('Se convoca 1 plaza de la subescala Técnica de la Escala de Administración Especial')
    ||!bases.includes('Titulazioa/titulación: Grado o equivalente')
    ||!bases.includes('perfil lingüístico 3 de carácter no preceptivo'))
    throw new Error('Alonsotegi 2022 sociocultural bases require review');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'BOE-A-2023-9661:sociocultural');
  call.title='Técnico/a Sociocultural · estabilización 2022';
  call.organization='Ayuntamiento de Alonsotegi';call.location='Alonsotegi';call.province='Bizkaia';
  call.category='Servicios';call.group='A2';call.places=1;
  call.educationText='Grado o equivalente.';call.acceptedQualifications=['grado'];
  call.language=null;call.languageStatus='known';
  call.requirements=['Grado o equivalente.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza funcionarial de Técnico/a Sociocultural por concurso de méritos en turno libre, dentro de la estabilización de 2022. El perfil lingüístico 3 de euskera no es preceptivo y se valora como mérito. El BOE-A-2023-9661 publicó el extracto el 20 de abril de 2023 y fijó veinte días hábiles para solicitar. Las bases del BOB 237/2022 están archivadas por IVAP. La inscripción está cerrada; esta ficha no cubre las otras plazas del mismo anuncio ni acredita una vacante actual.';
  call.documents=[{title:'BOB 237/2022 · bases generales y específicas (II-5105)',url:BASES,kind:'bases',checkedAt:now,sha256}];
  call.sourceHash=hash(sha256);
  return callSchema.parse(call);
}

export async function scrapeAlonsotegiSociocultural2022(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseAlonsotegiSociocultural2022(bases.text,bases.sha256,now)];
}
