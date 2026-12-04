import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='ayala-secretary-2024';
export const BASES='https://www.araba.eus/botha/Boletines/2024/073/2024_073_02087_C.pdf';
const BASES_HASH='4c0e5398591a49793681e6e7a7ddc45da6301095277433e1a8f7615709f3fa28';

export function parseAyalaSecretary2024(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('AYUNTAMIENTO DE AYALA')
    ||!content.includes('lunes, 1 de julio de 2024')
    ||!content.includes('secretaría-intervención del Ayuntamiento de Ayala')
    ||!content.includes('La formación de la bolsa de trabajo no implica necesariamente')
    ||!content.includes('Perfil lingüístico: 4 (C2) sin fecha de preceptividad')
    ||!content.includes('Plazo de presentación de solicitudes: cinco (5) días hábiles'))
    throw new Error('Aiarako 2024ko oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-2024');
  call.title='Secretaría-intervención · bolsa de trabajo interina';
  call.organization='Ayuntamiento de Ayala';
  call.location='Ayala';call.province='Araba / Álava';
  call.category='Administración';call.group='A';call.places=null;
  call.educationText='Titulación universitaria exigida para el ingreso en cuerpos o escalas del subgrupo A1, según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina del puesto de secretaría-intervención. El puesto tiene perfil lingüístico 4 (C2) sin fecha de preceptividad; el euskera alegado se valora como mérito y no figura como requisito de admisión en la base tercera. La formación de la bolsa no implica necesariamente un nombramiento. El plazo era de cinco días hábiles desde el día siguiente a la publicación en el BOTHA del 1 de julio de 2024; no se calcula una fecha absoluta. Proceso histórico; no cubre las demás convocatorias municipales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 73/2024, anuncio 2024-02087',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeAyalaSecretary2024(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseAyalaSecretary2024(bases.text,bases.sha256,now)];
}
