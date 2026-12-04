import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='asparrena-secretary-2024';
export const BASES='https://www.araba.eus/botha/Boletines/2024/074/2024_074_02104_C.pdf';
const BASES_HASH='e702d4c591efd92610f096f36380113bbc921facf4234be546d093ed3d0cb01a';

export function parseAsparrenaSecretary2024(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE ASPARRENA')
    ||!content.includes('Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo')
    ||!content.includes('mediante nombramiento interino')
    ||!content.includes('miércoles, 3 de julio de 2024')
    ||!content.includes('Perfil Lingüístico: 3')
    ||!content.includes('Tener el permiso de conducción B'))
    throw new Error('Asparrenako 2024ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2024');
  call.title='Secretaría-intervención · bolsa de trabajo interina';
  call.organization='Ayuntamiento de Asparrena';
  call.location='Araia, Asparrena';call.province='Araba / Álava';
  call.category='Administración';call.group='A';call.places=null;
  call.educationText='Titulación universitaria de grado o equivalente (licenciatura, ingeniería o arquitectura), según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Nacionalidad española.','Perfil lingüístico 3 acreditado.','Permiso de conducción B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina del puesto de secretaría-intervención. Las bases advierten que formar la bolsa no implica necesariamente un nombramiento. El plazo era de diez días hábiles desde el día siguiente a la publicación en el BOTHA del 3 de julio de 2024; no se calcula una fecha absoluta. Proceso histórico; no cubre las demás convocatorias municipales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 74/2024, anuncio 2024-02104',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeAsparrenaSecretary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseAsparrenaSecretary2024(bases.text,bases.sha256,now)];
}
