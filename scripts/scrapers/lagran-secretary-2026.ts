import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='lagran-secretary-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/088/2026_088_02265_C.pdf';
const BASES_HASH='eb5b4f5df6eed1ffbe7f7e6b902ce03180ec41fddc74763dbddb25cad64be710';

export function parseLagranSecretary2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('lunes, 3 de agosto de 2026')
    ||!content.includes('AYUNTAMIENTO DE LAGRAN')
    ||!content.includes('Agrupación de Ayuntamientos de Lagrán y Valle de Arana')
    ||!content.includes('La formación de la bolsa de trabajo no implica necesariamente')
    ||!content.includes('Titulación: estar en posesión, o haber abonado los derechos para obtener la titulación')
    ||!content.includes('Tener acreditado el perfil lingüístico C1 simétrico (C1,C1) o superior')
    ||!content.includes('plazo de diez días hábiles'))
    throw new Error('Lagrango 2026ko idazkaritza-kontu-hartzailetzako oinarriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'secretaria-intervencion-pool-2026');
  call.title='Secretaría-intervención · bolsa de trabajo interina 2026';
  call.organization='Agrupación de Ayuntamientos de Lagrán y Valle de Arana';
  call.location='Lagrán y Valle de Arana';call.province='Araba / Álava';
  call.category='Administración';call.group='A1/A2';call.places=null;
  call.educationText='Titulación universitaria de grado o equivalente (licenciatura, ingeniería o arquitectura), según la base tercera.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Nacionalidad española.','Perfil lingüístico C1 simétrico (C1,C1) de euskera o superior, acreditado por la persona candidata.'];
  call.language={name:'euskera',level:'C1'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Bolsa de trabajo por concurso de méritos para una posible provisión interina del puesto de secretaría-intervención de la agrupación de Lagrán y Valle de Arana. La bolsa no garantiza nombramiento ni fija un número de plazas. Las bases dieron diez días hábiles desde el día siguiente a su publicación en el BOTHA del 3 de agosto de 2026; el plazo está cerrado y no se calcula una fecha absoluta. No hay examen ni temario. Esta ficha cubre solo la convocatoria 2026-02265, no otras provisiones o vacantes actuales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'Convocatoria y bases · BOTHA 88/2026, anuncio 2026-02265',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeLagranSecretary2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseLagranSecretary2026(bases.text,bases.sha256,now)];
}
