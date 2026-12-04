import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='banos-de-ebro-lifeguards-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/055/2026_055_01342_C.pdf';
const BASES_HASH='67bd4bbbd81e7e01b286486878306aa9513b11d1b95bd5f15436f0b88713bb77';

export function parseBanosDeEbroLifeguards2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE BAÑOS DE EBRO')
    ||!content.includes('viernes, 15 de mayo de 2026')
    ||!content.includes('se ha omitido, por error, la publicación de las bases')
    ||!content.includes('BOLSA DE TRABAJO PARA CONTRATACIONES')
    ||!content.includes('Título de Graduado en Educación Secundaria Obligatoria')
    ||!content.includes('Socorrismo en instalaciones acuáticas (AFDP0109)')
    ||!content.includes('No se exige perfil de euskara')
    ||!content.includes('Concurso de méritos')
    ||!content.includes('plazo de 10 días hábiles'))
    throw new Error('Mañuetako 2026ko sorosleen oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'socorristas-piscinas-2026');
  call.title='Socorrista de piscinas · bolsa de trabajo temporal';
  call.organization='Ayuntamiento de Baños de Ebro';
  call.location='Baños de Ebro / Mañueta';call.province='Araba / Álava';
  call.category='Servicios';call.group='C2';call.places=null;
  call.educationText='Graduado en Educación Secundaria Obligatoria y titulación oficial, o equivalente, habilitante para el socorrismo acuático.';
  call.acceptedQualifications=['eso'];
  call.requirements=[call.educationText,'Certificado de profesionalidad AFDP0109 o AFDP0209, título de Técnico Deportivo en Salvamento y Socorrismo, u otra titulación oficial equivalente habilitante.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para contrataciones temporales o nombramientos interinos de socorristas de piscinas. La corrección del BOTHA de 15 de mayo de 2026 publica las bases omitidas en el anuncio inicial de 6 de mayo. No se exige perfil de euskera para participar; se valora como mérito. Las bases dan diez días hábiles desde la publicación del anuncio en el BOTHA; no se calcula fecha absoluta. Proceso histórico, sin número fijo de plazas ni temario de examen. No cubre otras convocatorias municipales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases corregidas · BOTHA 55/2026, anuncio 2026-01342',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeBanosDeEbroLifeguards2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseBanosDeEbroLifeguards2026(bases.text,bases.sha256,now)];
}
