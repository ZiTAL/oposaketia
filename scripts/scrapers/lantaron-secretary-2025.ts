import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lantaron-secretary-2025';
export const BASES='https://www.araba.eus/botha/Boletines/2025/031/2025_031_00727_C.pdf';
const BASES_HASH='fb5a20028bbb5aeb6e849b910e067a218a37ff3d8c573bd192f60d0f0a166485';

export function parseLantaronSecretary2025(text:string,sha256:string,now:string):Call {
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('lunes, 17 de marzo de 2025')
    ||!content.includes('AYUNTAMIENTO DE LANTARÓN')
    ||!content.includes('2025-00727')
    ||!content.includes('La formación de la bolsa de trabajo no implica necesariamente')
    ||!content.includes('Grupo: A1')
    ||!content.includes('Perfil lingüístico: 4, sin fecha de preceptividad')
    ||!content.includes('b) Tener la nacionalidad española')
    ||!content.includes('versitaria de grado (o equivalentes: licenciatura, ingeniería, arquitectura)')
    ||!content.includes('plazo de cinco días hábiles'))
    throw new Error('Lantarón: revisar la convocatoria y bases de secretaría-intervención de 2025');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-pool-2025-00727');
  call.title='Secretaría-intervención · bolsa de trabajo interina 2025';
  call.organization='Ayuntamiento de Lantarón';
  call.location='Lantarón';call.province='Araba / Álava';
  call.category='Administración';call.group='A1';call.places=null;
  call.educationText='Titulación universitaria de grado o equivalente (licenciatura, ingeniería o arquitectura), según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Nacionalidad española.'];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina de secretaría-intervención. La bolsa no garantiza nombramiento ni fija un número de plazas. El perfil lingüístico 4 carece de fecha de preceptividad y se valora como mérito. Las bases dieron cinco días hábiles desde el día siguiente a su publicación en el BOTHA del 17 de marzo de 2025; el plazo está cerrado y no se calcula una fecha absoluta. No hay examen ni temario. Esta ficha cubre solo la convocatoria 2025-00727, no otros procesos municipales ni vacantes actuales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 31/2025, anuncio 2025-00727',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeLantaronSecretary2025(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  return [parseLantaronSecretary2025(bases.text,bases.sha256,now)];
}
