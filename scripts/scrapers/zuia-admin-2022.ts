import {callSchema,type Call} from '../../src/lib/catalogue';
import {OfficialClient,hash} from './http';
import {baseCall,clean,htmlText,pdfText,stableId} from './shared';

const SOURCE='zuia-admin-2022';
export const BASES='https://www.araba.eus/botha/Boletines/2022/144/2022_144_03415_C.pdf';
export const BOE='https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-11146';
const BASES_HASH='c6b209b2b59c7ca44627cb88c123dea0d1eeb8980f1e0b58c31f21b67c080f00';

export function parseZuiaAdmin2022(basesText:string,basesHash:string,boeHtml:string,now:string):Call {
  const bases=clean(basesText),boe=htmlText(boeHtml);
  if(basesHash!==BASES_HASH
    ||!bases.includes('2022-03415')
    ||!bases.includes('AYUNTAMIENTO DE ZUIA')
    ||!bases.includes('Se convoca 1 plaza de la subescala Auxiliar')
    ||!bases.includes('perfil lingüístico de euskera 2 con fecha de preceptividad: 14/04/2000')
    ||!bases.includes('se exige la titulación de grado en Educación secundaria, F.P., 1er grado o equivalente')
    ||!bases.includes('El sistema de selección será el de concurso')
    ||!boe.includes('BOE-A-2023-11146')
    ||!boe.includes('Una plaza de Auxiliar Administrativo o Administrativa')
    ||!boe.includes('veinte días hábiles'))
    throw new Error('Zuia: revisar las bases o el extracto del BOE');

  const call=baseCall(SOURCE,BASES,now,'Euskadi');
  call.id=stableId(SOURCE,'auxiliar-administrativo-2022-03415');
  call.title='Auxiliar administrativo/a · estabilización 2022';
  call.organization='Ayuntamiento de Zuia';
  call.location='Zuia';call.province='Araba / Álava';
  call.category='Administración';call.group='C2';call.places=1;
  call.educationText='Graduado en educación secundaria, FP de primer grado o equivalente.';
  call.acceptedQualifications=['eso','fp-medio'];
  call.requirements=[call.educationText,'Euskera, perfil lingüístico 2 preceptivo desde el 14/04/2000.'];
  call.language={name:'euskera',level:'B2'};call.languageStatus='known';
  call.deadline=null;call.status='Cerrada';
  call.description='Plaza funcionarial de turno libre por concurso de méritos en la estabilización excepcional de 2022. El BOE publicó el extracto el 11/05/2023 y abrió veinte días hábiles desde el día siguiente; no se calcula el último día absoluto. Las bases no incluyen temario de examen. Esta fuente cubre sólo esta plaza histórica, no las otras plazas del mismo anuncio, otros procesos municipales ni vacantes actuales.';
  call.documents=[
    {title:'BOTHA 144/2022, anuncio 2022-03415 · bases generales y específicas',url:BASES,kind:'bases',checkedAt:now,sha256:basesHash},
    {title:'BOE-A-2023-11146 · extracto y plazo',url:BOE,kind:'bases',checkedAt:now,sha256:hash(boeHtml)},
  ];
  call.sourceHash=hash(basesHash+boeHtml);
  return callSchema.parse(call);
}

export async function scrapeZuiaAdmin2022(client:OfficialClient,now:string):Promise<Call[]> {
  const bases=await pdfText(client,BASES);
  const boe=await client.text(BOE);
  return [parseZuiaAdmin2022(bases.text,bases.sha256,boe,now)];
}
