import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,pdfText,stableId} from './shared';

const SOURCE='anana-cleaner-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/147/2022_147_03531_C.pdf';
export const NOTICE='https://www.boe.es/boe/dias/2023/05/01/pdfs/BOE-A-2023-10506.pdf';
export const APPOINTMENT='https://www.araba.eus/BOTHA/Boletines/2024/142/2024_142_03909_C.pdf';
const BASES_HASH='62f69afd3b0de4d4c880d79d7f9abc90307263d0a7dbfb2b4bc8dc2e9049150f';
const NOTICE_HASH='baaee423c9b017fba5762b7eca35a3008e3c1ecf7384262dce21cbe98d1afa5b';
const APPOINTMENT_HASH='36b1fc0ea61d01776284bd13e5f2de2165d716b146470644d822f1ddd483d6fc';

export function parseAnanaCleaner2022(
  bases:{text:string;sha256:string},notice:{text:string;sha256:string},appointment:{text:string;sha256:string},now:string,
):Call{
  const b=clean(bases.text),n=clean(notice.text),a=clean(appointment.text);
  if(bases.sha256!==BASES_HASH || notice.sha256!==NOTICE_HASH || appointment.sha256!==APPOINTMENT_HASH
    ||!b.includes('AYUNTAMIENTO DE AÑANA') ||!b.includes('2022-03531')
    ||!b.includes('1 plaza de limpiador/a') ||!b.includes('Categoría: Limpiador/a.')
    ||!b.includes('Titulación: certificado de escolaridad.') ||!b.includes('Jornada: 20 por ciento.')
    ||!b.includes('Sin perfilar.') ||!b.includes('El sistema de selección será el de concurso')
    ||!n.includes('BOE-A-2023-10506') ||!n.includes('Una plaza de Limpiador/a')
    ||!n.includes('veinte días hábiles') ||!a.includes('AYUNTAMIENTO DE AÑANA')
    ||!a.includes('2024-03909') ||!a.includes('personal laboral fijo para el puesto de limpiadora'))
    throw new Error('Añanako garbitzailearen 2022ko agiriak berrikusi behar dira');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'cleaner-2022');
  call.title='Limpiador/a · estabilización 2022';
  call.organization='Ayuntamiento de Añana';
  call.location='Añana';call.province='Araba / Álava';
  call.category='Servicios';call.group='AP';call.places=1;
  call.educationText='Certificado de escolaridad o equivalente.';
  call.acceptedQualifications=[];
  call.requirements=[call.educationText];
  call.language=null;call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Una plaza de limpiador/a de la agrupación profesional, al 20 % de jornada y sin perfil lingüístico asignado, por concurso de méritos en turno libre. El BOE abrió un plazo de veinte días hábiles desde el día siguiente a su publicación el 1 de mayo de 2023; no se calcula una fecha absoluta. El BOTHA publicó el nombramiento en diciembre de 2024. No hay temario de examen. Esta fuente cubre solo este proceso municipal histórico, no las convocatorias de la Cuadrilla de Añana ni las vacantes actuales.';
  call.documents=[
    {title:'BOTHA 147/2022, anuncio 2022-03531 · convocatoria y bases',url:BASES,kind:'bases',checkedAt:now,sha256:bases.sha256},
    {title:'BOE 103/2023, BOE-A-2023-10506 · extracto y plazo',url:NOTICE,kind:'bases',checkedAt:now,sha256:notice.sha256},
    {title:'BOTHA 142/2024, anuncio 2024-03909 · nombramiento',url:APPOINTMENT,kind:'bases',checkedAt:now,sha256:appointment.sha256},
  ];
  call.sourceHash=hash(bases.text+notice.text+appointment.text);
  return callSchema.parse(call);
}

export async function scrapeAnanaCleaner2022(client:OfficialClient,now:string):Promise<Call[]>{
  const bases=await pdfText(client,BASES);
  const notice=await pdfText(client,NOTICE);
  const appointment=await pdfText(client,APPOINTMENT);
  return [parseAnanaCleaner2022(bases,notice,appointment,now)];
}
