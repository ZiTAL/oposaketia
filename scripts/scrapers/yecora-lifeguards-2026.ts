import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='yecora-lifeguards-2026';
export const BASES='https://www.araba.eus/botha/Boletines/2026/054/2026_054_01274_C.pdf';
const BASES_HASH='63c2deeacf5a9bc307cd55b391272f388c7e0a0102a012daf7f03c4fb91ff88b';

export function parseYecoraLifeguards2026(text:string,sha256:string,now:string):Call{
  const content=clean(text);
  if(sha256!==BASES_HASH
    ||!content.includes('2026-01274')
    ||!content.includes('AYUNTAMIENTO DE YÉCORA')
    ||!content.includes('dos (2) socorristas acuáticos')
    ||!content.includes('Sistema de selección: concurso')
    ||!content.includes('Certificado de profesionalidad de socorrismo en instalaciones acuáticas')
    ||!content.includes('Certificado de delitos sexuales de menores')
    ||!content.includes('antes del día 9 de junio de 2026, a las 14:00 horas'))
    throw new Error('Yécora: revisar las bases de socorristas de 2026');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'socorristas-piscinas-2026-01274');
  call.title='Socorristas acuáticos · piscinas municipales 2026';
  call.organization='Ayuntamiento de Yécora';
  call.location='Yécora / Iekora';call.province='Araba / Álava';
  call.category='Servicios';call.group='Sin clasificar';call.places=2;
  call.educationText='Una de las titulaciones de socorrismo enumeradas en la base segunda, u otro título técnico de la familia de actividades físicas y deportivas cuyo perfil profesional se ajuste a la actividad.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText,'Certificado de delitos sexuales de menores.'];
  call.language=null;call.languageStatus='unknown';
  call.deadline=null;call.status='Cerrada';
  call.description='Selección por concurso de dos socorristas para contrato laboral temporal durante la apertura de las piscinas municipales en el verano de 2026. Las bases se publicaron en el BOTHA 54/2026 y contienen el modelo de solicitud. Exigen presentar la instancia antes del 9 de junio de 2026 a las 14:00; no se infiere un último día absoluto. No publican temario de examen ni grupo de clasificación. Esta ficha cubre sólo esta convocatoria histórica, no otros procesos ni vacantes actuales.';
  call.sourceHash=hash(text);
  call.documents=[{title:'BOTHA 54/2026, anuncio 2026-01274 · convocatoria, bases y solicitud',url:BASES,kind:'bases',checkedAt:now,sha256}];
  return callSchema.parse(call);
}

export async function scrapeYecoraLifeguards2026(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  return [parseYecoraLifeguards2026(bases.text,bases.sha256,now)];
}
