import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='kuartango-secretary-2024';
export const BASES='https://www.araba.eus/botha/Boletines/2024/064/2024_064_01733_C.pdf';
const BASES_HASH='802f7e5fd3bd44aee2663d7b88f3abc296c6fcd6f27db209aa992826cef87fa2';

export function parseKuartangoSecretary2024(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE KUARTANGO')
    ||!content.includes('viernes, 7 de junio de 2024')
    ||!content.includes('Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo')
    ||!content.includes('Perfil Lingüístico: 4 (C2) sin fecha de preceptividad')
    ||!content.includes('Tener el permiso de conducción B')
    ||!content.includes('plazo de diez días hábiles'))
    throw new Error('Kuartangoko 2024ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2024');
  call.title='Secretaría-intervención · bolsa de trabajo interina';
  call.organization='Ayuntamiento de Kuartango';
  call.location='Zuhatzu Kuartango';call.province='Araba / Álava';
  call.category='Administración';call.group='A';call.places=null;
  call.educationText='Titulación universitaria de grado o equivalente (licenciatura, ingeniería o arquitectura), según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Nacionalidad española.','Permiso de conducción B.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina del puesto de secretaría-intervención. El puesto tiene perfil lingüístico 4 (C2) sin fecha de preceptividad; la base tercera no exige acreditar ese perfil para presentarse. La bolsa no implica necesariamente un nombramiento. El plazo era de diez días hábiles desde el día siguiente a la publicación en el BOTHA del 7 de junio de 2024; no se calcula una fecha absoluta. Proceso histórico; no cubre las demás convocatorias municipales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 64/2024, anuncio 2024-01733',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeKuartangoSecretary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseKuartangoSecretary2024(bases.text,bases.sha256,now)];
}
