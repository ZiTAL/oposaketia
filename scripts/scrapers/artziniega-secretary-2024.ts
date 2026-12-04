import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='artziniega-secretary-2024';
export const BASES='https://www.araba.eus/botha/Boletines/2024/080/2024_080_02307_C.pdf';
const BASES_HASH='ab9658cfb82cc6b64fa19885a3ccf2231b3106a90a77933dbc85435a89b204ee';

export function parseArtziniegaSecretary2024(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE ARTZINIEGA')
    ||!content.includes('miércoles, 17 de julio de 2024')
    ||!content.includes('Bases reguladoras de la selección de candidatos y formación de bolsa de trabajo')
    ||!content.includes('Perfil Lingüístico: 4 (C2) con fecha de preceptividad vencida')
    ||!content.includes('Tener el permiso de conducción B')
    ||!content.includes('en el plazo de diez días hábiles'))
    throw new Error('Artziniegako 2024ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2024');
  call.title='Secretaría-intervención · bolsa de trabajo interina';
  call.organization='Ayuntamiento de Artziniega';
  call.location='Artziniega';call.province='Araba / Álava';
  call.category='Administración';call.group='A';call.places=null;
  call.educationText='Titulación universitaria de grado o equivalente (licenciatura, ingeniería o arquitectura), según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Permiso de conducción B.'];
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina del puesto de secretaría-intervención. La base segunda asigna al puesto el perfil lingüístico 4 (C2), con fecha de preceptividad vencida; la base tercera no lo enumera entre las condiciones de las personas aspirantes. Las bases advierten que formar la bolsa no implica necesariamente un nombramiento. El plazo era de diez días hábiles desde el día siguiente a la publicación en el BOTHA del 17 de julio de 2024; no se calcula una fecha absoluta. Proceso histórico; no cubre las demás convocatorias municipales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 80/2024, anuncio 2024-02307',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeArtziniegaSecretary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseArtziniegaSecretary2024(bases.text,bases.sha256,now)];
}
