import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='onati-euskaltegi-2024';
export const PAGE='https://www.xn--oati-gqa.eus/eu/tramiteak/lan-eskaintza-publikoa/bi-euskaltegiko-irakasle-plaza';
export const SEAT='https://erakunde.egoitza.gipuzkoa.eus/WAS/CORP/LLEHautaketaProzesuakWEB/concursosAytos/6885/0/59/ver';
export const BASES='https://ssl7.gipuzkoa.net/convocatorias/seleccion/apuntes/CE006885-20251003111524.pdf';
export const GENERAL='https://egoitza.gipuzkoa.eus/gao-bog/castell/bog/2025/04/24/c2502845.pdf';
const BASES_HASH='06c5336b3b6b0810eaafc8238c60114659da472979553eb198941bbb894f4d5c';
const GENERAL_HASH='7fb500f91d825b6816e2ad20395f80ac3e8ed18ca7d58aa56ec3baa9e5879ddf';

export function parseOnatiEuskaltegi2024(page:string,seat:string,basesText:string,basesHash:string,generalHash:string,now:string):Call{
  const bases=clean(basesText),record=htmlText(seat);
  if(!page.includes('2024AOPE0002')||!page.includes(SEAT)
    ||!record.includes('2024AOPE0002')||!record.includes('27/10/2025 - 21/11/2025')
    ||!seat.includes(BASES)||!seat.includes(GENERAL)
    ||basesHash!==BASES_HASH||generalHash!==GENERAL_HASH
    ||!bases.includes('dos plazas de profesor/a del Euskaltegi')
    ||!bases.includes('concurso-oposición libre')
    ||!bases.includes('Subgrupo: A2.')
    ||!bases.includes('titulación de grado universitario o')
    ||!bases.includes('Perfil lingüístico 4, con carácter preceptivo.')
    ||!bases.includes('TEMARIO GENERAL DE LA CONVOCATORIA')
    ||!bases.includes('TEMARIO ESPECÍFICO DE LA CONVOCATORIA'))
    throw new Error('Oñati: revisar expediente 2024AOPE0002 y sus bases oficiales');

  const call=baseCall(SOURCE,PAGE,now,'Euskadi');
  call.id=stableId(SOURCE,'2024AOPE0002');
  call.title='Dos plazas de profesor/a de Euskaltegi · 2024AOPE0002';
  call.organization='Ayuntamiento de Oñati';
  call.location='Oñati';call.province='Gipuzkoa';
  call.category='Educación';call.group='A2';call.places=2;
  call.educationText='Grado universitario o equivalente conforme a la normativa aplicable.';
  call.acceptedQualifications=['grado'];
  call.requirements=[call.educationText,'Perfil lingüístico 4 de euskera, preceptivo.'];
  call.language={name:'euskera',level:'C2'};call.languageStatus='known';
  call.deadline='2025-11-21';call.status='Cerrada';
  call.syllabusUrl=BASES;call.topics=[];
  call.description='Concurso-oposición libre para dos plazas laborales A2 de profesor/a del Euskaltegi municipal. Las bases específicas incluyen temario general y específico; se enlazan sin transcribir temas. La sede oficial fija la inscripción del 27/10/2025 al 21/11/2025; el proceso figura en curso, pero el plazo de inscripción está cerrado. Solo se cubre el expediente 2024AOPE0002, no las demás convocatorias de Oñati.';
  call.documents=[
    {title:'BOG 185/2025 · bases específicas y temario',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOG 76/2025 · bases generales',url:GENERAL,kind:'bases',checkedAt:now,sha256:generalHash},
  ];
  call.sourceHash=hash(basesHash+generalHash);
  return callSchema.parse(call);
}

export async function scrapeOnatiEuskaltegi2024(client:OfficialClient,now:string):Promise<Call[]>{
  const page=await client.text(PAGE);
  const seat=await client.text(SEAT);
  const bases=await pdfText(client,BASES);
  const general=await pdfText(client,GENERAL);
  return [parseOnatiEuskaltegi2024(page,seat,bases.text,bases.sha256,general.sha256,now)];
}
